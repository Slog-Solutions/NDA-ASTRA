import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, ROLE_CODES, ROLE_LABELS } from "@nda/permissions";
import { prisma } from "../db.js";

/**
 * Idempotent. Registers every permission and system role. Role→permission links
 * are only seeded for roles that have none, so edits made through the admin UI
 * (audited) are never silently reverted at startup.
 */
export async function syncRbac() {
  for (const code of ALL_PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: { description: PERMISSIONS[code] }, create: { code, description: PERMISSIONS[code] } });
  }
  const perms = new Map((await prisma.permission.findMany()).map((p) => [p.code, p.id]));
  for (const code of ROLE_CODES) {
    const role = await prisma.role.upsert({ where: { code }, update: { name: ROLE_LABELS[code] }, create: { code, name: ROLE_LABELS[code], isSystem: true } });
    const n = await prisma.rolePermission.count({ where: { roleId: role.id } });
    if (n === 0) {
      await prisma.rolePermission.createMany({
        data: DEFAULT_ROLE_PERMISSIONS[code].map((p) => ({ roleId: role.id, permissionId: perms.get(p)! })),
        skipDuplicates: true,
      });
    }
  }
  const defaults: Record<string, { value: unknown; description: string }> = {
    "marks.correction.requires_approval": { value: false, description: "If true, marks corrections need a second person (marks.correct_approve) before applying. Pending NDA confirmation." },
    "backup.interval_hours": { value: 24, description: "Automatic backup interval in hours (0 disables)." },
    "backup.retention_days": { value: 30, description: "Backups older than this are expired (newest 3 always kept)." },
    "bootstrap.completed": { value: false, description: "Set true once the first Result Admin has been provisioned; disables the bootstrap command." },
  };
  for (const [key, d] of Object.entries(defaults)) {
    await prisma.systemSetting.upsert({ where: { key }, update: {}, create: { key, value: d.value as never, description: d.description } });
  }
}
