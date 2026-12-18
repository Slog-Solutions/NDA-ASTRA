import { prisma } from "../db.js";
import { logger } from "../logger.js";
import { activeBackup, applyRetention, reconcileAbandonedBackups, runBackup } from "../services/backup.js";

const setting = async <T>(key: string, fallback: T): Promise<T> => ((await prisma.systemSetting.findUnique({ where: { key } }))?.value as T | undefined) ?? fallback;
let busy = false;

async function tick() {
  if (busy) return;
  busy = true;
  try {
    // housekeeping
    await prisma.session.deleteMany({ where: { absoluteExpiresAt: { lt: new Date(Date.now() - 86_400_000) } } });
    await prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) } } });
    // a backup whose process died is recorded as FAILED (never silently RUNNING forever)
    const abandoned = await reconcileAbandonedBackups();
    if (abandoned) logger.warn({ abandoned }, "abandoned backup records reconciled");
    // scheduled backup
    const hours = Number(await setting("backup.interval_hours", 24));
    if (hours > 0) {
      const last = await prisma.backupRecord.findFirst({ where: { state: "SUCCEEDED" }, orderBy: { startedAt: "desc" } });
      if ((!last || Date.now() - last.startedAt.getTime() >= hours * 3_600_000) && !(await activeBackup())) {
        const rec = await runBackup("SCHEDULED");
        await prisma.auditEvent.create({ data: { action: "backup.scheduled_run", entityType: "BackupRecord", entityId: rec.id, actorUsername: "scheduler", after: { verified: !!rec.verifiedAt } } });
        await applyRetention(Number(await setting("backup.retention_days", 30)));
      }
    }
  } catch (err) {
    logger.error({ err }, "scheduler tick failed");
  } finally {
    busy = false;
  }
}

export function startScheduler() {
  setTimeout(tick, 30_000).unref();
  setInterval(tick, 10 * 60_000).unref();
}
