import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, HttpError, notFound, parse, unprocessable } from "../http.js";
import { requirePermission, requireAnyPermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { allocate, validateAssignments, type Assignment } from "../services/teaching/allocationEngine.js";
import { getWorkingDays, loadPlanInput, type PlanInput } from "../services/teaching/data.js";

export const teachingPlanRouter = Router();
const R = teachingPlanRouter;
const id = z.string().min(1);

// ───────────────────────── Faculty eligibility ─────────────────────────
const eligItem = z.object({ subjectId: id, canTheory: z.boolean().default(true), canPractical: z.boolean().default(false), preference: z.number().int().min(-5).max(5).default(0), active: z.boolean().default(true) });

R.get("/eligibility", requireAnyPermission("teaching.eligibility", "teaching.view"), asyncHandler(async (req, res) => {
  const { facultyId, subjectId } = parse(z.object({ facultyId: id.optional(), subjectId: id.optional() }), req.query);
  if (subjectId) { // eligible faculty for a subject
    const rows = await prisma.facultySubjectEligibility.findMany({ where: { subjectId, active: true } });
    const fac = await prisma.faculty.findMany({ where: { id: { in: rows.map((r) => r.facultyId) } }, select: { id: true, fullName: true, active: true, specialization: true, departments: { select: { department: { select: { code: true, name: true } } } } } });
    const by = new Map(fac.map((f) => [f.id, f]));
    return void res.json({ items: rows.filter((r) => by.has(r.facultyId)).map((r) => ({ ...r, faculty: by.get(r.facultyId) })) });
  }
  const where = facultyId ? { facultyId } : {};
  const rows = await prisma.facultySubjectEligibility.findMany({ where });
  const subs = await prisma.subject.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.subjectId))] } }, select: { id: true, code: true, name: true, active: true, department: { select: { code: true } } } });
  const by = new Map(subs.map((s) => [s.id, s]));
  res.json({ items: rows.map((r) => ({ ...r, subject: by.get(r.subjectId) ?? null })).sort((a, b) => (a.subject?.code ?? "").localeCompare(b.subject?.code ?? "")) });
}));

/** Replace/merge many eligibilities for one faculty member in one operation. */
R.put("/eligibility/:facultyId", requirePermission("teaching.eligibility"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ items: z.array(eligItem).max(500), mode: z.enum(["merge", "replace"]).default("merge") }), req.body);
  const f = await prisma.faculty.findUnique({ where: { id: req.params.facultyId! } });
  if (!f) throw notFound("Faculty member not found");
  const bad = b.items.filter((i) => i.active && !i.canTheory && !i.canPractical);
  if (bad.length) throw unprocessable("An active eligibility must allow theory, practical or both", bad.map((i) => i.subjectId), "ELIGIBILITY_EMPTY");
  const subs = await prisma.subject.findMany({ where: { id: { in: b.items.map((i) => i.subjectId) } }, select: { id: true } });
  const known = new Set(subs.map((s) => s.id));
  const unknown = b.items.filter((i) => !known.has(i.subjectId)).map((i) => i.subjectId);
  if (unknown.length) throw unprocessable("Unknown subject(s)", unknown, "UNKNOWN_SUBJECT");
  await prisma.$transaction(async (tx) => {
    const before = await tx.facultySubjectEligibility.findMany({ where: { facultyId: f.id } });
    for (const i of b.items) await tx.facultySubjectEligibility.upsert({ where: { facultyId_subjectId: { facultyId: f.id, subjectId: i.subjectId } }, create: { facultyId: f.id, ...i }, update: { canTheory: i.canTheory, canPractical: i.canPractical, preference: i.preference, active: i.active } });
    if (b.mode === "replace") await tx.facultySubjectEligibility.updateMany({ where: { facultyId: f.id, subjectId: { notIn: b.items.map((i) => i.subjectId) } }, data: { active: false } });
    await audit(req, { action: "teaching.eligibility_set", entityType: "Faculty", entityId: f.id, before: before.map((x) => ({ s: x.subjectId, t: x.canTheory, p: x.canPractical, a: x.active })), after: { mode: b.mode, count: b.items.length } }, tx);
  });
  res.json({ ok: true, count: b.items.length });
}));

R.delete("/eligibility/:facultyId/:subjectId", requirePermission("teaching.eligibility"), asyncHandler(async (req, res) => {
  const r = await prisma.facultySubjectEligibility.updateMany({ where: { facultyId: req.params.facultyId!, subjectId: req.params.subjectId! }, data: { active: false } });
  if (!r.count) throw notFound("Eligibility not found");
  await audit(req, { action: "teaching.eligibility_removed", entityType: "Faculty", entityId: req.params.facultyId!, after: { subjectId: req.params.subjectId } });
  res.json({ ok: true });
}));

// ───────────────────────── Workload profile ─────────────────────────
const profileBody = z.object({
  maxClassGroups: z.number().int().min(0).max(200).nullable().optional(),
  maxDailyPeriods: z.number().int().min(0).max(24).nullable().optional(),
  maxWeeklyPeriods: z.number().int().min(0).max(200).nullable().optional(),
  targetWeeklyPeriods: z.number().int().min(0).max(200).nullable().optional(),
  otherResponsibilityPeriods: z.number().int().min(0).max(200).optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});
export function profileProblems(p: z.infer<typeof profileBody>, days: number[] | null) {
  const out: { field: string; message: string }[] = [];
  const max = p.maxWeeklyPeriods ?? null, tgt = p.targetWeeklyPeriods ?? null, daily = p.maxDailyPeriods ?? null, other = p.otherResponsibilityPeriods ?? 0;
  if (max !== null && tgt !== null && tgt > max) out.push({ field: "targetWeeklyPeriods", message: "The target cannot exceed the weekly maximum" });
  if (max !== null && other > max) out.push({ field: "otherResponsibilityPeriods", message: "Other responsibilities already exceed the weekly maximum" });
  if (daily !== null && max !== null && daily > max) out.push({ field: "maxDailyPeriods", message: "The daily maximum cannot exceed the weekly maximum" });
  if (daily !== null && max !== null && days && daily * days.length < max) out.push({ field: "maxWeeklyPeriods", message: `A daily maximum of ${daily} over ${days.length} working days allows only ${daily * days.length} periods, below the weekly maximum` });
  return out;
}

R.get("/workload", requireAnyPermission("teaching.workload", "teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id.optional() }), req.query);
  const faculty = await prisma.faculty.findMany({ where: { active: true }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true, specialization: true, departments: { select: { department: { select: { code: true, name: true } } } } } });
  const profiles = new Map((await prisma.facultyWorkloadProfile.findMany()).map((p) => [p.facultyId, p]));
  const elig = await prisma.facultySubjectEligibility.groupBy({ by: ["facultyId"], where: { active: true }, _count: { _all: true } });
  const eligN = new Map(elig.map((e) => [e.facultyId, e._count._all]));
  const unav = await prisma.facultyUnavailability.groupBy({ by: ["facultyId"], _count: { _all: true } });
  const unavN = new Map(unav.map((u) => [u.facultyId, u._count._all]));
  const classScope = semesterId ? { classGroup: { semesterId } } : {};
  const asg = await prisma.facultySubjectAssignment.findMany({ where: { endedAt: null, ...classScope }, select: { facultyId: true, classGroupId: true, subjectId: true, covers: true, source: true } });
  const reqs = await prisma.teachingRequirement.findMany({ where: { active: true, ...(semesterId ? { semesterId } : {}) } });
  const rk = new Map(reqs.map((r) => [`${r.classGroupId}|${r.subjectId}`, r]));
  const rows = faculty.map((f) => {
    const p = profiles.get(f.id);
    const mine = asg.filter((a) => a.facultyId === f.id);
    let periods = 0, unconfigured = 0;
    for (const a of mine) { const r = rk.get(`${a.classGroupId}|${a.subjectId}`); if (!r) { unconfigured++; continue; } const t = r.theorySessions * r.theoryPeriods, pr = r.practicalSessions * r.practicalPeriods; periods += a.covers === "THEORY" ? t : a.covers === "PRACTICAL" ? pr : t + pr; }
    const other = p?.otherResponsibilityPeriods ?? 0, max = p?.maxWeeklyPeriods ?? null;
    return { faculty: f, profile: p ?? null, eligibleSubjects: eligN.get(f.id) ?? 0, assignedClasses: new Set(mine.map((a) => a.classGroupId)).size, assignedAssignments: mine.length, assignedPeriods: periods, otherPeriods: other, maxWeeklyPeriods: max, remainingCapacity: max === null ? null : Math.max(0, max - other - periods), utilisationPct: max ? Math.round(((periods + other) / max) * 1000) / 10 : null, unavailableEntries: unavN.get(f.id) ?? 0, assignmentsWithoutRequirement: unconfigured };
  });
  res.json({ semesterId: semesterId ?? null, items: rows });
}));

R.get("/workload/:facultyId", requireAnyPermission("teaching.workload", "teaching.view"), asyncHandler(async (req, res) => {
  const p = await prisma.facultyWorkloadProfile.findUnique({ where: { facultyId: req.params.facultyId! } });
  res.json({ facultyId: req.params.facultyId, profile: p });
}));
R.put("/workload/:facultyId", requirePermission("teaching.workload"), asyncHandler(async (req, res) => {
  const b = parse(profileBody, req.body);
  if (!(await prisma.faculty.findUnique({ where: { id: req.params.facultyId! }, select: { id: true } }))) throw notFound("Faculty member not found");
  const problems = profileProblems(b, await getWorkingDays());
  if (problems.length) throw unprocessable("Inconsistent workload configuration", problems, "WORKLOAD_INVALID");
  const before = await prisma.facultyWorkloadProfile.findUnique({ where: { facultyId: req.params.facultyId! } });
  const data = { maxClassGroups: b.maxClassGroups ?? null, maxDailyPeriods: b.maxDailyPeriods ?? null, maxWeeklyPeriods: b.maxWeeklyPeriods ?? null, targetWeeklyPeriods: b.targetWeeklyPeriods ?? null, otherResponsibilityPeriods: b.otherResponsibilityPeriods ?? 0, notes: b.notes ?? null };
  const row = await prisma.$transaction(async (tx) => { const r = await tx.facultyWorkloadProfile.upsert({ where: { facultyId: req.params.facultyId! }, create: { facultyId: req.params.facultyId!, ...data }, update: data }); await audit(req, { action: "teaching.workload_set", entityType: "Faculty", entityId: req.params.facultyId!, before, after: r }, tx); return r; });
  res.json(row);
}));

// ───────────────────────── Availability ─────────────────────────
const unavItem = z.object({ dayOfWeek: z.number().int().min(1).max(7).nullable().optional(), periodNo: z.number().int().min(1).max(30).nullable().optional(), fromDate: z.string().date().nullable().optional(), toDate: z.string().date().nullable().optional(), reason: z.string().trim().max(200).nullable().optional() });
export async function availabilityProblems(items: z.infer<typeof unavItem>[]) {
  const out: { index: number; message: string }[] = [];
  const periods = await prisma.teachingPeriod.findMany();
  const byNo = new Map(periods.map((p) => [p.number, p]));
  const days = await getWorkingDays();
  const seen = new Set<string>();
  items.forEach((u, i) => {
    const d = u.dayOfWeek ?? null, p = u.periodNo ?? null;
    if (d === null && p === null && !u.fromDate && !u.toDate) out.push({ index: i, message: "Specify a day, a period or a date range" });
    if (u.fromDate && u.toDate && u.toDate < u.fromDate) out.push({ index: i, message: "The end date is before the start date" });
    if ((u.fromDate && !u.toDate) || (!u.fromDate && u.toDate)) out.push({ index: i, message: "A dated unavailability needs both a start and an end date" });
    if (p !== null && periods.length && !byNo.has(p)) out.push({ index: i, message: `Teaching period ${p} is not configured` });
    if (p !== null && byNo.get(p)?.isBreak) out.push({ index: i, message: `Period ${p} is a break; breaks need no unavailability` });
    if (d !== null && days && !days.includes(d)) out.push({ index: i, message: "That day is not a working day" });
    const k = JSON.stringify([d, p, u.fromDate ?? null, u.toDate ?? null]);
    if (seen.has(k)) out.push({ index: i, message: "Duplicate entry" });
    seen.add(k);
  });
  if (days && periods.some((p) => !p.isBreak)) {
    const teaching = periods.filter((p) => !p.isBreak).map((p) => p.number);
    const rec = items.filter((u) => !u.fromDate && !u.toDate);
    const open = days.some((d) => teaching.some((p) => !rec.some((u) => (u.dayOfWeek ?? d) === d && (u.periodNo ?? p) === p)));
    if (!open) out.push({ index: -1, message: "These entries leave no available teaching slot in the week" });
  }
  return out;
}
R.get("/availability/:facultyId", requireAnyPermission("teaching.availability", "teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id.optional() }), req.query);
  let items = await prisma.facultyUnavailability.findMany({ where: { facultyId: req.params.facultyId! }, orderBy: [{ dayOfWeek: "asc" }, { periodNo: "asc" }, { fromDate: "asc" }] });
  if (semesterId) { const s = await prisma.semester.findUnique({ where: { id: semesterId } }); if (s?.startDate && s?.endDate) items = items.filter((u) => !u.fromDate || !u.toDate || (u.toDate >= s.startDate! && u.fromDate <= s.endDate!)); }
  res.json({ facultyId: req.params.facultyId, workingDays: await getWorkingDays(), periods: await prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } }), items });
}));
R.put("/availability/:facultyId", requirePermission("teaching.availability"), asyncHandler(async (req, res) => {
  const { items } = parse(z.object({ items: z.array(unavItem).max(300) }), req.body);
  if (!(await prisma.faculty.findUnique({ where: { id: req.params.facultyId! }, select: { id: true } }))) throw notFound("Faculty member not found");
  const problems = await availabilityProblems(items);
  if (problems.length) throw unprocessable("Inconsistent availability configuration", problems, "AVAILABILITY_INVALID");
  await prisma.$transaction(async (tx) => {
    const before = await tx.facultyUnavailability.findMany({ where: { facultyId: req.params.facultyId! } });
    await tx.facultyUnavailability.deleteMany({ where: { facultyId: req.params.facultyId! } });
    for (const u of items) await tx.facultyUnavailability.create({ data: { facultyId: req.params.facultyId!, dayOfWeek: u.dayOfWeek ?? null, periodNo: u.periodNo ?? null, fromDate: u.fromDate ? new Date(u.fromDate) : null, toDate: u.toDate ? new Date(u.toDate) : null, reason: u.reason ?? null } });
    await audit(req, { action: "teaching.availability_set", entityType: "Faculty", entityId: req.params.facultyId!, before: before.length, after: items.length }, tx);
  });
  res.json({ ok: true, count: items.length });
}));

// ───────────────────────── Teaching requirements ─────────────────────────
/** The subjects a class group is expected to study = its stream's latest CONFIRMED curriculum for the class's semester. Never invented. */
export async function candidatePairs(semesterId: string, classGroupIds?: string[]) {
  const classes = await prisma.classGroup.findMany({ where: { semesterId, active: true, ...(classGroupIds?.length ? { id: { in: classGroupIds } } : {}) }, select: { id: true, code: true, name: true, course: { select: { streamId: true, code: true } } }, orderBy: { code: "asc" } });
  const streamIds = [...new Set(classes.map((c) => c.course.streamId).filter(Boolean))] as string[];
  const curricula = await prisma.curriculumVersion.findMany({ where: { streamId: { in: streamIds }, status: "CONFIRMED", subjects: { some: { semesterId } } }, orderBy: { version: "desc" }, include: { subjects: { where: { semesterId }, include: { subject: { select: { id: true, code: true, name: true, active: true } } } } } });
  const latest = new Map<string, (typeof curricula)[number]>();
  for (const c of curricula) if (!latest.has(c.streamId)) latest.set(c.streamId, c);
  const subjects = new Map<string, { id: string; code: string; name: string; credits: number; isElective: boolean }>();
  const pairs: { classGroupId: string; subjectId: string }[] = [];
  for (const cls of classes) {
    const cur = cls.course.streamId ? latest.get(cls.course.streamId) : undefined;
    if (!cur) continue;
    for (const cs of cur.subjects) { if (!cs.subject.active) continue; subjects.set(cs.subjectId, { ...cs.subject, credits: Number(cs.credits), isElective: cs.isElective }); pairs.push({ classGroupId: cls.id, subjectId: cs.subjectId }); }
  }
  return { classes, subjects: [...subjects.values()].sort((a, b) => a.code.localeCompare(b.code)), pairs, streamsWithoutCurriculum: classes.filter((c) => !c.course.streamId || !latest.get(c.course.streamId)).map((c) => c.code) };
}

R.get("/requirements", requireAnyPermission("teaching.requirements", "teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId, classGroupId } = parse(z.object({ semesterId: id, classGroupId: id.optional() }), req.query);
  const cand = await candidatePairs(semesterId, classGroupId ? [classGroupId] : undefined);
  const reqs = await prisma.teachingRequirement.findMany({ where: { semesterId, active: true, ...(classGroupId ? { classGroupId } : {}) } });
  const sizes = await prisma.cadetClassAllocation.groupBy({ by: ["classGroupId"], where: { toDate: null, classGroupId: { in: cand.classes.map((c) => c.id) } }, _count: { _all: true } });
  const candKeys = new Set(cand.pairs.map((p) => `${p.classGroupId}|${p.subjectId}`));
  const extraSubjects = await prisma.subject.findMany({ where: { id: { in: reqs.filter((r) => !candKeys.has(`${r.classGroupId}|${r.subjectId}`)).map((r) => r.subjectId) } }, select: { id: true, code: true, name: true } });
  res.json({
    semesterId, classes: cand.classes.map((c) => ({ id: c.id, code: c.code, name: c.name, cadets: sizes.find((s) => s.classGroupId === c.id)?._count._all ?? 0 })),
    subjects: [...cand.subjects, ...extraSubjects.filter((s) => !cand.subjects.some((x) => x.id === s.id)).map((s) => ({ ...s, credits: null, isElective: false }))],
    candidates: cand.pairs, requirements: reqs, streamsWithoutCurriculum: cand.streamsWithoutCurriculum,
    note: "Candidates come from each class's CONFIRMED curriculum. Weekly teaching hours are never inferred from credits; they must be configured.",
  });
}));

const reqValues = z.object({
  theorySessions: z.number().int().min(0).max(20).optional(), practicalSessions: z.number().int().min(0).max(20).optional(),
  theoryPeriods: z.number().int().min(1).max(6).optional(), practicalPeriods: z.number().int().min(1).max(6).optional(),
  roomType: z.string().trim().min(1).max(40).optional(), practicalRoomType: z.string().trim().min(1).max(40).optional(),
  practicalCapabilities: z.array(z.string().trim().toUpperCase().min(2).max(40)).max(20).optional(),
  classSize: z.number().int().min(0).max(500).nullable().optional(), mandatory: z.boolean().optional(),
});

R.put("/requirements/bulk", requirePermission("teaching.requirements"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ semesterId: id, classGroupIds: z.array(id).min(1).max(500), subjectIds: z.array(id).min(1).max(500), values: reqValues, allowOutsideCurriculum: z.boolean().default(false) }), req.body);
  const cand = await candidatePairs(b.semesterId, b.classGroupIds);
  const ok = new Set(cand.pairs.map((p) => `${p.classGroupId}|${p.subjectId}`));
  const targets: { classGroupId: string; subjectId: string }[] = [], refused: { classGroupId: string; subjectId: string; reason: string }[] = [];
  const clsIds = new Set((await prisma.classGroup.findMany({ where: { id: { in: b.classGroupIds }, semesterId: b.semesterId, active: true }, select: { id: true } })).map((c) => c.id));
  for (const c of b.classGroupIds) for (const s of b.subjectIds) {
    if (!clsIds.has(c)) { refused.push({ classGroupId: c, subjectId: s, reason: "Class is not an active class of this semester" }); continue; }
    if (!ok.has(`${c}|${s}`) && !b.allowOutsideCurriculum) { refused.push({ classGroupId: c, subjectId: s, reason: "Subject is not in this class's confirmed curriculum for the semester" }); continue; }
    targets.push({ classGroupId: c, subjectId: s });
  }
  const v = b.values;
  if (v.theorySessions === 0 && v.practicalSessions === 0 && targets.length) throw unprocessable("Configure at least one theory or practical session, or leave the requirement unconfigured", undefined, "REQUIREMENT_EMPTY");
  const sizes = await prisma.cadetClassAllocation.groupBy({ by: ["classGroupId"], where: { toDate: null, classGroupId: { in: [...clsIds] } }, _count: { _all: true } });
  const sz = new Map(sizes.map((s) => [s.classGroupId, s._count._all]));
  let created = 0, updated = 0;
  await prisma.$transaction(async (tx) => {
    for (const t of targets) {
      const where = { semesterId_classGroupId_subjectId: { semesterId: b.semesterId, classGroupId: t.classGroupId, subjectId: t.subjectId } };
      const cur = await tx.teachingRequirement.findUnique({ where });
      const data: Record<string, unknown> = { ...v, active: true };
      if (v.classSize === undefined && !cur?.classSize) data.classSize = sz.get(t.classGroupId) || null;
      if (cur) { await tx.teachingRequirement.update({ where, data }); updated++; } else { await tx.teachingRequirement.create({ data: { semesterId: b.semesterId, ...t, ...data } as never }); created++; }
    }
    await audit(req, { action: "teaching.requirements_bulk", entityType: "Semester", entityId: b.semesterId, after: { created, updated, refused: refused.length, values: v } }, tx);
  });
  res.json({ created, updated, refused });
}));

R.patch("/requirements/:id", requirePermission("teaching.requirements"), asyncHandler(async (req, res) => {
  const v = parse(reqValues.extend({ active: z.boolean().optional() }), req.body);
  const cur = await prisma.teachingRequirement.findUnique({ where: { id: req.params.id! } });
  if (!cur) throw notFound("Requirement not found");
  const row = await prisma.$transaction(async (tx) => { const r = await tx.teachingRequirement.update({ where: { id: cur.id }, data: v }); await audit(req, { action: "teaching.requirement_update", entityType: "TeachingRequirement", entityId: cur.id, before: cur, after: r }, tx); return r; });
  res.json(row);
}));
R.delete("/requirements/:id", requirePermission("teaching.requirements"), asyncHandler(async (req, res) => {
  const r = await prisma.teachingRequirement.updateMany({ where: { id: req.params.id! }, data: { active: false } });
  if (!r.count) throw notFound("Requirement not found");
  await audit(req, { action: "teaching.requirement_deactivate", entityType: "TeachingRequirement", entityId: req.params.id! });
  res.json({ ok: true });
}));

export interface Issue { code: string; severity: "ERROR" | "WARNING"; message: string; link?: string; classCode?: string; subjectCode?: string }
/** Missing / inconsistent configuration, with an explanation and the page that fixes it. */
export async function requirementIssues(semesterId: string): Promise<Issue[]> {
  const issues: Issue[] = [];
  const cand = await candidatePairs(semesterId);
  if (!cand.classes.length) issues.push({ code: "NO_CLASSES", severity: "ERROR", message: "This semester has no active class groups", link: "/academics/classes" });
  for (const c of cand.streamsWithoutCurriculum) issues.push({ code: "NO_CONFIRMED_CURRICULUM", severity: "WARNING", message: `Class ${c} has no CONFIRMED curriculum for this semester, so no subjects can be suggested`, link: "/academics/curriculum", classCode: c });
  const reqs = await prisma.teachingRequirement.findMany({ where: { semesterId, active: true } });
  const have = new Map(reqs.map((r) => [`${r.classGroupId}|${r.subjectId}`, r]));
  const cls = new Map(cand.classes.map((c) => [c.id, c.code])), sub = new Map(cand.subjects.map((s) => [s.id, s.code]));
  for (const p of cand.pairs) {
    const r = have.get(`${p.classGroupId}|${p.subjectId}`);
    if (!r) issues.push({ code: "NOT_CONFIGURED", severity: "WARNING", message: `${cls.get(p.classGroupId)} / ${sub.get(p.subjectId)}: weekly teaching hours are not configured`, link: "/teaching/requirements", classCode: cls.get(p.classGroupId), subjectCode: sub.get(p.subjectId) });
    else if (r.theorySessions + r.practicalSessions === 0) issues.push({ code: "ZERO_HOURS", severity: "WARNING", message: `${cls.get(p.classGroupId)} / ${sub.get(p.subjectId)}: no theory or practical session is set`, link: "/teaching/requirements", classCode: cls.get(p.classGroupId), subjectCode: sub.get(p.subjectId) });
  }
  const rooms = await prisma.room.findMany({ where: { active: true } });
  const elig = await prisma.facultySubjectEligibility.findMany({ where: { active: true }, select: { subjectId: true, canTheory: true, canPractical: true } });
  const subs = await prisma.subject.findMany({ where: { id: { in: reqs.map((r) => r.subjectId) } }, select: { id: true, code: true } });
  const code = new Map(subs.map((s) => [s.id, s.code]));
  for (const r of reqs) {
    const cc = cls.get(r.classGroupId) ?? r.classGroupId, sc = code.get(r.subjectId) ?? r.subjectId;
    if (r.theorySessions + r.practicalSessions === 0) continue;
    if (r.theorySessions > 0 && !elig.some((e) => e.subjectId === r.subjectId && e.canTheory)) issues.push({ code: "NO_ELIGIBLE_THEORY_TEACHER", severity: "ERROR", message: `${cc} / ${sc}: no faculty member is eligible to teach this subject's theory`, link: "/teaching/eligibility", classCode: cc, subjectCode: sc });
    if (r.practicalSessions > 0 && !elig.some((e) => e.subjectId === r.subjectId && e.canPractical)) issues.push({ code: "NO_ELIGIBLE_PRACTICAL_TEACHER", severity: "ERROR", message: `${cc} / ${sc}: no faculty member is eligible to teach this subject's practical`, link: "/teaching/eligibility", classCode: cc, subjectCode: sc });
    if (rooms.length) {
      if (r.theorySessions > 0 && !rooms.some((m) => m.roomType === r.roomType && (!r.classSize || m.capacity >= r.classSize))) issues.push({ code: "NO_SUITABLE_ROOM", severity: "ERROR", message: `${cc} / ${sc}: no active ${r.roomType.toLowerCase()} fits ${r.classSize ?? "this class"} cadets`, link: "/timetable/rooms", classCode: cc, subjectCode: sc });
      if (r.practicalSessions > 0 && !rooms.some((m) => m.roomType === r.practicalRoomType && (!r.classSize || m.capacity >= r.classSize) && (!(r.practicalCapabilities?.length) || r.practicalCapabilities.every((cap) => (m.capabilities ?? []).includes(cap))))) {
        const capNote = r.practicalCapabilities?.length ? ` with capability [${r.practicalCapabilities.join(", ")}]` : "";
        issues.push({ code: "NO_SUITABLE_LAB", severity: "ERROR", message: `${cc} / ${sc}: no active ${r.practicalRoomType.toLowerCase()}${capNote} fits ${r.classSize ?? "this class"} cadets`, link: "/timetable/rooms", classCode: cc, subjectCode: sc });
      }
    }
  }
  return issues;
}
R.get("/requirements/validate", requireAnyPermission("teaching.requirements", "teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id }), req.query);
  const issues = await requirementIssues(semesterId);
  res.json({ semesterId, ready: !issues.some((i) => i.severity === "ERROR"), issues });
}));

// ───────────────────────── Automatic faculty allocation ─────────────────────────
interface RunResult {
  assignments: (Assignment & { fixed: boolean; edited?: boolean })[];
  unassigned: { componentId: string; reasons: { code: string; message: string }[] }[];
  workload: ReturnType<typeof allocate>["workload"]; stats: ReturnType<typeof allocate>["stats"];
  components: PlanInput["components"]; external: PlanInput["external"]; skipped: PlanInput["skipped"]; problems: unknown[];
  preservedManual?: PlanInput["external"];
  previousAuto?: PlanInput["replaceableAuto"];
  reallocationSummary?: { preservedManualCount: number; replacedCount: number; unchangedAutoCount: number; newlyCoveredCount: number };
}
type RunRow = { id: string; semesterId: string; state: string; params: unknown; result: unknown; inputHash: string; note: string | null; createdAt: Date; committedAt: Date | null; createdById: string };
const view = (run: RunRow) => ({ id: run.id, semesterId: run.semesterId, state: run.state, params: run.params, note: run.note, createdAt: run.createdAt, committedAt: run.committedAt, createdById: run.createdById, result: run.result as RunResult });

function toEngineInput(plan: PlanInput) { const { engine } = plan; return { components: engine.components, teachers: engine.teachers, eligibility: engine.eligibility }; }
function enrich(plan: PlanInput, res: ReturnType<typeof allocate>, fixedIds: Set<string>, edited: Set<string> = new Set()): RunResult {
  const v = validateAssignments(toEngineInput(plan), res.assignments);
  return { assignments: res.assignments.map((a) => ({ ...a, pinned: fixedIds.has(a.componentId), fixed: fixedIds.has(a.componentId), ...(edited.has(a.componentId) ? { edited: true } : {}) })), unassigned: res.unassigned, workload: res.workload, stats: res.stats, components: plan.components, external: plan.external, skipped: plan.skipped, problems: v.problems };
}

R.get("/allocation/readiness", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const q = parse(z.object({
    semesterId: id,
    replaceAuto: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
    classGroupIds: z.union([z.string(), z.array(id)]).optional(),
  }), req.query);
  const replaceAuto = q.replaceAuto === true || q.replaceAuto === "true";
  const classGroupIds = Array.isArray(q.classGroupIds) ? q.classGroupIds : q.classGroupIds ? q.classGroupIds.split(",").filter(Boolean) : undefined;
  const plan = await loadPlanInput(q.semesterId, { classGroupIds, replaceAuto });
  const basePlan = replaceAuto ? await loadPlanInput(q.semesterId, { classGroupIds, replaceAuto: false }) : plan;
  const reqIssues = await requirementIssues(q.semesterId);
  const blockers: { code: string; message: string; link: string }[] = [];
  const totalConfigured = basePlan.components.length + basePlan.external.length;
  const hasAutoToReplace = basePlan.external.some((e) => e.source === "AUTO_ALLOCATION") || plan.replaceableAuto.length > 0;
  if (totalConfigured === 0) {
    blockers.push({ code: "NO_COMPONENTS", message: "No teaching requirement has configured weekly hours for this semester", link: "/teaching/requirements" });
  }
  if (!plan.engine.eligibility.length) {
    blockers.push({ code: "NO_ELIGIBILITY", message: "No faculty eligibility has been configured", link: "/teaching/eligibility" });
  }
  const errorIssues = reqIssues.filter((i) => i.severity === "ERROR");
  for (const ei of errorIssues) blockers.push({ code: ei.code, message: ei.message, link: ei.link ?? "/teaching/requirements" });

  let status: "NO_REQUIREMENTS" | "BLOCKED" | "ALL_ASSIGNED" | "READY_REALLOCATE" | "READY" = "READY";
  let statusMessage = "Ready to generate automatic faculty allocation.";
  if (totalConfigured === 0) {
    status = "NO_REQUIREMENTS";
    statusMessage = "No teaching requirements with weekly hours are configured for this semester.";
  } else if (blockers.length > 0) {
    status = "BLOCKED";
    statusMessage = blockers[0]!.message;
  } else if (!plan.components.length && basePlan.external.length > 0 && !replaceAuto) {
    status = "ALL_ASSIGNED";
    statusMessage = hasAutoToReplace
      ? "All configured teaching requirements are already assigned. Enable 'Re-allocate earlier automatic assignments' to optimize or replace existing automatic assignments."
      : "All configured teaching requirements are covered by manual assignments.";
  } else if (replaceAuto && plan.replaceableAuto.length > 0) {
    status = "READY_REALLOCATE";
    statusMessage = `Ready to re-allocate ${plan.components.length} requirement component(s) (${plan.replaceableAuto.length} earlier automatic assignment(s) eligible for optimization; ${plan.external.length} manual assignment(s) preserved).`;
  }

  const ready = blockers.length === 0 && plan.components.length > 0;
  const noProfile = plan.engine.teachers.filter((t) => t.maxWeeklyPeriods === null && plan.engine.eligibility.some((e) => e.facultyId === t.id));
  res.json({
    semesterId: q.semesterId,
    status,
    message: statusMessage,
    ready,
    canReallocate: blockers.length === 0 && hasAutoToReplace,
    replaceAuto,
    blockers,
    warnings: [...reqIssues.filter((i) => i.severity !== "ERROR"), ...(noProfile.length ? [{ code: "NO_WEEKLY_LIMIT", severity: "WARNING", message: `${noProfile.length} eligible faculty have no weekly maximum configured (treated as unlimited)`, link: "/teaching/workload" }] : [])],
    counts: {
      components: plan.components.length,
      requirementsSkipped: plan.skipped.length,
      existingAssignmentsHonoured: plan.external.length,
      replaceableAuto: plan.replaceableAuto.length,
      eligibleTeachers: new Set(plan.engine.eligibility.map((e) => e.facultyId)).size,
    },
    skipped: plan.skipped,
  });
}));

R.post("/allocation/runs", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ semesterId: id, classGroupIds: z.array(id).max(500).optional(), replaceAuto: z.boolean().default(false), fixed: z.array(z.object({ componentId: id, facultyId: id })).max(2000).default([]), note: z.string().trim().max(300).optional() }), req.body);
  const plan = await loadPlanInput(b.semesterId, { classGroupIds: b.classGroupIds, replaceAuto: b.replaceAuto });
  if (!plan.components.length) throw unprocessable("There is nothing to allocate: every requirement with configured weekly hours already has an assignment, or none is configured. Configure weekly hours first.", { skipped: plan.skipped, existing: plan.external.length }, "NOTHING_TO_ALLOCATE");
  const res0 = allocate({ ...plan.engine, pinned: b.fixed });
  const baseResult = enrich(plan, res0, new Set(b.fixed.map((f) => f.componentId)));
  const prevByKey = new Map<string, string>();
  for (const prev of plan.replaceableAuto) {
    for (const k of prev.covers === "BOTH" ? ["THEORY", "PRACTICAL"] : [prev.covers]) {
      prevByKey.set(`${prev.classGroupId}|${prev.subjectId}|${k}`, prev.facultyId);
    }
  }
  const compById = new Map(plan.components.map((c) => [c.id, c]));
  let replacedCount = 0, unchangedAutoCount = 0, newlyCoveredCount = 0;
  for (const a of baseResult.assignments) {
    const c = compById.get(a.componentId);
    if (!c) continue;
    const oldFac = prevByKey.get(`${c.classGroupId}|${c.subjectId}|${c.kind}`);
    if (!oldFac) newlyCoveredCount++;
    else if (oldFac === a.facultyId) unchangedAutoCount++;
    else replacedCount++;
  }
  const result: RunResult = {
    ...baseResult,
    preservedManual: plan.external,
    previousAuto: plan.replaceableAuto,
    reallocationSummary: {
      preservedManualCount: plan.external.length,
      replacedCount,
      unchangedAutoCount,
      newlyCoveredCount,
    },
  };
  const run = await prisma.$transaction(async (tx) => {
    const r = await tx.facultyAllocationRun.create({ data: { semesterId: b.semesterId, state: "PREVIEW", params: { classGroupIds: b.classGroupIds ?? null, replaceAuto: b.replaceAuto, fixed: b.fixed } as never, result: result as never, inputHash: plan.hash, note: b.note ?? null, createdById: req.auth!.userId } });
    await audit(req, { action: "teaching.allocation_preview", entityType: "FacultyAllocationRun", entityId: r.id, after: { semesterId: b.semesterId, replaceAuto: b.replaceAuto, stats: result.stats, reallocationSummary: result.reallocationSummary } }, tx);
    return r;
  });
  res.status(201).json(view(run));
}));

R.get("/allocation/runs", requireAnyPermission("teaching.allocate", "teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id.optional() }), req.query);
  const runs = await prisma.facultyAllocationRun.findMany({ where: semesterId ? { semesterId } : {}, orderBy: { createdAt: "desc" }, take: 100 });
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(runs.flatMap((r) => [r.createdById, r.committedById].filter(Boolean) as string[]))] } }, select: { id: true, username: true } });
  const un = new Map(users.map((u) => [u.id, u.username]));
  res.json({ items: runs.map((r) => ({ id: r.id, semesterId: r.semesterId, state: r.state, note: r.note, createdAt: r.createdAt, committedAt: r.committedAt, createdBy: un.get(r.createdById) ?? null, committedBy: r.committedById ? un.get(r.committedById) ?? null : null, stats: (r.result as unknown as RunResult).stats, unassigned: (r.result as unknown as RunResult).unassigned.length })) });
}));
R.get("/allocation/runs/:id", requireAnyPermission("teaching.allocate", "teaching.view"), asyncHandler(async (req, res) => {
  const run = await prisma.facultyAllocationRun.findUnique({ where: { id: req.params.id! } });
  if (!run) throw notFound("Allocation run not found");
  res.json(view(run));
}));

async function previewForUpdate(runId: string) {
  const run = await prisma.facultyAllocationRun.findUnique({ where: { id: runId } });
  if (!run) throw notFound("Allocation run not found");
  if (run.state !== "PREVIEW") throw conflict(`This allocation is ${run.state.toLowerCase()} and can no longer be changed`, { state: run.state }, "NOT_A_PREVIEW");
  const p = run.params as { classGroupIds: string[] | null; replaceAuto: boolean; fixed: { componentId: string; facultyId: string }[] };
  const plan = await loadPlanInput(run.semesterId, { classGroupIds: p.classGroupIds ?? undefined, replaceAuto: p.replaceAuto });
  if (plan.hash !== run.inputHash) {
    await prisma.facultyAllocationRun.updateMany({ where: { id: run.id, state: "PREVIEW" }, data: { state: "STALE" } });
    throw conflict("The academic data this preview was based on has changed. Generate a new preview.", undefined, "STALE_PREVIEW");
  }
  return { run, plan, params: p, result: run.result as unknown as RunResult };
}

/** Manual edits: change the teacher of components, un-assign them, and fix/unfix. The whole resulting set is validated; invalid edits are refused. */
R.patch("/allocation/runs/:id", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ changes: z.array(z.object({ componentId: id, facultyId: id.nullable().optional(), fixed: z.boolean().optional() })).min(1).max(500) }), req.body);
  const { run, plan, params, result } = await previewForUpdate(req.params.id!);
  const cur = new Map(result.assignments.map((a) => [a.componentId, { ...a }]));
  const edited = new Set(result.assignments.filter((a) => a.edited).map((a) => a.componentId));
  const comps = new Set(plan.components.map((c) => c.id));
  for (const ch of b.changes) {
    if (!comps.has(ch.componentId)) throw unprocessable(`Unknown teaching requirement ${ch.componentId}`, undefined, "UNKNOWN_COMPONENT");
    if (ch.facultyId === null) { cur.delete(ch.componentId); edited.add(ch.componentId); continue; }
    const existing = cur.get(ch.componentId);
    const facultyId = ch.facultyId ?? existing?.facultyId;
    if (!facultyId) throw unprocessable("Choose a teacher before fixing an unassigned requirement", undefined, "NO_TEACHER");
    if (facultyId !== existing?.facultyId) edited.add(ch.componentId);
    cur.set(ch.componentId, { componentId: ch.componentId, facultyId, pinned: false, fixed: ch.fixed ?? (facultyId === existing?.facultyId ? existing.fixed : true) });
  }
  const all = [...cur.values()];
  const v = validateAssignments(toEngineInput(plan), all);
  if (!v.valid) throw unprocessable("This change would break an allocation rule", v.problems, "ALLOCATION_INVALID");
  const re = allocate({ ...plan.engine, pinned: all.map((a) => ({ componentId: a.componentId, facultyId: a.facultyId })) });
  const fixedIds = new Set(all.filter((a) => a.fixed).map((a) => a.componentId));
  const next = enrich(plan, { ...re, assignments: re.assignments.map((a) => ({ ...a, pinned: fixedIds.has(a.componentId) })) }, fixedIds, edited);
  const saved = await prisma.$transaction(async (tx) => {
    const r = await tx.facultyAllocationRun.update({ where: { id: run.id }, data: { result: next as never, params: { ...params, fixed: all.filter((a) => a.fixed).map((a) => ({ componentId: a.componentId, facultyId: a.facultyId })) } as never } });
    await audit(req, { action: "teaching.allocation_edit", entityType: "FacultyAllocationRun", entityId: run.id, after: { changes: b.changes } }, tx);
    return r;
  });
  res.json(view(saved));
}));

/** Re-run only the chosen components (and any still unassigned); everything else stays exactly as reviewed. */
R.post("/allocation/runs/:id/regenerate", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ componentIds: z.array(id).max(2000).default([]) }), req.body ?? {});
  const { run, plan, params, result } = await previewForUpdate(req.params.id!);
  const release = new Set(b.componentIds);
  const keep = result.assignments.filter((a) => a.fixed || !release.has(a.componentId));
  const fixedIds = new Set(result.assignments.filter((a) => a.fixed).map((a) => a.componentId));
  const re = allocate({ ...plan.engine, pinned: keep.map((a) => ({ componentId: a.componentId, facultyId: a.facultyId })) });
  const next = enrich(plan, re, fixedIds);
  const saved = await prisma.$transaction(async (tx) => { const r = await tx.facultyAllocationRun.update({ where: { id: run.id }, data: { result: next as never, params: { ...params } as never } }); await audit(req, { action: "teaching.allocation_regenerate", entityType: "FacultyAllocationRun", entityId: run.id, after: { released: release.size } }, tx); return r; });
  res.json(view(saved));
}));

R.post("/allocation/runs/:id/revalidate", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const { run, plan, result } = await previewForUpdate(req.params.id!);
  const v = validateAssignments(toEngineInput(plan), result.assignments);
  res.json({ id: run.id, stale: false, valid: v.valid, problems: v.problems, unassigned: result.unassigned.length });
}));

R.post("/allocation/runs/:id/discard", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const r = await prisma.facultyAllocationRun.updateMany({ where: { id: req.params.id!, state: "PREVIEW" }, data: { state: "DISCARDED" } });
  if (!r.count) throw conflict("Only a preview can be discarded", undefined, "NOT_A_PREVIEW");
  await audit(req, { action: "teaching.allocation_discard", entityType: "FacultyAllocationRun", entityId: req.params.id! });
  res.json({ ok: true });
}));

/**
 * Transactional commit. Defences: (1) idempotent retry of an already-committed run, (2) a per-semester advisory lock serialises
 * concurrent commits, (3) atomic PREVIEW→COMMITTED claim, (4) the input hash is recomputed INSIDE the transaction so stale previews
 * are refused, (5) existing MANUAL assignments are never touched; replaced AUTO rows are ended (history kept).
 * Marks scope: only (faculty, subject, class) rows for the term's own classes are created — no other class or term gains access.
 */
R.post("/allocation/runs/:id/commit", requirePermission("teaching.allocate"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ acceptUnassigned: z.boolean().default(false) }), req.body ?? {});
  const run0 = await prisma.facultyAllocationRun.findUnique({ where: { id: req.params.id! } });
  if (!run0) throw notFound("Allocation run not found");
  if (run0.state === "COMMITTED") return void res.json({ ...view(run0), idempotent: true });
  if (run0.state !== "PREVIEW") throw conflict(`This allocation is ${run0.state.toLowerCase()}; generate a new preview`, { state: run0.state }, run0.state === "STALE" ? "STALE_PREVIEW" : "NOT_A_PREVIEW");
  let out: { run: RunRow; idempotent: boolean; created: number; ended: number };
  try {
    out = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"faculty-allocation:" + run0.semesterId}))`;
      const claimed = await tx.facultyAllocationRun.updateMany({ where: { id: run0.id, state: "PREVIEW" }, data: { state: "COMMITTED", committedById: req.auth!.userId, committedAt: new Date() } });
      if (!claimed.count) {
        const now = await tx.facultyAllocationRun.findUnique({ where: { id: run0.id } });
        if (now?.state === "COMMITTED") return { run: now, idempotent: true, created: 0, ended: 0 };
        throw conflict("This allocation was changed by another commit", undefined, "CONCURRENT_COMMIT");
      }
      const p = run0.params as { classGroupIds: string[] | null; replaceAuto: boolean };
      const plan = await loadPlanInput(run0.semesterId, { classGroupIds: p.classGroupIds ?? undefined, replaceAuto: p.replaceAuto });
      if (plan.hash !== run0.inputHash) throw new HttpError(409, "STALE_PREVIEW", "The academic data this preview was based on has changed. Generate a new preview.");
      const result = run0.result as unknown as RunResult;
      const v = validateAssignments(toEngineInput(plan), result.assignments);
      if (!v.valid) throw unprocessable("The allocation no longer satisfies the allocation rules", v.problems, "ALLOCATION_INVALID");
      if (result.unassigned.length && !b.acceptUnassigned) throw unprocessable(`${result.unassigned.length} requirement(s) are still unassigned. Resolve them, or commit explicitly accepting a partial allocation.`, { unassigned: result.unassigned.length }, "UNASSIGNED_REMAIN");
      const comp = new Map(plan.components.map((c) => [c.id, c]));
      const g = new Map<string, { facultyId: string; classGroupId: string; subjectId: string; kinds: Set<string> }>();
      for (const a of result.assignments) {
        const c = comp.get(a.componentId)!;
        const k = `${a.facultyId}|${c.classGroupId}|${c.subjectId}`;
        if (!g.has(k)) g.set(k, { facultyId: a.facultyId, classGroupId: c.classGroupId, subjectId: c.subjectId, kinds: new Set() });
        g.get(k)!.kinds.add(c.kind);
      }
      let created = 0, ended = 0;
      const now = new Date();
      for (const r of plan.replaceableAuto) { const e = await tx.facultySubjectAssignment.updateMany({ where: { id: r.assignmentId, endedAt: null }, data: { endedAt: now } }); ended += e.count; }
      for (const x of [...g.values()].sort((a, b2) => (a.classGroupId + a.subjectId).localeCompare(b2.classGroupId + b2.subjectId))) {
        const covers = x.kinds.size === 2 ? "BOTH" : [...x.kinds][0]!;
        const dup = await tx.facultySubjectAssignment.findFirst({ where: { facultyId: x.facultyId, classGroupId: x.classGroupId, subjectId: x.subjectId, endedAt: null } });
        if (dup) continue;
        await tx.facultySubjectAssignment.create({ data: { facultyId: x.facultyId, classGroupId: x.classGroupId, subjectId: x.subjectId, covers, source: "AUTO_ALLOCATION", allocationRunId: run0.id, assignedById: req.auth!.userId } });
        created++;
      }
      await audit(req, { action: "teaching.allocation_commit", entityType: "FacultyAllocationRun", entityId: run0.id, after: { created, ended, unassigned: result.unassigned.length, semesterId: run0.semesterId } }, tx);
      const done = await tx.facultyAllocationRun.findUnique({ where: { id: run0.id } });
      return { run: done!, idempotent: false, created, ended };
    }, { timeout: 30000 });
  } catch (e) {
    if (e instanceof HttpError && e.code === "STALE_PREVIEW") await prisma.facultyAllocationRun.updateMany({ where: { id: run0.id, state: "PREVIEW" }, data: { state: "STALE" } });
    throw e;
  }
  res.json({ ...view(out.run), idempotent: out.idempotent, created: out.created, ended: out.ended });
}));

/** Current committed picture for a semester: who teaches what, and what remains unassigned. */
R.get("/allocation/current", requireAnyPermission("teaching.allocate", "teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id }), req.query);
  const plan = await loadPlanInput(semesterId);
  const classes = await prisma.classGroup.findMany({ where: { semesterId, active: true }, select: { id: true } });
  const asg = await prisma.facultySubjectAssignment.findMany({ where: { endedAt: null, classGroupId: { in: classes.map((c) => c.id) } }, include: { faculty: { select: { fullName: true } }, subject: { select: { code: true, name: true } }, classGroup: { select: { code: true } } }, orderBy: [{ classGroupId: "asc" }] });
  res.json({ semesterId, assignments: asg.map((a) => ({ id: a.id, faculty: a.faculty.fullName, facultyId: a.facultyId, subject: a.subject, classCode: a.classGroup.code, covers: a.covers, source: a.source, allocationRunId: a.allocationRunId, fromDate: a.fromDate })), unassignedComponents: plan.components.map((c) => ({ componentId: c.id, classCode: c.classCode, subjectCode: c.subjectCode, subjectName: c.subjectName, kind: c.kind, periods: c.periods })), skipped: plan.skipped });
}));
