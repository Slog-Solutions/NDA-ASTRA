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

/**
 * Per-date exceptions to a timetable's weekly pattern (a session cancelled on one date, or taught by a named substitute on one date).
 * Stored in SystemSetting (no schema change) keyed by timetable; the weekly pattern itself is never altered.
 */
export interface TtException { date: string; classGroupId: string; subjectId: string; kind: string; dayOfWeek: number; startPeriod: number; action: "CANCEL" | "SUBSTITUTE"; substituteFacultyId: string | null; reason: string; byId: string; at: string }
export const EXC_KEY = (timetableId: string) => `teaching.exceptions.${timetableId}`;
export const OVERLAP_AUTHORITY_KEY = "teaching.exam_overlap_authority";
export async function getExceptions(timetableId: string): Promise<TtException[]> {
  const s = await prisma.systemSetting.findUnique({ where: { key: EXC_KEY(timetableId) } });
  return Array.isArray(s?.value) ? (s!.value as unknown as TtException[]) : [];
}
export async function setExceptions(timetableId: string, list: TtException[], userId: string | null) {
  await prisma.systemSetting.upsert({ where: { key: EXC_KEY(timetableId) }, update: { value: list as never, updatedById: userId }, create: { key: EXC_KEY(timetableId), value: list as never, description: "Per-date timetable exceptions (cancellations / substitutions)", updatedById: userId } });
}
export const excKey = (e: { date: string; classGroupId: string; subjectId: string; kind: string; dayOfWeek: number; startPeriod: number }) => `${e.date}|${e.classGroupId}|${e.subjectId}|${e.kind}|${e.dayOfWeek}|${e.startPeriod}`;
export async function getOverlapAuthority(): Promise<string | null> {
  const v = (await prisma.systemSetting.findUnique({ where: { key: OVERLAP_AUTHORITY_KEY } }))?.value;
  return typeof v === "string" && v.trim() ? v.trim() : null;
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
  return { ctx: { days: workingDays ?? [], periods: periods.map((p) => ({ number: p.number, isBreak: p.isBreak })), rooms: rooms.map((r) => ({ id: r.id, roomType: r.roomType, capacity: r.capacity, capabilities: r.capabilities ?? [] })), unavailable, maxDaily: new Map(prof.map((p) => [p.facultyId, p.maxDailyPeriods])) }, periods, workingDays };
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
        reqs.push({ id, classGroupId: r.classGroupId, subjectId: r.subjectId, facultyId: a.facultyId, kind, periods: per, roomType: kind === "THEORY" ? r.roomType : r.practicalRoomType, classSize: r.classSize, requiredCapabilities: kind === "PRACTICAL" ? (r.practicalCapabilities ?? []) : [] });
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
      reqs.push({ id: eid, classGroupId: s.classGroupId, subjectId: s.subjectId, facultyId: s.facultyId, kind: s.kind as "THEORY" | "PRACTICAL", periods: s.periods, roomType: (s.kind === "THEORY" ? r?.roomType : r?.practicalRoomType) ?? (s.kind === "THEORY" ? "CLASSROOM" : "LABORATORY"), classSize: r?.classSize ?? null, requiredCapabilities: s.kind === "PRACTICAL" ? (r?.practicalCapabilities ?? []) : [] });
      meta.set(eid, { classGroupId: s.classGroupId, classCode: cls.get(s.classGroupId) ?? "?", subjectId: s.subjectId, subjectCode: sb?.code ?? "?", subjectName: sb?.name ?? "?", kind: s.kind as "THEORY" | "PRACTICAL", ordinal: i + 1 });
    });
  }
  return { toEngine, fromEngine, reqs, meta };
}

export const placedOf = (sessions: DbSession[], toEngine: Map<string, string>): Placed[] => sessions.map((s) => ({ id: toEngine.get(s.id)!, day: s.dayOfWeek, start: s.startPeriod, roomId: s.roomId, locked: s.locked }));

export interface Validation { errors: Warn[]; warnings: Warn[]; staleFacultyCount: number; coverage: { required: number; scheduled: number; missing: { classCode: string; subjectCode: string; kind: string; missingSessions: number }[]; noFaculty: Requests["noFaculty"] }; hardConflicts: Conflict[] }

/** Full validation of a timetable draft or published set. `errors` block publication; `warnings` are shown and never hidden. */
export async function validateTimetable(semesterId: string, sessions: DbSession[], timetableId?: string, opts?: { strictFaculty?: boolean }): Promise<Validation> {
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
  let staleFacultyCount = 0;
  for (const s of sessions) {
    const m = idm.meta.get(idm.toEngine.get(s.id)!)!; const f = fac.get(s.facultyId);
    const label = `${m.classCode} ${m.subjectCode} (${m.kind.toLowerCase()})`;
    if (!f?.active) { errors.push({ code: "FACULTY_INACTIVE", severity: "ERROR", message: `${label}: the assigned teacher is missing or inactive`, sessionIds: [s.id] }); continue; }
    const e = elig.find((x) => x.facultyId === s.facultyId && x.subjectId === s.subjectId);
    if (!e || !(s.kind === "THEORY" ? e.canTheory : e.canPractical)) errors.push({ code: "FACULTY_NOT_ELIGIBLE", severity: "ERROR", message: `${label}: ${f.fullName} is not eligible for ${s.kind.toLowerCase()} teaching of this subject`, sessionIds: [s.id] });
    const a = asg.find((x) => x.classGroupId === s.classGroupId && x.subjectId === s.subjectId && x.facultyId === s.facultyId && (x.covers === "BOTH" || x.covers === s.kind));
    if (!a) {
      staleFacultyCount++;
      if (opts?.strictFaculty) {
        errors.push({ code: "NOT_THE_APPROVED_ASSIGNMENT", severity: "ERROR", message: `${label}: ${f.fullName} is no longer the active assigned faculty for this class and subject. Regenerate or update the timetable before publishing.`, sessionIds: [s.id], link: "/timetable/editor" });
      } else {
        warnings.push({ code: "NOT_THE_APPROVED_ASSIGNMENT", severity: "WARNING", message: `${label}: ${f.fullName} is not the teacher currently assigned to this class and subject`, sessionIds: [s.id], link: "/teaching/allocation" });
      }
    }
  }
  if (staleFacultyCount > 0 && !opts?.strictFaculty) {
    warnings.unshift({
      code: "TIMETABLE_STALE_FACULTY",
      severity: "WARNING",
      message: `${staleFacultyCount} session(s) reference an outdated faculty assignment after allocation changes. Timetable regeneration or revalidation is required before publishing.`,
      link: "/timetable/editor",
    });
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
    let examN = 0; const holidayHit = new Map<string, number>(); let datedN = 0; let handledN = 0; let truncated = false;
    const excMap = new Map((timetableId ? await getExceptions(timetableId) : []).map((e) => [excKey(e), e]));
    const overlapAuthority = await getOverlapAuthority();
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
        const sk = excKey({ date: iso, classGroupId: s.classGroupId, subjectId: s.subjectId, kind: s.kind, dayOfWeek: s.dayOfWeek, startPeriod: s.startPeriod }); const exc = excMap.get(sk);
        const mm = idm.meta.get(idm.toEngine.get(s.id)!)!;
        for (const ex of exams) {
          if (ex.classGroupId && ex.classGroupId !== s.classGroupId) continue;
          if (!(ex.startsAt.getTime() < b && ex.endsAt.getTime() > a)) continue;
          if (exc) { handledN++; continue; }
          if (examN >= 200) { truncated = true; continue; }
          examN++;
          const msg = `${iso}: ${mm.classCode} ${mm.subjectCode} (${tm.start}–${tm.end}) overlaps ${ex.published ? "published" : "unpublished"} examination "${ex.title}"`;
          if (ex.published && !overlapAuthority) errors.push({ code: "EXAM_CLASH", severity: "ERROR", date: iso, sessionIds: [s.id], message: `${msg}. Cancel the session on this date, or record an authorising order for teaching during examinations.`, link: "/timetable/editor" });
          else warnings.push({ code: "EXAM_CLASH", severity: "WARNING", date: iso, sessionIds: [s.id], message: `${msg}${ex.published && overlapAuthority ? ` (permitted under: ${overlapAuthority})` : ""}`, link: "/timetable/history" });
        }
        for (const u of dated) if (u.facultyId === s.facultyId && u.fromDate! <= new Date(`${iso}T00:00:00Z`) && u.toDate! >= new Date(`${iso}T00:00:00Z`) && (u.dayOfWeek === null || u.dayOfWeek === wd) && (u.periodNo === null || (u.periodNo >= s.startPeriod && u.periodNo < s.startPeriod + s.periods))) {
          if (exc?.action === "CANCEL") { handledN++; continue; }
          if (exc?.action === "SUBSTITUTE") {
            const why = await substituteProblem(exc, s, iso, wd, sessions, foreign, dated);
            if (why) errors.push({ code: "SUBSTITUTE_INVALID", severity: "ERROR", date: iso, sessionIds: [s.id], message: `${iso}: ${mm.classCode} ${mm.subjectCode}: ${why}` }); else handledN++;
            continue;
          }
          if (datedN >= 200) { truncated = true; continue; }
          datedN++; errors.push({ code: "FACULTY_DATED_UNAVAILABLE", severity: "ERROR", date: iso, sessionIds: [s.id], message: `${iso}: the teacher of ${mm.classCode} ${mm.subjectCode} is unavailable${u.reason ? ` (${u.reason})` : ""}. Cancel the session on this date or name a substitute.`, link: "/timetable/editor" });
        }
      }
    }
    for (const [k, n] of holidayHit) warnings.push({ code: "HOLIDAY", severity: "INFO", message: `${k}: ${n} session(s) fall on this holiday and will not be held` });
    if (truncated) errors.push({ code: "CLASHES_TRUNCATED", severity: "ERROR", message: "More than 200 dated clashes (examinations or teacher absences) were found; only the first 200 are listed. Resolve these and validate again." });
    if (handledN) warnings.push({ code: "DATED_EXCEPTIONS", severity: "INFO", message: `${handledN} dated clash(es) are handled by recorded cancellations or substitutions` });
  }
  return { errors, warnings, staleFacultyCount, coverage: { required, scheduled: sessions.length, missing, noFaculty: need.noFaculty }, hardConflicts: conflicts };
}


async function substituteProblem(exc: TtException, s: DbSession, iso: string, wd: number, sessions: DbSession[], foreign: Awaited<ReturnType<typeof foreignOccupancy>>, dated: { facultyId: string; fromDate: Date | null; toDate: Date | null; dayOfWeek: number | null; periodNo: number | null }[]): Promise<string | null> {
  const subId = exc.substituteFacultyId; if (!subId) return "no substitute teacher is named";
  const f = await prisma.faculty.findUnique({ where: { id: subId }, select: { fullName: true, active: true } });
  if (!f?.active) return "the substitute teacher is missing or inactive";
  const e = await prisma.facultySubjectEligibility.findFirst({ where: { facultyId: subId, subjectId: s.subjectId, active: true } });
  if (!e || !(s.kind === "THEORY" ? e.canTheory : e.canPractical)) return `${f.fullName} is not eligible for this subject`;
  const lo = s.startPeriod, hi = s.startPeriod + s.periods - 1;
  if (sessions.some((x) => x.id !== s.id && x.facultyId === subId && x.dayOfWeek === wd && x.startPeriod <= hi && x.startPeriod + x.periods - 1 >= lo)) return `${f.fullName} already teaches at that time`;
  if (foreign.reqs.some((r) => r.facultyId === subId && foreign.placed.some((p) => p.id === r.id && p.day === wd && p.start <= hi && p.start + r.periods - 1 >= lo))) return `${f.fullName} teaches another published timetable at that time`;
  const day = new Date(`${iso}T00:00:00Z`);
  if (dated.some((u) => u.facultyId === subId && u.fromDate! <= day && u.toDate! >= day && (u.dayOfWeek === null || u.dayOfWeek === wd) && (u.periodNo === null || (u.periodNo >= lo && u.periodNo <= hi)))) return `${f.fullName} is unavailable on ${iso}`;
  return null;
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
