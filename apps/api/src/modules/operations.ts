import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, HttpError, notFound, parse } from "../http.js";
import { requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { applyRetention, runBackup, verifyBackup } from "../services/backup.js";
import { generateTemporaryPassword, hashPassword } from "../security/password.js";
import { ADAPTERS } from "../integrations/adapters.js";

// ───────────────────────── Backups (mounted under /admin) ─────────────────────────
export const backupsRouter = Router();
const ser = (b: any) => ({ ...b, sizeBytes: b.sizeBytes === null ? null : Number(b.sizeBytes), filePath: undefined });

backupsRouter.get(
  "/backups",
  requirePermission("backups.read"),
  asyncHandler(async (_req, res) => {
    const items = await prisma.backupRecord.findMany({ orderBy: { startedAt: "desc" }, take: 100 });
    const settings = await prisma.systemSetting.findMany({ where: { key: { startsWith: "backup." } } });
    res.json({ items: items.map(ser), settings: Object.fromEntries(settings.map((s) => [s.key, s.value])), engine: process.env.PG_DUMP_PATH ? "pg_dump (custom format)" : "logical-json" });
  }),
);

backupsRouter.post(
  "/backups",
  requirePermission("backups.execute"),
  asyncHandler(async (req, res) => {
    if (await prisma.backupRecord.findFirst({ where: { state: "RUNNING", startedAt: { gt: new Date(Date.now() - 30 * 60_000) } } })) throw conflict("A backup is already running");
    const rec = await runBackup("MANUAL", req.auth!.userId);
    await audit(req, { action: "backup.executed", entityType: "BackupRecord", entityId: rec.id, after: { sha256: rec.sha256, verified: !!rec.verifiedAt } });
    res.status(201).json(ser(rec));
  }),
);

backupsRouter.post(
  "/backups/:id/verify",
  requirePermission("backups.execute"),
  asyncHandler(async (req, res) => {
    const r = await verifyBackup(req.params.id!);
    await audit(req, { action: "backup.verified", entityType: "BackupRecord", entityId: req.params.id!, after: r });
    res.status(r.ok ? 200 : 422).json(r);
  }),
);

backupsRouter.post(
  "/backups/apply-retention",
  requirePermission("backups.execute"),
  asyncHandler(async (req, res) => {
    const days = Number((await prisma.systemSetting.findUnique({ where: { key: "backup.retention_days" } }))?.value ?? 30);
    const removed = await applyRetention(days);
    await audit(req, { action: "backup.retention_applied", entityType: "BackupRecord", after: { days, removed } });
    res.json({ removed, days });
  }),
);

// ───────────────────────── Integrations ─────────────────────────
export const integrationsRouter = Router();

integrationsRouter.get(
  "/integrations",
  requirePermission("integrations.manage"),
  asyncHandler(async (_req, res) => {
    const events = await prisma.integrationEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    res.json({
      adapters: ADAPTERS.map((a) => ({ code: a.code, name: a.name, production: a.production, description: a.description, fieldMapping: a.fieldMapping, status: a.production ? "READY" : "MOCK — NON-PRODUCTION (real interface not yet defined by NDA)" })),
      events,
    });
  }),
);

async function runAdapter(code: string, action: "test" | "sync", req: import("express").Request, retryOf?: string) {
  const a = ADAPTERS.find((x) => x.code === code);
  if (!a) throw notFound("Unknown integration");
  const prior = retryOf ? await prisma.integrationEvent.findUnique({ where: { id: retryOf } }) : null;
  try {
    const result = action === "test" ? await a.test() : await a.sync();
    const ev = await prisma.integrationEvent.create({ data: { integration: code, direction: action === "test" ? "TEST" : "PULL", status: "SUCCEEDED", payload: result as never, retryCount: (prior?.retryCount ?? -1) + 1 } });
    await audit(req, { action: `integration.${action}`, entityType: "Integration", entityId: code, after: { status: "SUCCEEDED", eventId: ev.id } });
    return ev;
  } catch (e) {
    const ev = await prisma.integrationEvent.create({ data: { integration: code, direction: action === "test" ? "TEST" : "PULL", status: "FAILED", error: (e as Error).message.slice(0, 500), retryCount: (prior?.retryCount ?? -1) + 1 } });
    await audit(req, { action: `integration.${action}`, entityType: "Integration", entityId: code, after: { status: "FAILED", eventId: ev.id } });
    return ev;
  }
}

integrationsRouter.post("/integrations/:code/test", requirePermission("integrations.manage"), asyncHandler(async (req, res) => res.json(await runAdapter(req.params.code!, "test", req))));
/** Sync is always an explicit, human-triggered action. Nothing syncs automatically. */
integrationsRouter.post("/integrations/:code/sync", requirePermission("integrations.manage"), asyncHandler(async (req, res) => res.json(await runAdapter(req.params.code!, "sync", req))));
integrationsRouter.post(
  "/integration-events/:id/retry",
  requirePermission("integrations.manage"),
  asyncHandler(async (req, res) => {
    const ev = await prisma.integrationEvent.findUnique({ where: { id: req.params.id! } });
    if (!ev) throw notFound();
    if (ev.status !== "FAILED") throw conflict("Only failed events can be retried");
    res.json(await runAdapter(ev.integration, ev.direction === "TEST" ? "test" : "sync", req, ev.id));
  }),
);

// ───────────────────────── Dashboard summary (permission-shaped) ─────────────────────────
export const dashboardRouter = Router();

dashboardRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth!.permissions.has(p);
    const out: Record<string, unknown> = { user: { displayName: req.auth!.displayName, roles: req.auth!.roles } };
    const tasks: Promise<void>[] = [];
    const add = (k: string, f: () => Promise<unknown>) => tasks.push(f().then((v) => { out[k] = v; }));
    const grp = async (rows: Promise<{ _count: { _all: number } & Record<string, unknown> }[]>, field: string) => Object.fromEntries(((await rows) as any[]).map((r) => [String(r[field]), r._count._all]));

    if (can("cadet.read")) add("cadets", async () => grp(prisma.cadet.groupBy({ by: ["status"], _count: { _all: true } }) as never, "status"));
    if (can("examination.read")) add("assessments", async () => grp(prisma.assessment.groupBy({ by: ["status"], _count: { _all: true } }) as never, "status"));
    if (can("marks.read_all")) add("marks", async () => grp(prisma.marksEntry.groupBy({ by: ["status"], _count: { _all: true } }) as never, "status"));
    if (can("marks.lock") || can("marks.unlock")) add("activeLocks", () => prisma.marksLock.count({ where: { active: true } }));
    if (can("marks.correct") || can("marks.correct_approve")) add("pendingCorrections", () => prisma.marksCorrection.count({ where: { status: "PENDING" } }));
    if (can("results.review")) {
      add("resultRuns", async () => grp(prisma.resultCompilationRun.groupBy({ by: ["state"], _count: { _all: true } }) as never, "state"));
      add("openModeration", () => prisma.moderationRequest.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW"] } } }));
    }
    if (can("grading.read")) add("policyStatus", async () => grp(prisma.policyVersion.groupBy({ by: ["status"], _count: { _all: true } }) as never, "status"));
    if (can("backups.read")) add("lastBackup", async () => { const b = await prisma.backupRecord.findFirst({ where: { state: "SUCCEEDED" }, orderBy: { startedAt: "desc" } }); return b ? { at: b.startedAt, verified: !!b.verifiedAt } : null; });
    if (can("sessions.manage")) add("activeSessions", () => prisma.session.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }));
    if (req.auth!.facultyId) {
      add("myWork", async () => {
        const asg = await prisma.facultySubjectAssignment.findMany({ where: { facultyId: req.auth!.facultyId!, endedAt: null } });
        if (!asg.length) return { assignments: 0, assessments: [] };
        const as = await prisma.assessment.findMany({ where: { OR: asg.map((a) => ({ subjectId: a.subjectId, classGroupId: a.classGroupId })), status: { not: "CANCELLED" } }, include: { subject: { select: { code: true } }, classGroup: { select: { code: true } }, marks: { select: { status: true } } } });
        return {
          assignments: asg.length,
          assessments: as.map((a) => ({ id: a.id, title: a.title, subject: a.subject.code, class: a.classGroup.code, status: a.status, entryClosesAt: a.entryClosesAt, drafts: a.marks.filter((m) => m.status === "DRAFT").length, submitted: a.marks.filter((m) => m.status !== "DRAFT").length })),
        };
      });
    }
    await Promise.all(tasks);
    res.json(out);
  }),
);

// ───────────────────────── Faculty login provisioning (mounted under /faculty) ─────────────────────────
export const facultyLoginRouter = Router();
facultyLoginRouter.post(
  "/:id/create-login",
  requirePermission("users.manage", "faculty.manage", "roles.assign"),
  asyncHandler(async (req, res) => {
    const { username } = parse(z.object({ username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/) }), req.body);
    const temp = generateTemporaryPassword();
    const out = await prisma.$transaction(async (tx) => {
      const f = await tx.faculty.findUnique({ where: { id: req.params.id! } });
      if (!f) throw notFound("Faculty record not found");
      if (f.userId) throw conflict("Faculty member already has a login");
      if (await tx.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } } })) throw conflict("Username already exists", undefined, "DUPLICATE");
      const role = await tx.role.findUniqueOrThrow({ where: { code: "INSTRUCTOR" } });
      const u = await tx.user.create({ data: { username, displayName: f.fullName, employeeId: f.employeeNo, passwordHash: await hashPassword(temp), mustChangePassword: true, status: "PENDING_PASSWORD_CHANGE", roleAssignments: { create: [{ roleId: role.id, createdById: req.auth!.userId }] } } });
      await tx.faculty.update({ where: { id: f.id }, data: { userId: u.id } });
      await audit(req, { action: "faculty.login_created", entityType: "Faculty", entityId: f.id, after: { username } }, tx);
      return u;
    });
    res.status(201).json({ username: out.username, temporaryPassword: temp });
  }),
);

export { HttpError };
