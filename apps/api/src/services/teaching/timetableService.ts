import { prisma } from "../../db.js";
import { generate, validate, startsFor, type Conflict, type Placed, type SessionReq, type TimetableContext } from "./timetableEngine.js";
import { DAY_NAMES, getWorkingDays } from "./data.js";

export const EXTRA_DAYS_KEY = "teaching.extra_working_days";
/** Local-date helpers: dates in the calendar are stored as UTC-midnight dates and compared by their ISO date part. */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);
export const weekdayOf = (iso: string) => { const n = new Date(`${iso}T00:00:00Z`).getUTCDay(); return n === 0 ? 7 : n; };
const mins = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h! * 60 + m!; };

export interface PeriodRow { number: number; label: string; startTime: string; endTime: string; isBreak: boolean }
export interface Warn { code: string; severity: "ERROR" | "WARNING" | "INFO"; message: string; sessionIds?: string[]; date?: string; link?: string }
export interface ExtraDay { date: string; name: string; follows: number }

export async function getExtraDays(): Promise<ExtraDay[]> {
  const s = await prisma.systemSetting.findUnique({ where: { key: EXTRA_DAYS_KEY } });
  return Array.isArray(s?.value) ? (s!.value as unknown as ExtraDay[]) : [];
}

export async function loadContext(): Promise<{ ctx: TimetableContext; periods: PeriodRow[]; workingDays: number[] | null }> {
  const periods = await prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } });
  const workingDays = await getWorkingDays();
  const rooms = await prisma.room.findMany({ where: { active: true }, orderBy: { code: "asc" } });
  const unav = await prisma.facultyUnavailability.findMany({ where: { fromDate: null, toDate: null } });
  const unavailable = new Map<string, Set<string>>();
  const teaching = periods.filter((p) => !p.isBreak).map((p) => p.number);
  for (const u of unav) {
    const set = unavailable.get(u.facultyId) ?? new Set<string>();
    for (const d of u.dayOfWeek ? [u.dayOfWeek] : workingDays ?? []) for (const p of u.periodNo ? [u.periodNo] : teaching) set.add(`${d}|${p}`);
    unavailable.set(u.facultyId, set);
  }
  const prof = await prisma.facultyWorkloadProfile.findMany();
  return { ctx: { days: workingDays ?? [], periods: periods.map((p) => ({ number: p.number, isBreak: p.isBreak })), rooms: rooms.map((r) => ({ id: r.id, roomType: r.roomType, capacity: r.capacity })), unavailable, maxDaily: new Map(prof.map((p) => [p.facultyId, p.maxDailyPeriods])) }, periods, workingDays };
}

export interface RequestMeta { classGroupId: string; classCode: string; subjectId: string; subjectCode: string; subjectName: string; kind: "THEORY" | "PRACTICAL"; ordinal: number }
export interface Requests { reqs: SessionReq[]; meta: Map<string, RequestMeta>; noFaculty: { classCode: string; subjectCode: string; kind: string; sessions: number }[]; required: Map<string, number> }
const kindKey = (c: string, s: string, k: string) => `${c}|${s}|${k}`;

/** Session requests derived ONLY from configured requirements and the active (approved) faculty assignments. */
export async function buildRequests(semesterId: string): Promise<Requests> {
  const classes = await prisma.classGroup.findMany({ where: { semesterId, active: true }, select: { id: true, code: true } });
  const reqRows = await prisma.teachingRequirement.findMany({ where: { semesterId, active: true, classGroupId: { in: classes.map((c) => c.id) } } });
  const subs = await prisma.subject.findMany({ where: { id: { in: [...new Set(reqRows.map((r) => r.subjectId))] }, active: true }, select: { id: true, code: true, name: true } });
  const sub = new Map(subs.map((s) => [s.id, s]));
  const cls = new Map(classes.map((c) => [c.id, c.code]));
  const asg = await prisma.facultySubjectAssignment.findMany({ where: { endedAt: null, classGroupId: { in: classes.map((c) => c.id) } }, orderBy: { fromDate: "asc" } });
  const reqs: SessionReq[] = []; const meta = new Map<string, RequestMeta>(); const noFaculty: Requests["noFaculty"] = []; const required = new Map<string, number>();
  for (const r of reqRows) {
    const s = sub.get(r.subjectId); if (!s) continue;
    for (const kind of ["THEORY", "PRACTICAL"] as const) {
      const n = kind === "THEORY" ? r.theorySessions : r.practicalSessions, per = kind === "THEORY" ? r.theoryPeriods : r.practicalPeriods;
      if (n <= 0) continue;
      required.set(kindKey(r.classGroupId, r.subjectId, kind), n);
      const a = asg.find((x) => x.classGroupId === r.classGroupId && x.subjectId === r.subjectId && (x.covers === "BOTH" || x.covers === kind));
      if (!a) { noFaculty.push({ classCode: cls.get(r.classGroupId)!, subjectCode: s.code, kind, sessions: n }); continue; }
      for (let i = 0; i < n; i++) {
        const id = `${cls.get(r.classGroupId)}/${s.code}/${kind[0]}${i + 1}`;
        reqs.push({ id, classGroupId: r.classGroupId, subjectId: r.subjectId, facultyId: a.facultyId, kind, periods: per, roomType: kind === "THEORY" ? r.roomType : r.practicalRoomType, classSize: r.classSize });
        meta.set(id, { classGroupId: r.classGroupId, classCode: cls.get(r.classGroupId)!, subjectId: r.subjectId, subjectCode: s.code, subjectName: s.name, kind, ordinal: i + 1 });
      }
    }
  }
  return { reqs, meta, noFaculty, required };
}

/** Sessions of OTHER published timetables occupy teachers and rooms too (shared resources). */
export async function foreignOccupancy(excludeSemesterId: string): Promise<{ reqs: SessionReq[]; placed: Placed[] }> {
  const other = await prisma.timetableSession.findMany({ where: { timetable: { status: "PUBLISHED", semesterId: { not: excludeSemesterId } } } });
  const reqs: SessionReq[] = other.map((s) => ({ id: `pub:${s.id}`, classGroupId: s.classGroupId, subjectId: s.subjectId, facultyId: s.facultyId, kind: s.kind as "THEORY" | "PRACTICAL", periods: s.periods, roomType: "", classSize: null }));
  return { reqs, placed: other.map((s) => ({ id: `pub:${s.id}`, day: s.dayOfWeek, start: s.startPeriod, roomId: s.roomId, locked: true })) };
}

export interface DbSession { id: string; classGroupId: string; subjectId: string; facultyId: string; roomId: string | null; dayOfWeek: number; startPeriod: number; periods: number; kind: string; locked: boolean }

/** Stable engine ids for persisted sessions: class/subject/kind ordinal by position. */
export async function sessionIdMap(semesterId: string, sessions: DbSession[]) {
  const classes = await prisma.classGroup.findMany({ where: { id: { in: [...new Set(sessions.map((s) => s.classGroupId))] } }, select: { id: true, code: true } });
  const subs = await prisma.subject.findMany({ where: { id: { in: [...new Set(sessions.map((s) => s.subjectId))] } }, select: { id: true, code: true, name: true } });
  const cls = new Map(classes.map((c) => [c.id, c.code])), sub = new Map(subs.map((s) => [s.id, s]));
  const rr = await prisma.teachingRequirement.findMany({ where: { semesterId, active: true } });
  const rk = new Map(rr.map((r) => [`${r.classGroupId}|${r.subjectId}`, r]));
  const groups = new Map<string, DbSession[]>();
  for (const s of sessions) { const k = kindKey(s.classGroupId, s.subjectId, s.kind); (groups.get(k) ?? groups.set(k, []).get(k)!).push(s); }
  const toEngine = new Map<string, string>(), fromEngine = new Map<string, string>(); const reqs: SessionReq[] = []; const meta = new Map<string, RequestMeta>();
  for (const list of groups.values()) {
    list.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startPeriod - b.startPeriod || a.id.localeCompare(b.id));
    list.forEach((s, i) => {
      const r = rk.get(`${s.classGroupId}|${s.subjectId}`); const sb = sub.get(s.subjectId);
      const eid = `${cls.get(s.classGroupId) ?? s.classGroupId}/${sb?.code ?? s.subjectId}/${s.kind[0]}${i + 1}`;
      toEngine.set(s.id, eid); fromEngine.set(eid, s.id);
      reqs.push({ id: eid, classGroupId: s.classGroupId, subjectId: s.subjectId, facultyId: s.facultyId, kind: s.kind as "THEORY" | "PRACTICAL", periods: s.periods, roomType: (s.kind === "THEORY" ? r?.roomType : r?.practicalRoomType) ?? (s.kind === "THEORY" ? "CLASSROOM" : "LABORATORY"), classSize: r?.classSize ?? null });
      meta.set(eid, { classGroupId: s.classGroupId, classCode: cls.get(s.classGroupId) ?? "?", subjectId: s.subjectId, subjectCode: sb?.code ?? "?", subjectName: sb?.name ?? "?", kind: s.kind as "THEORY" | "PRACTICAL", ordinal: i + 1 });
    });
  }
  return { toEngine, fromEngine, reqs, meta };
}

export const placedOf = (sessions: DbSession[], toEngine: Map<string, string>): Placed[] => sessions.map((s) => ({ id: toEngine.get(s.id)!, day: s.dayOfWeek, start: s.startPeriod, roomId: s.roomId, locked: s.locked }));

export interface Validation { errors: Warn[]; warnings: Warn[]; coverage: { required: number; scheduled: number; missing: { classCode: string; subjectCode: string; kind: string; missingSessions: number }[]; noFaculty: Requests["noFaculty"] }; hardConflicts: Conflict[] }

/** Full validation of a timetable draft or published set. `errors` block publication; `warnings` are shown and never hidden. */
export async function validateTimetable(semesterId: string, sessions: DbSession[]): Promise<Validation> {
  const { ctx, periods, workingDays } = await loadContext();
  const idm = await sessionIdMap(semesterId, sessions);
  const foreign = await foreignOccupancy(semesterId);
  const placed = [...placedOf(sessions, idm.toEngine), ...foreign.placed];
  const conflicts = validate([...idm.reqs, ...foreign.reqs], placed, ctx).filter((c) => c.sessionIds.some((i) => !i.startsWith("pub:")));
  // Engine messages carry raw ids; show class codes, teacher names and room codes (and day names) instead.
  const names = new Map<string, string>();
  for (const c of await prisma.classGroup.findMany({ where: { semesterId }, select: { id: true, code: true } })) names.set(c.id, c.code);
  for (const f of await prisma.faculty.findMany({ select: { id: true, fullName: true } })) names.set(f.id, f.fullName);
  for (const r of await prisma.room.findMany({ select: { id: true, code: true } })) names.set(r.id, r.code);
  const human = (m: string) => { let o = m; for (const id of m.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g) ?? []) o = o.split(id).join(names.get(id) ?? "(unknown)"); return o.replace(/\bday (\d)\b/g, (_x, d) => DAY_NAMES[Number(d)] ?? `day ${d}`); };
  const errors: Warn[] = conflicts.map((c) => ({ code: c.code, severity: "ERROR", message: human(c.message) + (c.sessionIds.some((i) => i.startsWith("pub:")) ? " (conflicts with another published timetable)" : ""), sessionIds: c.sessionIds.filter((i) => !i.startsWith("pub:")).map((i) => idm.fromEngine.get(i)!).filter(Boolean) }));
  const warnings: Warn[] = [];
  if (!workingDays) errors.push({ code: "NO_WORKING_DAYS", severity: "ERROR", message: "Working days are not configured", link: "/timetable/calendar" });
  if (!periods.some((p) => !p.isBreak)) errors.push({ code: "NO_PERIODS", severity: "ERROR", message: "No teaching periods are configured", link: "/timetable/periods" });

  // approved allocation + eligibility
  const need = await buildRequests(semesterId);
  const asg = await prisma.facultySubjectAssignment.findMany({ where: { endedAt: null, classGroupId: { in: [...new Set(sessions.map((s) => s.classGroupId))] } } });
  const elig = await prisma.facultySubjectEligibility.findMany({ where: { active: true } });
  const fac = new Map((await prisma.faculty.findMany({ where: { id: { in: [...new Set(sessions.map((s) => s.facultyId))] } }, select: { id: true, fullName: true, active: true } })).map((f) => [f.id, f]));
  for (const s of sessions) {
    const m = idm.meta.get(idm.toEngine.get(s.id)!)!; const f = fac.get(s.facultyId);
    const label = `${m.classCode} ${m.subjectCode} (${m.kind.toLowerCase()})`;
    if (!f?.active) { errors.push({ code: "FACULTY_INACTIVE", severity: "ERROR", message: `${label}: the assigned teacher is missing or inactive`, sessionIds: [s.id] }); continue; }
    const e = elig.find((x) => x.facultyId === s.facultyId && x.subjectId === s.subjectId);
    if (!e || !(s.kind === "THEORY" ? e.canTheory : e.canPractical)) errors.push({ code: "FACULTY_NOT_ELIGIBLE", severity: "ERROR", message: `${label}: ${f.fullName} is not eligible for ${s.kind.toLowerCase()} teaching of this subject`, sessionIds: [s.id] });
    const a = asg.find((x) => x.classGroupId === s.classGroupId && x.subjectId === s.subjectId && x.facultyId === s.facultyId && (x.covers === "BOTH" || x.covers === s.kind));
    if (!a) warnings.push({ code: "NOT_THE_APPROVED_ASSIGNMENT", severity: "WARNING", message: `${label}: ${f.fullName} is not the teacher currently assigned to this class and subject`, sessionIds: [s.id], link: "/teaching/allocation" });
  }
  // coverage
  const have = new Map<string, number>();
  for (const s of sessions) have.set(kindKey(s.classGroupId, s.subjectId, s.kind), (have.get(kindKey(s.classGroupId, s.subjectId, s.kind)) ?? 0) + 1);
  const classes = await prisma.classGroup.findMany({ where: { semesterId }, select: { id: true, code: true } });
  const subs = await prisma.subject.findMany({ select: { id: true, code: true } });
  const cc = new Map(classes.map((c) => [c.id, c.code])), sc = new Map(subs.map((s) => [s.id, s.code]));
  const missing: Validation["coverage"]["missing"] = []; let required = 0;
  for (const [k, n] of need.required) { const [c, s, kind] = k.split("|"); const h = have.get(k) ?? 0; required += n; const isNoFac = need.noFaculty.some((x) => x.classCode === cc.get(c!) && x.subjectCode === sc.get(s!) && x.kind === kind); if (h < n || isNoFac) missing.push({ classCode: cc.get(c!)!, subjectCode: sc.get(s!)!, kind: kind!, missingSessions: isNoFac ? n : n - h }); if (h > n) warnings.push({ code: "MORE_SESSIONS_THAN_REQUIRED", severity: "WARNING", message: `${cc.get(c!)} ${sc.get(s!)} ${kind!.toLowerCase()}: ${h} sessions scheduled but ${n} required` }); }
  const missingTotal = missing.reduce((n, m) => n + m.missingSessions, 0);
  if (missingTotal) warnings.push({ code: "UNSCHEDULED_REQUIREMENTS", severity: "WARNING", message: `${missingTotal} required session(s) are not scheduled` });
  for (const nf of need.noFaculty) warnings.push({ code: "NO_FACULTY_ASSIGNED", severity: "WARNING", message: `${nf.classCode} ${nf.subjectCode} (${nf.kind.toLowerCase()}): no faculty member is assigned, so ${nf.sessions} session(s) cannot be scheduled`, link: "/teaching/allocation" });

  // dated checks across the term
  const sem = await prisma.semester.findUnique({ where: { id: semesterId } });
  if (!sem?.startDate || !sem?.endDate) warnings.push({ code: "TERM_DATES_MISSING", severity: "WARNING", message: "The semester start/end dates are not set, so holiday and examination checks cannot run for dates", link: "/timetable/calendar" });
  else {
    const holidays = new Map((await prisma.holiday.findMany({ where: { date: { gte: sem.startDate, lte: sem.endDate } } })).map((h) => [isoDate(h.date), h.name]));
    const extras = new Map((await getExtraDays()).map((e) => [e.date, e]));
    const pm = new Map(periods.map((p) => [p.number, p]));
    const exams = await prisma.examinationSchedule.findMany({ where: { OR: [{ semesterId }, { semesterId: null }], endsAt: { gte: sem.startDate }, startsAt: { lte: new Date(sem.endDate.getTime() + 86400000) } }, select: { id: true, title: true, startsAt: true, endsAt: true, classGroupId: true, published: true, subjectId: true } });
    const dated = await prisma.facultyUnavailability.findMany({ where: { fromDate: { not: null }, toDate: { not: null } } });
    const sOf = (s: DbSession) => { const first = pm.get(s.startPeriod), last = pm.get(s.startPeriod + s.periods - 1); return first && last ? { start: first.startTime, end: last.endTime } : null; };
    let examN = 0; const holidayHit = new Map<string, number>(); let datedN = 0;
    const days = new Set(workingDays ?? []);
    for (let t = sem.startDate.getTime(); t <= sem.endDate.getTime(); t += 86400000) {
      const iso = isoDate(new Date(t)); const wd = extras.get(iso)?.follows ?? weekdayOf(iso);
      const working = days.has(wd) || extras.has(iso);
      if (!working) continue;
      const todays = sessions.filter((s) => s.dayOfWeek === wd);
      if (holidays.has(iso)) { if (todays.length) holidayHit.set(`${iso} ${holidays.get(iso)}`, todays.length); continue; }
      for (const s of todays) {
        const tm = sOf(s); if (!tm) continue;
        const a = new Date(`${iso}T${tm.start}:00`).getTime(), b = new Date(`${iso}T${tm.end}:00`).getTime();
        for (const ex of exams) {
          if (ex.classGroupId && ex.classGroupId !== s.classGroupId) continue;
          if (ex.startsAt.getTime() < b && ex.endsAt.getTime() > a && examN < 200) { examN++; const m = idm.meta.get(idm.toEngine.get(s.id)!)!; warnings.push({ code: "EXAM_CLASH", severity: "WARNING", date: iso, sessionIds: [s.id], message: `${iso}: ${m.classCode} ${m.subjectCode} (${tm.start}–${tm.end}) overlaps examination "${ex.title}"${ex.published ? "" : " (unpublished)"}`, link: "/timetable/history" }); }
        }
        for (const u of dated) if (u.facultyId === s.facultyId && u.fromDate! <= new Date(`${iso}T00:00:00Z`) && u.toDate! >= new Date(`${iso}T00:00:00Z`) && (u.dayOfWeek === null || u.dayOfWeek === wd) && (u.periodNo === null || (u.periodNo >= s.startPeriod && u.periodNo < s.startPeriod + s.periods)) && datedN < 200) { datedN++; warnings.push({ code: "FACULTY_DATED_UNAVAILABLE", severity: "WARNING", date: iso, sessionIds: [s.id], message: `${iso}: the teacher of ${idm.meta.get(idm.toEngine.get(s.id)!)!.classCode} ${idm.meta.get(idm.toEngine.get(s.id)!)!.subjectCode} is unavailable${u.reason ? ` (${u.reason})` : ""}` }); }
      }
    }
    for (const [k, n] of holidayHit) warnings.push({ code: "HOLIDAY", severity: "INFO", message: `${k}: ${n} session(s) fall on this holiday and will not be held` });
    if (examN >= 200) warnings.push({ code: "EXAM_CLASH_TRUNCATED", severity: "INFO", message: "More than 200 examination clashes; only the first 200 are listed" });
  }
  return { errors, warnings, coverage: { required, scheduled: sessions.length, missing, noFaculty: need.noFaculty }, hardConflicts: conflicts };
}

/** Run the solver for a semester, honouring locked sessions. */
export async function runGeneration(semesterId: string, lockedSessions: DbSession[]) {
  const need = await buildRequests(semesterId);
  const { ctx, periods, workingDays } = await loadContext();
  const foreign = await foreignOccupancy(semesterId);
  // locked sessions must still match a current requirement; others are dropped and reported
  const lockedPlaced: Placed[] = []; const dropped: string[] = [];
  const counters = new Map<string, number>(); const lockedReqs = new Map<string, SessionReq>();
  const sorted = [...lockedSessions].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startPeriod - b.startPeriod);
  for (const s of sorted) {
    const k = kindKey(s.classGroupId, s.subjectId, s.kind);
    const cands = need.reqs.filter((r) => r.classGroupId === s.classGroupId && r.subjectId === s.subjectId && r.kind === s.kind && r.periods === s.periods && r.facultyId === s.facultyId && !lockedReqs.has(r.id));
    const r = cands[0];
    if (!r) { dropped.push(s.id); continue; }
    counters.set(k, (counters.get(k) ?? 0) + 1); lockedReqs.set(r.id, r);
    lockedPlaced.push({ id: r.id, day: s.dayOfWeek, start: s.startPeriod, roomId: s.roomId, locked: true });
  }
  const allReqs = [...need.reqs, ...foreign.reqs];
  const result = generate(allReqs, ctx, [...lockedPlaced, ...foreign.placed]);
  const mine = result.placed.filter((p) => !p.id.startsWith("pub:"));
  return { need, result: { ...result, placed: mine, unresolved: result.unresolved.filter((u) => !u.sessionId.startsWith("pub:")) }, dropped, workingDays, periods, ctx, startsAvailable: startsFor(ctx.periods, 1).length };
}

export const dayName = (n: number) => DAY_NAMES[n] ?? String(n);
export { mins };
