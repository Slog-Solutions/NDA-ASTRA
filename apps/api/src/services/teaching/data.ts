import crypto from "node:crypto";
import { prisma } from "../../db.js";
import { HttpError } from "../../http.js";
import type { AllocationInput, Component, Eligibility, TeacherInput } from "./allocationEngine.js";

export const WORKING_DAYS_KEY = "teaching.working_days";
export const DAY_NAMES = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Working days are institution configuration (never assumed). null = not configured yet. */
export async function getWorkingDays(db: Pick<typeof prisma, "systemSetting"> = prisma): Promise<number[] | null> {
  const s = await db.systemSetting.findUnique({ where: { key: WORKING_DAYS_KEY } });
  const v = s?.value;
  return Array.isArray(v) && v.length ? (v as number[]).filter((d) => Number.isInteger(d) && d >= 1 && d <= 7).sort((a, b) => a - b) : null;
}
export const hashOf = (x: unknown) => crypto.createHash("sha256").update(JSON.stringify(x)).digest("hex");

export interface ComponentMeta extends Component { classCode: string; classSize: number | null; subjectCode: string; subjectName: string }
export interface ExternalAssignment { assignmentId: string; facultyId: string; classGroupId: string; subjectId: string; covers: string; source: string }
export interface PlanInput {
  semester: { id: string; label: string };
  engine: AllocationInput;
  components: ComponentMeta[];
  external: ExternalAssignment[];
  replaceableAuto: ExternalAssignment[];
  skipped: { requirementId: string; classCode: string; subjectCode: string; code: string; message: string }[];
  teacherNames: Map<string, string>;
  hash: string;
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** Weekly slots a teacher can possibly teach: working days × teaching periods − recurring blocked slots. null when calendar is not configured. */
export function freeSlotsFor(workingDays: number[] | null, teachingPeriods: number[], blocked: { dayOfWeek: number | null; periodNo: number | null; fromDate: Date | null; toDate: Date | null }[]): number | null {
  if (!workingDays || teachingPeriods.length === 0) return null;
  let n = 0;
  for (const d of workingDays) for (const p of teachingPeriods) {
    const b = blocked.some((u) => !u.fromDate && !u.toDate && (u.dayOfWeek === null || u.dayOfWeek === d) && (u.periodNo === null || u.periodNo === p));
    if (!b) n++;
  }
  return n;
}

export async function loadPlanInput(semesterId: string, opts: { classGroupIds?: string[]; replaceAuto?: boolean } = {}): Promise<PlanInput> {
  const semester = await prisma.semester.findUnique({ where: { id: semesterId }, select: { id: true, label: true } });
  if (!semester) throw new HttpError(404, "NOT_FOUND", "Semester not found");
  const classes = await prisma.classGroup.findMany({ where: { semesterId, active: true, ...(opts.classGroupIds?.length ? { id: { in: opts.classGroupIds } } : {}) }, select: { id: true, code: true }, orderBy: { code: "asc" } });
  const classIds = classes.map((c) => c.id);
  const classCode = new Map(classes.map((c) => [c.id, c.code]));
  const reqs = await prisma.teachingRequirement.findMany({ where: { semesterId, active: true, classGroupId: { in: classIds } }, orderBy: [{ classGroupId: "asc" }, { subjectId: "asc" }] });
  return buildPlan(semester, classes, classCode, reqs, opts.replaceAuto ?? false);
}

async function buildPlan(semester: { id: string; label: string }, classes: { id: string; code: string }[], classCode: Map<string, string>, reqs: any[], replaceAuto: boolean): Promise<PlanInput> {
  const classIds = classes.map((c) => c.id);
  const subjects = await prisma.subject.findMany({ where: { id: { in: [...new Set(reqs.map((r) => r.subjectId))] }, active: true }, select: { id: true, code: true, name: true } });
  const subj = new Map(subjects.map((s) => [s.id, s]));
  const sizes = await prisma.cadetClassAllocation.groupBy({ by: ["classGroupId"], where: { classGroupId: { in: classIds }, toDate: null }, _count: { _all: true } });
  const sizeOf = new Map(sizes.map((s) => [s.classGroupId, s._count._all]));

  const components: ComponentMeta[] = []; const skipped: PlanInput["skipped"] = [];
  for (const r of reqs) {
    const s = subj.get(r.subjectId);
    if (!s) { skipped.push({ requirementId: r.id, classCode: classCode.get(r.classGroupId) ?? "?", subjectCode: "?", code: "SUBJECT_INACTIVE", message: "The subject is inactive or missing" }); continue; }
    const t = r.theorySessions * r.theoryPeriods, p = r.practicalSessions * r.practicalPeriods;
    if (t + p === 0) { skipped.push({ requirementId: r.id, classCode: classCode.get(r.classGroupId)!, subjectCode: s.code, code: "TEACHING_HOURS_NOT_CONFIGURED", message: "No weekly theory or practical sessions are configured; hours are never inferred from credits" }); continue; }
    const base = { requirementId: r.id, classGroupId: r.classGroupId, subjectId: r.subjectId, mandatory: r.mandatory, classCode: classCode.get(r.classGroupId)!, classSize: r.classSize ?? sizeOf.get(r.classGroupId) ?? null, subjectCode: s.code, subjectName: s.name };
    if (t > 0) components.push({ ...base, id: `${r.id}:T`, kind: "THEORY", periods: t });
    if (p > 0) components.push({ ...base, id: `${r.id}:P`, kind: "PRACTICAL", periods: p });
  }

  // Existing live assignments (all classes) consume capacity; MANUAL ones are never replaced.
  const allActive = await prisma.facultySubjectAssignment.findMany({ where: { endedAt: null }, select: { id: true, facultyId: true, classGroupId: true, subjectId: true, covers: true, source: true } });
  const inRun = new Set(classIds);
  const external: ExternalAssignment[] = []; const replaceableAuto: ExternalAssignment[] = [];
  const outside = allActive.filter((a) => !inRun.has(a.classGroupId));
  const inside = allActive.filter((a) => inRun.has(a.classGroupId));
  const coveredBy = new Map<string, ExternalAssignment>(); // `${class}|${subject}|${kind}`
  for (const a of inside) {
    const e: ExternalAssignment = { assignmentId: a.id, facultyId: a.facultyId, classGroupId: a.classGroupId, subjectId: a.subjectId, covers: a.covers, source: a.source };
    if (a.source === "AUTO_ALLOCATION" && replaceAuto) { replaceableAuto.push(e); continue; }
    external.push(e);
    for (const k of a.covers === "BOTH" ? ["THEORY", "PRACTICAL"] : [a.covers]) coveredBy.set(`${a.classGroupId}|${a.subjectId}|${k}`, e);
  }
  const free: ComponentMeta[] = []; const extLoad = new Map<string, number>(); const extGroups = new Map<string, Set<string>>();
  const bump = (f: string, periods: number, g: string) => { extLoad.set(f, (extLoad.get(f) ?? 0) + periods); (extGroups.get(f) ?? extGroups.set(f, new Set()).get(f)!).add(g); };
  for (const c of components) { const e = coveredBy.get(`${c.classGroupId}|${c.subjectId}|${c.kind}`); if (e) bump(e.facultyId, c.periods, c.classGroupId); else free.push(c); }
  // assignments outside this run: weekly load from their own requirement when configured
  if (outside.length) {
    const oreq = await prisma.teachingRequirement.findMany({ where: { active: true, OR: outside.map((a) => ({ classGroupId: a.classGroupId, subjectId: a.subjectId })) } });
    const key = new Map(oreq.map((r) => [`${r.classGroupId}|${r.subjectId}`, r]));
    for (const a of outside) { const r = key.get(`${a.classGroupId}|${a.subjectId}`); const t = r ? r.theorySessions * r.theoryPeriods : 0, p = r ? r.practicalSessions * r.practicalPeriods : 0; const n = a.covers === "THEORY" ? t : a.covers === "PRACTICAL" ? p : t + p; bump(a.facultyId, n, a.classGroupId); }
  }

  const eligRows = await prisma.facultySubjectEligibility.findMany({ where: { active: true } });
  const faculty = await prisma.faculty.findMany({ where: { active: true }, select: { id: true, fullName: true } });
  const fIds = new Set(faculty.map((f) => f.id));
  const eligibility: Eligibility[] = eligRows.filter((e) => fIds.has(e.facultyId)).map((e) => ({ facultyId: e.facultyId, subjectId: e.subjectId, canTheory: e.canTheory, canPractical: e.canPractical, preference: e.preference }));
  const profiles = new Map((await prisma.facultyWorkloadProfile.findMany()).map((p) => [p.facultyId, p]));
  const unav = await prisma.facultyUnavailability.findMany();
  const workingDays = await getWorkingDays();
  const periods = (await prisma.teachingPeriod.findMany({ where: { isBreak: false } })).map((p) => p.number);
  const teachers: TeacherInput[] = faculty.map((f) => {
    const p = profiles.get(f.id);
    return { id: f.id, name: f.fullName, active: true, maxClassGroups: p?.maxClassGroups ?? null, maxWeeklyPeriods: p?.maxWeeklyPeriods ?? null, targetWeeklyPeriods: p?.targetWeeklyPeriods ?? null, otherPeriods: (p?.otherResponsibilityPeriods ?? 0) + (extLoad.get(f.id) ?? 0), freeSlots: (() => { const fs = freeSlotsFor(workingDays, periods, unav.filter((u) => u.facultyId === f.id)); return fs === null ? null : Math.max(0, fs - (extLoad.get(f.id) ?? 0)); })(), baseGroups: [...(extGroups.get(f.id) ?? [])] };
  });
  const past = await prisma.facultySubjectAssignment.findMany({ where: { classGroupId: { in: classIds } }, select: { facultyId: true, classGroupId: true, subjectId: true } });
  const continuity = [...new Set(past.map((a) => `${a.facultyId}|${a.classGroupId}|${a.subjectId}`))].sort();

  const engine: AllocationInput = { components: free, teachers, eligibility, pinned: [], continuity };
  const hash = hashOf({
    s: semester.id, classes: classIds.sort(), replaceAuto,
    reqs: reqs.map((r) => [r.id, r.theorySessions, r.theoryPeriods, r.practicalSessions, r.practicalPeriods, r.active, r.mandatory]).sort(),
    elig: eligibility.map((e) => [e.facultyId, e.subjectId, e.canTheory, e.canPractical, e.preference]).sort(),
    prof: [...profiles.values()].map((p) => [p.facultyId, p.maxClassGroups, p.maxDailyPeriods, p.maxWeeklyPeriods, p.targetWeeklyPeriods, p.otherResponsibilityPeriods]).sort(),
    unav: unav.map((u) => [u.facultyId, u.dayOfWeek, u.periodNo, u.fromDate && isoDay(u.fromDate), u.toDate && isoDay(u.toDate)]).sort(),
    ext: allActive.map((a) => [a.id, a.facultyId, a.classGroupId, a.subjectId, a.covers]).sort(), fac: faculty.map((f) => f.id).sort(), wd: workingDays, per: periods.sort(),
  });
  return { semester, engine, components: free, external, replaceableAuto, skipped, teacherNames: new Map(faculty.map((f) => [f.id, f.fullName])), hash };
}
