import { Router } from "express";
import { isKeyUsable } from "./resultAccess.js";
import { RESULT_AUDIT_ENTITY_TYPES } from "../services/auditScope.js";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, forbidden, parse } from "../http.js";
import { cadetScopeWhere } from "../policies/cadetScope.js";

/** Dashboard data. Every number is a database aggregate; empty data yields zeros / empty arrays, never filler. */
export const dashboardMetricsRouter = Router();
const round2 = (n: number) => Math.round(n * 100) / 100;

dashboardMetricsRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth!.permissions.has(p);
    const out: Record<string, unknown> = {};
    const jobs: Promise<void>[] = [];
    const add = (k: string, f: () => Promise<unknown>) => jobs.push(f().then((v) => { out[k] = v; }));

    if (can("cadet.read")) {
      add("cadets", async () => {
        const scope = (await cadetScopeWhere(req.auth!)) ?? {};
        const [total, active] = await Promise.all([prisma.cadet.count({ where: scope }), prisma.cadet.count({ where: { AND: [scope, { status: "ACTIVE" }] } })]);
        return { total, active, scoped: Object.keys(scope).length > 0 };
      });
    }
    if (can("academic.read")) {
      add("academics", async () => {
        const [streams, courses, classes, squadrons] = await Promise.all([
          prisma.academicStream.count({ where: { active: true } }), prisma.academyCourse.count({ where: { active: true } }),
          prisma.classGroup.count({ where: { active: true } }), prisma.squadron.count({ where: { active: true } }),
        ]);
        return { activeStreams: streams, activeCourses: courses, activeClasses: classes, activeSquadrons: squadrons };
      });
    }
    if (can("subject.read")) add("subjects", async () => ({ active: await prisma.subject.count({ where: { active: true } }), total: await prisma.subject.count() }));
    if (can("faculty.read")) add("faculty", async () => ({ active: await prisma.faculty.count({ where: { active: true } }) }));
    if (can("examination.read")) {
      add("examinations", async () => {
        const g = await prisma.assessment.groupBy({ by: ["status"], _count: { _all: true } });
        return { total: g.reduce((s, r) => s + r._count._all, 0), byStatus: Object.fromEntries(g.map((r) => [r.status, r._count._all])) };
      });
    }
    await Promise.all(jobs);
    res.json(out);
  }),
);

dashboardMetricsRouter.get(
  "/performance",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth!.permissions.has(p);
    if (!can("results.review") && !can("reports.view")) throw forbidden();
    const q = parse(z.object({ limit: z.coerce.number().int().min(1).max(20).default(6) }), req.query);
    const states = can("results.read_unpublished") ? undefined : ["PUBLISHED" as const];
    const runs = await prisma.resultCompilationRun.findMany({
      where: states ? { state: { in: states } } : {}, orderBy: { startedAt: "desc" }, take: q.limit,
    });
    const items = await Promise.all(runs.map(async (r) => {
      const [sem, subj] = await Promise.all([
        prisma.semesterResult.findMany({ where: { runId: r.id }, select: { sgpa: true } }),
        prisma.subjectResult.groupBy({ by: ["isPass"], where: { runId: r.id }, _count: { _all: true } }),
      ]);
      const done = sem.filter((s) => s.sgpa !== null);
      const pass = subj.find((x) => x.isPass === true)?._count._all ?? 0;
      const fail = subj.find((x) => x.isPass === false)?._count._all ?? 0;
      return {
        runId: r.id, label: r.scopeLabel, state: r.state, startedAt: r.startedAt,
        cadets: sem.length, cadetsWithSgpa: done.length,
        averageSgpa: done.length ? round2(done.reduce((s, x) => s + Number(x.sgpa), 0) / done.length) : null,
        passRate: pass + fail > 0 ? round2((pass / (pass + fail)) * 100) : null,
        // values computed under a non-CONFIRMED policy are previews and must be shown as such
        provisional: !r.allPoliciesConfirmed, policyStatus: r.allPoliciesConfirmed ? "CONFIRMED" : "NOT_CONFIRMED",
      };
    }));
    res.json({ items, note: items.length === 0 ? "No result runs are visible to you yet." : undefined });
  }),
);

dashboardMetricsRouter.get(
  "/compilation-status",
  asyncHandler(async (req, res) => {
    if (!req.auth!.permissions.has("results.review") && !req.auth!.permissions.has("results.compile")) throw forbidden();
    const [byState, recent, classes] = await Promise.all([
      prisma.resultCompilationRun.groupBy({ by: ["state"], _count: { _all: true } }),
      prisma.resultCompilationRun.findMany({ orderBy: { startedAt: "desc" }, take: 10, select: { id: true, scopeLabel: true, state: true, isFinalizable: true, notes: true, startedAt: true } }),
      prisma.classGroup.findMany({ where: { active: true }, select: { id: true, code: true, assessments: { where: { status: { not: "CANCELLED" } }, select: { id: true, marks: { select: { status: true } } } } } }),
    ]);
    // readiness = assessments whose every entry is submitted (and at least one exists)
    const readiness = classes.map((c) => {
      const total = c.assessments.length;
      const submitted = c.assessments.filter((a) => a.marks.length > 0 && a.marks.every((m) => m.status !== "DRAFT")).length;
      return { classGroupId: c.id, code: c.code, assessments: total, fullySubmitted: submitted, readyToCompile: total > 0 && submitted === total };
    });
    res.json({ byState: Object.fromEntries(byState.map((r) => [r.state, r._count._all])), recentRuns: recent, classReadiness: readiness });
  }),
);

dashboardMetricsRouter.get(
  "/upcoming-examinations",
  asyncHandler(async (req, res) => {
    if (!req.auth!.permissions.has("examination.read")) throw forbidden();
    const q = parse(z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) }), req.query);
    const now = new Date();
    const scoped = !req.auth!.permissions.has("marks.read_all");
    let scopeFilter: object = {};
    if (scoped) {
      const asg = req.auth!.facultyId ? await prisma.facultySubjectAssignment.findMany({ where: { facultyId: req.auth!.facultyId, endedAt: null } }) : [];
      scopeFilter = { OR: asg.length ? asg.map((a) => ({ subjectId: a.subjectId, classGroupId: a.classGroupId })) : [{ id: "__none__" }] };
    }
    const [schedules, deadlines] = await Promise.all([
      prisma.examinationSchedule.findMany({ where: { endsAt: { gte: now }, ...(req.auth!.permissions.has("examination.manage") || req.auth!.permissions.has("examination.schedule") ? {} : { published: true }) }, orderBy: { startsAt: "asc" }, take: q.limit, include: { examType: { select: { name: true } } } }),
      prisma.assessment.findMany({
        where: { ...scopeFilter, status: "OPEN", entryClosesAt: { gte: now } }, orderBy: { entryClosesAt: "asc" }, take: q.limit,
        select: { id: true, title: true, entryClosesAt: true, subject: { select: { code: true } }, classGroup: { select: { code: true } } },
      }),
    ]);
    res.json({ schedules, marksEntryDeadlines: deadlines });
  }),
);

dashboardMetricsRouter.get(
  "/recent-activities",
  asyncHandler(async (req, res) => {
    const q = parse(z.object({ limit: z.coerce.number().int().min(1).max(50).default(15) }), req.query);
    // audit readers see everything; everyone else sees only their own actions
    const perms = req.auth!.permissions;
    const where: any = perms.has("audit.read") ? {} : perms.has("audit.read_results") ? { entityType: { in: [...RESULT_AUDIT_ENTITY_TYPES] } } : { actorId: req.auth!.userId };
    const rows = await prisma.auditEvent.findMany({ where, orderBy: { at: "desc" }, take: q.limit, select: { id: true, at: true, action: true, entityType: true, entityId: true, actorUsername: true, reason: true } });
    res.json({ scope: where.actorId ? "own" : where.entityType ? "results" : "all", items: rows });
  }),
);

/** Instructor Admin workspace: academic operations only (never marks, grades or results). */
dashboardMetricsRouter.get(
  "/academic-ops",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth!.permissions.has(p);
    if (!can("academic.manage") && !can("class.allocate")) throw forbidden();
    const [cadetTotal, cadetActive, unallocated, classes, facultyActive, facultyWithoutAssignment, subjectsActive, subjectsUnmapped, draftCurricula, rulesByStatus, lastRun] = await Promise.all([
      prisma.cadet.count(),
      prisma.cadet.count({ where: { status: "ACTIVE" } }),
      prisma.cadet.count({ where: { status: "ACTIVE", allocations: { none: { toDate: null } } } }),
      prisma.classGroup.findMany({ where: { active: true }, select: { id: true, code: true, name: true, _count: { select: { allocations: { where: { toDate: null } } } } }, orderBy: { code: "asc" }, take: 50 }),
      prisma.faculty.count({ where: { active: true } }),
      prisma.faculty.count({ where: { active: true, subjects: { none: { endedAt: null } } } }),
      prisma.subject.count({ where: { active: true } }),
      prisma.subject.count({ where: { active: true, curricula: { none: {} } } }),
      prisma.curriculumVersion.count({ where: { status: "DRAFT" } }),
      prisma.allotmentRule.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.allotmentRun.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true, state: true, createdAt: true } }),
    ]);
    res.json({
      cadets: { total: cadetTotal, active: cadetActive, unallocated },
      classes: { active: classes.length, occupancy: classes.map((c) => ({ id: c.id, code: c.code, name: c.name, cadets: c._count.allocations })) },
      faculty: { active: facultyActive, withoutSubjectAssignment: facultyWithoutAssignment },
      subjects: { active: subjectsActive, withoutCurriculum: subjectsUnmapped },
      curricula: { drafts: draftCurricula },
      allotment: { rulesByStatus: Object.fromEntries(rulesByStatus.map((r) => [r.status, r._count._all])), lastRun },
    });
  }),
);

/** Result Admin workspace: examination and result processing only (no academic-master figures). */
dashboardMetricsRouter.get(
  "/result-ops",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth!.permissions.has(p);
    if (!can("marks.read_all") || !(can("results.compile") || can("examination.manage"))) throw forbidden();
    const now = new Date();
    const [assessments, roster, entries, activeLocks, runs, openModeration, withheld, codes, policies] = await Promise.all([
      prisma.assessment.findMany({ where: { status: { not: "CANCELLED" } }, select: { id: true, status: true, classGroupId: true } }),
      prisma.cadetClassAllocation.groupBy({ by: ["classGroupId"], where: { toDate: null, cadet: { status: "ACTIVE" } }, _count: { _all: true } }),
      prisma.marksEntry.groupBy({ by: ["assessmentId", "status"], where: { attempt: 1 }, _count: { _all: true } }),
      prisma.marksLock.count({ where: { active: true } }),
      prisma.resultCompilationRun.groupBy({ by: ["state"], _count: { _all: true } }),
      prisma.moderationRequest.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW"] } } }),
      prisma.resultWithholdingReason.count({ where: { releasedAt: null } }),
      prisma.resultAccessCode.findMany({ select: { usedAt: true, revokedAt: true, expiresAt: true, mode: true } }),
      prisma.policyVersion.groupBy({ by: ["status"], _count: { _all: true } }),
    ]);
    const rosterBy = new Map(roster.map((r) => [r.classGroupId, r._count._all]));
    const byAssess = new Map<string, { DRAFT: number; SUBMITTED: number }>();
    for (const e of entries) { const m = byAssess.get(e.assessmentId) ?? { DRAFT: 0, SUBMITTED: 0 }; if (e.status === "DRAFT") m.DRAFT += e._count._all; else m.SUBMITTED += e._count._all; byAssess.set(e.assessmentId, m); }
    let expected = 0, draft = 0, submitted = 0, fullySubmitted = 0;
    for (const a of assessments) {
      const need = rosterBy.get(a.classGroupId) ?? 0, got = byAssess.get(a.id) ?? { DRAFT: 0, SUBMITTED: 0 };
      expected += need; draft += got.DRAFT; submitted += got.SUBMITTED;
      if (need > 0 && got.SUBMITTED >= need) fullySubmitted++;
    }
    const byStatus: Record<string, number> = {};
    for (const a of assessments) byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
    res.json({
      assessments: { total: assessments.length, byStatus, fullySubmitted, pending: assessments.length - fullySubmitted },
      marks: { expectedEntries: expected, draft, submitted, missing: Math.max(0, expected - draft - submitted) },
      activeLocks,
      compilation: { byState: Object.fromEntries(runs.map((r) => [r.state, r._count._all])), openModeration },
      withheldResults: withheld,
      accessKeys: { active: codes.filter((c) => isKeyUsable(c, now)).length, redeemed: codes.filter((c) => c.mode === "SINGLE_USE" && c.usedAt).length, revoked: codes.filter((c) => c.revokedAt).length, expired: codes.filter((c) => !c.revokedAt && !(c.mode === "SINGLE_USE" && c.usedAt) && !!c.expiresAt && c.expiresAt <= now).length },
      policies: Object.fromEntries(policies.map((p) => [p.status, p._count._all])),
    });
  }),
);
