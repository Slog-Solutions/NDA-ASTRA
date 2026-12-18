import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, conflict, forbidden, notFound, parse, unprocessable } from "../http.js";
import { requireAnyPermission, requirePermission } from "../middleware/index.js";
import { audit } from "../services/audit.js";
import { render, type Format, MIME, FORMATS } from "../documents/render.js";
import { DAY_NAMES, WORKING_DAYS_KEY, getWorkingDays } from "../services/teaching/data.js";
import { EXTRA_DAYS_KEY, OVERLAP_AUTHORITY_KEY, excKey, getExceptions, getOverlapAuthority, setExceptions, type TtException, buildRequests, getExtraDays, isoDate, loadContext, runGeneration, validateTimetable, weekdayOf, type DbSession } from "../services/teaching/timetableService.js";

export const timetableRouter = Router();
const R = timetableRouter;
const id = z.string().min(1);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM");
const rev = (t: { params: unknown }) => Number((t.params as { rev?: number } | null)?.rev ?? 0);

// ───────────────────────── Calendar configuration ─────────────────────────
R.get("/config", requireAnyPermission("teaching.calendar", "teaching.rooms", "teaching.view", "teaching.timetable_generate"), asyncHandler(async (_req, res) => {
  const [periods, rooms, holidays, workingDays, extra, semesters] = await Promise.all([
    prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } }), prisma.room.findMany({ orderBy: { code: "asc" } }),
    prisma.holiday.findMany({ orderBy: { date: "asc" } }), getWorkingDays(), getExtraDays(),
    prisma.semester.findMany({ orderBy: [{ academicYear: { startDate: "desc" } }, { number: "asc" }], select: { id: true, label: true, number: true, startDate: true, endDate: true, academicYear: { select: { label: true, isCurrent: true } } } }),
  ]);
  res.json({ workingDays, dayNames: DAY_NAMES, periods, rooms, holidays: holidays.map((h) => ({ id: h.id, date: isoDate(h.date), name: h.name })), extraWorkingDays: extra, semesters });
}));

R.put("/calendar/working-days", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const { days } = parse(z.object({ days: z.array(z.number().int().min(1).max(7)).min(1).max(7) }), req.body);
  const set = [...new Set(days)].sort();
  const used = await prisma.timetableSession.findMany({ where: { timetable: { status: { in: ["DRAFT", "PUBLISHED"] } }, dayOfWeek: { notIn: set } }, select: { dayOfWeek: true }, distinct: ["dayOfWeek"] });
  if (used.length) throw conflict(`Timetables still schedule sessions on ${used.map((u) => DAY_NAMES[u.dayOfWeek]).join(", ")}; move those sessions first`, used, "DAYS_IN_USE");
  await prisma.$transaction(async (tx) => { const before = await tx.systemSetting.findUnique({ where: { key: WORKING_DAYS_KEY } }); await tx.systemSetting.upsert({ where: { key: WORKING_DAYS_KEY }, create: { key: WORKING_DAYS_KEY, value: set, description: "Teaching working days (1=Mon..7=Sun)", updatedById: req.auth!.userId }, update: { value: set, updatedById: req.auth!.userId } }); await audit(req, { action: "teaching.working_days_set", entityType: "SystemSetting", entityId: WORKING_DAYS_KEY, before: before?.value, after: set }, tx); });
  res.json({ days: set });
}));

R.patch("/calendar/semesters/:id", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ startDate: z.string().date(), endDate: z.string().date() }), req.body);
  if (b.endDate <= b.startDate) throw unprocessable("The semester must end after it starts", undefined, "DATES_INVALID");
  const cur = await prisma.semester.findUnique({ where: { id: req.params.id! }, include: { academicYear: true } });
  if (!cur) throw notFound("Semester not found");
  const ay = cur.academicYear;
  if (new Date(b.startDate) < ay.startDate || new Date(b.endDate) > ay.endDate) throw unprocessable(`The semester must lie within academic year ${ay.label} (${isoDate(ay.startDate)} to ${isoDate(ay.endDate)})`, undefined, "OUTSIDE_ACADEMIC_YEAR");
  const overlap = await prisma.semester.findFirst({ where: { academicYearId: ay.id, id: { not: cur.id }, startDate: { lte: new Date(b.endDate) }, endDate: { gte: new Date(b.startDate) } } });
  if (overlap) throw unprocessable(`The dates overlap ${overlap.label}`, undefined, "SEMESTER_OVERLAP");
  const row = await prisma.$transaction(async (tx) => { const r = await tx.semester.update({ where: { id: cur.id }, data: { startDate: new Date(b.startDate), endDate: new Date(b.endDate) } }); await audit(req, { action: "teaching.semester_dates_set", entityType: "Semester", entityId: cur.id, before: { s: cur.startDate, e: cur.endDate }, after: b }, tx); return r; });
  res.json(row);
}));

R.put("/calendar/periods", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const { periods } = parse(z.object({ periods: z.array(z.object({ number: z.number().int().min(1).max(30), label: z.string().trim().min(1).max(40), startTime: hhmm, endTime: hhmm, isBreak: z.boolean().default(false) })).min(1).max(30) }), req.body);
  const sorted = [...periods].sort((a, b) => a.number - b.number);
  const problems: { number: number; message: string }[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && sorted[i - 1]!.number === p.number) problems.push({ number: p.number, message: "Duplicate period number" });
    if (p.endTime <= p.startTime) problems.push({ number: p.number, message: "A period must end after it starts" });
    if (i > 0 && p.startTime < sorted[i - 1]!.endTime) problems.push({ number: p.number, message: `Overlaps period ${sorted[i - 1]!.number} (it ends ${sorted[i - 1]!.endTime})` });
  });
  if (!sorted.some((p) => !p.isBreak)) problems.push({ number: 0, message: "At least one teaching (non-break) period is required" });
  if (problems.length) throw unprocessable("Invalid teaching periods", problems, "PERIODS_INVALID");
  const keep = new Set(sorted.filter((p) => !p.isBreak).map((p) => p.number));
  const sess = await prisma.timetableSession.findMany({ where: { timetable: { status: { in: ["DRAFT", "PUBLISHED"] } } }, select: { startPeriod: true, periods: true } });
  const inUse = sess.filter((s) => { for (let k = 0; k < s.periods; k++) if (!keep.has(s.startPeriod + k)) return true; return false; });
  if (inUse.length) throw conflict(`${inUse.length} timetable session(s) use a period that would become a break or be removed; revise those timetables first`, undefined, "PERIODS_IN_USE");
  await prisma.$transaction(async (tx) => {
    const before = await tx.teachingPeriod.findMany();
    await tx.teachingPeriod.deleteMany({ where: { number: { notIn: sorted.map((p) => p.number) } } });
    for (const p of sorted) await tx.teachingPeriod.upsert({ where: { number: p.number }, create: p, update: p });
    await audit(req, { action: "teaching.periods_set", entityType: "TeachingPeriod", before: before.length, after: sorted }, tx);
  });
  res.json({ periods: sorted });
}));

R.post("/calendar/holidays", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ date: z.string().date(), name: z.string().trim().min(1).max(120) }), req.body);
  if (await prisma.holiday.findUnique({ where: { date: new Date(b.date) } })) throw conflict("A holiday is already recorded for this date", undefined, "HOLIDAY_EXISTS");
  const h = await prisma.$transaction(async (tx) => { const r = await tx.holiday.create({ data: { date: new Date(b.date), name: b.name } }); await audit(req, { action: "teaching.holiday_added", entityType: "Holiday", entityId: r.id, after: b }, tx); return r; });
  res.status(201).json({ id: h.id, date: b.date, name: h.name });
}));
R.delete("/calendar/holidays/:id", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const r = await prisma.holiday.deleteMany({ where: { id: req.params.id! } });
  if (!r.count) throw notFound("Holiday not found");
  await audit(req, { action: "teaching.holiday_removed", entityType: "Holiday", entityId: req.params.id! });
  res.json({ ok: true });
}));
/** Extra working days: a date that is normally a non-working day but follows another weekday's timetable. */
R.put("/calendar/extra-working-days", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const { items } = parse(z.object({ items: z.array(z.object({ date: z.string().date(), name: z.string().trim().min(1).max(120), follows: z.number().int().min(1).max(7) })).max(200) }), req.body);
  const holidays = new Set((await prisma.holiday.findMany({ select: { date: true } })).map((h) => isoDate(h.date)));
  const dup = items.filter((i, n) => items.findIndex((x) => x.date === i.date) !== n || holidays.has(i.date));
  if (dup.length) throw unprocessable("A date cannot be both an extra working day and a holiday, or appear twice", dup, "EXTRA_DAY_INVALID");
  const wd = await getWorkingDays();
  if (wd && items.some((i) => !wd.includes(i.follows))) throw unprocessable("An extra working day must follow a configured working weekday", undefined, "EXTRA_DAY_INVALID");
  await prisma.$transaction(async (tx) => { await tx.systemSetting.upsert({ where: { key: EXTRA_DAYS_KEY }, create: { key: EXTRA_DAYS_KEY, value: items as never, updatedById: req.auth!.userId }, update: { value: items as never, updatedById: req.auth!.userId } }); await audit(req, { action: "teaching.extra_days_set", entityType: "SystemSetting", entityId: EXTRA_DAYS_KEY, after: items.length }, tx); });
  res.json({ items });
}));

// ───────────────────────── Rooms ─────────────────────────
const roomBody = z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(100), roomType: z.string().trim().toUpperCase().regex(/^[A-Z_]{3,30}$/, "Use letters and underscores, e.g. CLASSROOM or LABORATORY"), capabilities: z.array(z.string().trim().toUpperCase().min(2).max(40)).max(30).default([]), capacity: z.number().int().min(0).max(2000), active: z.boolean().default(true) });
R.post("/rooms", requirePermission("teaching.rooms"), asyncHandler(async (req, res) => {
  const b = parse(roomBody, req.body);
  if (await prisma.room.findUnique({ where: { code: b.code } })) throw conflict(`Room code ${b.code} already exists`, undefined, "ROOM_EXISTS");
  const r = await prisma.$transaction(async (tx) => { const x = await tx.room.create({ data: b }); await audit(req, { action: "teaching.room_created", entityType: "Room", entityId: x.id, after: x }, tx); return x; });
  res.status(201).json(r);
}));
R.patch("/rooms/:id", requirePermission("teaching.rooms"), asyncHandler(async (req, res) => {
  const b = parse(roomBody.partial(), req.body);
  const cur = await prisma.room.findUnique({ where: { id: req.params.id! } });
  if (!cur) throw notFound("Room not found");
  if (b.code && b.code !== cur.code && (await prisma.room.findUnique({ where: { code: b.code } }))) throw conflict(`Room code ${b.code} already exists`, undefined, "ROOM_EXISTS");
  if ((b.active === false || (b.capacity !== undefined && b.capacity < cur.capacity) || (b.roomType && b.roomType !== cur.roomType))) {
    const used = await prisma.timetableSession.count({ where: { roomId: cur.id, timetable: { status: { in: ["DRAFT", "PUBLISHED"] } } } });
    if (used) throw conflict(`This room is used by ${used} timetable session(s); reassign them before deactivating it or reducing its capacity/type`, undefined, "ROOM_IN_USE");
  }
  const r = await prisma.$transaction(async (tx) => { const x = await tx.room.update({ where: { id: cur.id }, data: b }); await audit(req, { action: "teaching.room_updated", entityType: "Room", entityId: cur.id, before: cur, after: x }, tx); return x; });
  res.json(r);
}));

// ───────────────────────── Readiness / overview ─────────────────────────
async function readiness(semesterId: string) {
  const { periods, workingDays } = await loadContext();
  const rooms = await prisma.room.findMany({ where: { active: true } });
  const need = await buildRequests(semesterId);
  const sem = await prisma.semester.findUnique({ where: { id: semesterId } });
  const blockers: { code: string; message: string; link: string }[] = [], warnings: { code: string; message: string; link?: string }[] = [];
  if (!workingDays) blockers.push({ code: "NO_WORKING_DAYS", message: "Working days are not configured", link: "/timetable/calendar" });
  if (!periods.some((p) => !p.isBreak)) blockers.push({ code: "NO_PERIODS", message: "No teaching periods are configured", link: "/timetable/periods" });
  if (!rooms.length) blockers.push({ code: "NO_ROOMS", message: "No active room or laboratory is configured", link: "/timetable/rooms" });
  if (!need.reqs.length) blockers.push({ code: "NO_SESSIONS", message: need.noFaculty.length ? "Requirements exist, but no faculty is assigned to any of them. Commit a faculty allocation first." : "No teaching requirement has weekly sessions configured", link: need.noFaculty.length ? "/teaching/allocation" : "/teaching/requirements" });
  if (!sem?.startDate || !sem?.endDate) warnings.push({ code: "TERM_DATES_MISSING", message: "Semester start/end dates are not set; holiday and examination checks will be skipped", link: "/timetable/calendar" });
  for (const nf of need.noFaculty) warnings.push({ code: "NO_FACULTY_ASSIGNED", message: `${nf.classCode} ${nf.subjectCode} (${nf.kind.toLowerCase()}) has no assigned faculty; ${nf.sessions} session(s) will be unscheduled`, link: "/teaching/allocation" });
  const roomTypes = new Set(rooms.map((r) => r.roomType));
  const typeIssues = new Set<string>();
  const capIssues = new Set<string>();
  for (const r of need.reqs) {
    if (rooms.length && !roomTypes.has(r.roomType)) { typeIssues.add(r.roomType); continue; }
    const caps = r.requiredCapabilities ?? [];
    if (rooms.length && caps.length && !rooms.some((m) => m.roomType === r.roomType && (r.classSize === null || m.capacity >= r.classSize) && caps.every((c) => (m.capabilities ?? []).includes(c)))) {
      capIssues.add(`${r.roomType} [${caps.join(", ")}]`);
    }
  }
  for (const t of typeIssues) blockers.push({ code: "NO_ROOM_OF_TYPE", message: `Sessions need a ${t.toLowerCase()} but none is configured`, link: "/timetable/rooms" });
  for (const c of capIssues) blockers.push({ code: "NO_SUITABLE_LAB", message: `No active ${c.toLowerCase()} with sufficient capacity is configured for scheduled practicals`, link: "/timetable/rooms" });
  return { semesterId, ready: blockers.length === 0, blockers, warnings, counts: { sessions: need.reqs.length, rooms: rooms.length, teachingPeriods: periods.filter((p) => !p.isBreak).length, workingDays: workingDays?.length ?? 0 } };
}
R.get("/readiness", requirePermission("teaching.timetable_generate"), asyncHandler(async (req, res) => { res.json(await readiness(parse(z.object({ semesterId: id }), req.query).semesterId)); }));

const sessionRows = (id2: string) => prisma.timetableSession.findMany({ where: { timetableId: id2 } });
const dbSess = (rows: Awaited<ReturnType<typeof sessionRows>>): DbSession[] => rows.map((s) => ({ id: s.id, classGroupId: s.classGroupId, subjectId: s.subjectId, facultyId: s.facultyId, roomId: s.roomId, dayOfWeek: s.dayOfWeek, startPeriod: s.startPeriod, periods: s.periods, kind: s.kind, locked: s.locked }));

async function enriched(t: { id: string; semesterId: string }) {
  const rows = await sessionRows(t.id);
  const [classes, subs, facs, rooms, periods] = await Promise.all([
    prisma.classGroup.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.classGroupId))] } }, select: { id: true, code: true, name: true } }),
    prisma.subject.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.subjectId))] } }, select: { id: true, code: true, name: true } }),
    prisma.faculty.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.facultyId))] } }, select: { id: true, fullName: true, rank: true } }),
    prisma.room.findMany({ select: { id: true, code: true, name: true, roomType: true, capacity: true } }),
    prisma.teachingPeriod.findMany(),
  ]);
  const c = new Map(classes.map((x) => [x.id, x])), s = new Map(subs.map((x) => [x.id, x])), f = new Map(facs.map((x) => [x.id, x])), r = new Map(rooms.map((x) => [x.id, x])), p = new Map(periods.map((x) => [x.number, x]));
  return rows.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startPeriod - b.startPeriod).map((x) => ({ id: x.id, classGroupId: x.classGroupId, classCode: c.get(x.classGroupId)?.code ?? "?", className: c.get(x.classGroupId)?.name ?? "", subjectId: x.subjectId, subjectCode: s.get(x.subjectId)?.code ?? "?", subjectName: s.get(x.subjectId)?.name ?? "?", facultyId: x.facultyId, facultyName: f.get(x.facultyId)?.fullName ?? "?", roomId: x.roomId, roomCode: x.roomId ? r.get(x.roomId)?.code ?? "?" : null, roomName: x.roomId ? r.get(x.roomId)?.name ?? "" : null, dayOfWeek: x.dayOfWeek, startPeriod: x.startPeriod, periods: x.periods, kind: x.kind, locked: x.locked, startTime: p.get(x.startPeriod)?.startTime ?? null, endTime: p.get(x.startPeriod + x.periods - 1)?.endTime ?? null }));
}
const tview = (t: { id: string; semesterId: string; version: number; name: string; status: string; params: unknown; report: unknown; createdAt: Date; publishedAt: Date | null; supersedesId: string | null; revisionNote: string | null }) => ({ id: t.id, semesterId: t.semesterId, version: t.version, name: t.name, status: t.status, rev: rev(t), report: t.report, createdAt: t.createdAt, publishedAt: t.publishedAt, supersedesId: t.supersedesId, revisionNote: t.revisionNote });

// ───────────────────────── Timetables ─────────────────────────
R.get("/overview", requireAnyPermission("teaching.view", "teaching.timetable_generate"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id }), req.query);
  const [published, draft, rd, rooms, eligFaculty] = await Promise.all([
    prisma.timetable.findFirst({ where: { semesterId, status: "PUBLISHED" } }), prisma.timetable.findFirst({ where: { semesterId, status: "DRAFT" }, orderBy: { version: "desc" } }),
    readiness(semesterId), prisma.room.count({ where: { active: true } }),
    prisma.facultySubjectEligibility.findMany({ where: { active: true }, select: { facultyId: true }, distinct: ["facultyId"] }).then(async (r) => (await prisma.faculty.findMany({ where: { id: { in: r.map((x) => x.facultyId) }, active: true }, select: { id: true } }))),
  ]);
  const cur = draft ?? published;
  let validation = null, scheduled = 0;
  if (cur) { const rows = dbSess(await sessionRows(cur.id)); scheduled = rows.length; validation = await validateTimetable(semesterId, rows, cur.id); }
  const total = rd.counts.sessions;
  res.json({ semesterId, readiness: rd, published: published ? tview(published) : null, draft: draft ? tview(draft) : null, figures: { requiredSessions: total, scheduledSessions: scheduled, unscheduledSessions: validation ? validation.coverage.missing.reduce((n, m) => n + m.missingSessions, 0) : total, availableFaculty: eligFaculty.length, availableRooms: rooms, hardConflicts: validation?.errors.length ?? 0, warnings: validation?.warnings.filter((w) => w.severity === "WARNING").length ?? 0, staleFacultyAssignments: validation?.staleFacultyCount ?? 0 } });
}));

R.get("/timetables", requireAnyPermission("teaching.view", "teaching.timetable_generate"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id.optional() }), req.query);
  const rows = await prisma.timetable.findMany({ where: semesterId ? { semesterId } : {}, orderBy: [{ semesterId: "asc" }, { version: "desc" }], take: 200, include: { _count: { select: { sessions: true } } } });
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.flatMap((r) => [r.createdById, r.publishedById].filter(Boolean) as string[]))] } }, select: { id: true, username: true } });
  const un = new Map(users.map((u) => [u.id, u.username]));
  res.json({ items: rows.map((t) => ({ ...tview(t), sessions: t._count.sessions, createdBy: un.get(t.createdById) ?? null, publishedBy: t.publishedById ? un.get(t.publishedById) ?? null : null })) });
}));
R.get("/timetables/:id", requireAnyPermission("teaching.view", "teaching.timetable_generate"), asyncHandler(async (req, res) => {
  const t = await prisma.timetable.findUnique({ where: { id: req.params.id! } });
  if (!t) throw notFound("Timetable not found");
  const periods = await prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } });
  res.json({ ...tview(t), workingDays: await getWorkingDays(), dayNames: DAY_NAMES, periods, sessions: await enriched(t) });
}));
R.post("/timetables/:id/validate", requireAnyPermission("teaching.timetable_edit", "teaching.timetable_publish", "teaching.view"), asyncHandler(async (req, res) => {
  const t = await prisma.timetable.findUnique({ where: { id: req.params.id! } });
  if (!t) throw notFound("Timetable not found");
  const v = await validateTimetable(t.semesterId, dbSess(await sessionRows(t.id)), t.id);
  res.json({ timetableId: t.id, rev: rev(t), valid: v.errors.length === 0, publishable: v.errors.length === 0 && v.coverage.missing.length === 0, ...v });
}));

/** Generate (or regenerate) the single DRAFT of a semester. Locked sessions of an existing draft are kept. Nothing is published. */
R.post("/timetables/generate", requirePermission("teaching.timetable_generate"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ semesterId: id, name: z.string().trim().max(100).optional(), draftId: id.optional(), rev: z.number().int().optional(), keepLocked: z.boolean().default(true) }), req.body);
  const rd = await readiness(b.semesterId);
  if (!rd.ready) throw unprocessable("The timetable cannot be generated yet", rd.blockers, "NOT_READY");
  const out = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"timetable:" + b.semesterId}))`;
    const existing = await tx.timetable.findFirst({ where: { semesterId: b.semesterId, status: "DRAFT" }, orderBy: { version: "desc" } });
    if (existing && b.draftId !== existing.id) throw conflict("A draft already exists for this semester; regenerate it or discard it first", { draftId: existing.id }, "DRAFT_EXISTS");
    if (existing && b.rev !== undefined && b.rev !== rev(existing)) throw conflict("The draft was changed by someone else; reload it", undefined, "STALE_DRAFT");
    const locked = existing && b.keepLocked ? dbSess(await tx.timetableSession.findMany({ where: { timetableId: existing.id, locked: true } })) : [];
    const g = await runGeneration(b.semesterId, locked);
    const need = g.need;
    const report = { generatedAt: new Date().toISOString(), stats: { required: need.reqs.length, placed: g.result.placed.length, coveragePct: need.reqs.length ? Math.round((g.result.placed.length / need.reqs.length) * 1000) / 10 : 100, ejections: g.result.stats.ejections }, unresolved: g.result.unresolved.map((u) => ({ ...u, label: u.sessionId, ...(need.meta.get(u.sessionId) ?? {}) })), noFaculty: need.noFaculty, droppedLocked: g.dropped.length };
    let t = existing;
    if (existing) { await tx.timetableSession.deleteMany({ where: { timetableId: existing.id } }); t = await tx.timetable.update({ where: { id: existing.id }, data: { report: report as never, params: { rev: rev(existing) + 1 } as never, ...(b.name ? { name: b.name } : {}) } }); }
    else { const last = await tx.timetable.aggregate({ where: { semesterId: b.semesterId }, _max: { version: true } }); t = await tx.timetable.create({ data: { semesterId: b.semesterId, version: (last._max.version ?? 0) + 1, name: b.name ?? "Draft timetable", status: "DRAFT", params: { rev: 1 } as never, report: report as never, createdById: req.auth!.userId } }); }
    const lockedIds = new Set(locked.map((l) => `${l.classGroupId}|${l.subjectId}|${l.dayOfWeek}|${l.startPeriod}`));
    for (const p of g.result.placed) { const m = need.meta.get(p.id)!; const r = need.reqs.find((x) => x.id === p.id)!; await tx.timetableSession.create({ data: { timetableId: t!.id, classGroupId: m.classGroupId, subjectId: m.subjectId, facultyId: r.facultyId, roomId: p.roomId, dayOfWeek: p.day, startPeriod: p.start, periods: r.periods, kind: m.kind, locked: p.locked || lockedIds.has(`${m.classGroupId}|${m.subjectId}|${p.day}|${p.start}`) } }); }
    await audit(req, { action: existing ? "teaching.timetable_regenerated" : "teaching.timetable_generated", entityType: "Timetable", entityId: t!.id, after: report.stats }, tx);
    return t!;
  }, { timeout: 60000 });
  res.status(201).json({ ...tview(out), sessions: await enriched(out) });
}));

async function loadDraft(tid: string, expectedRev: number) {
  const t = await prisma.timetable.findUnique({ where: { id: tid } });
  if (!t) throw notFound("Timetable not found");
  if (t.status !== "DRAFT") throw conflict("Published and archived timetables are never edited; create a revision instead", { status: t.status }, "NOT_A_DRAFT");
  if (rev(t) !== expectedRev) throw conflict("The draft was changed by someone else; reload it before editing", { currentRev: rev(t) }, "STALE_DRAFT");
  return t;
}
/** Apply a candidate change in memory, validate the whole draft, and refuse if it introduces a hard conflict for the touched session. */
async function checkCandidate(semesterId: string, sessions: DbSession[], touchedId: string) {
  const v = await validateTimetable(semesterId, sessions);
  // dated clashes (examinations, teacher absences) are resolved through per-date exceptions and block publication, not editing
  return v.errors.filter((e) => !e.date && e.sessionIds?.includes(touchedId));
}
const bump = (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0], t: { id: string; params: unknown }, expected: number) => tx.timetable.updateMany({ where: { id: t.id, status: "DRAFT", params: { path: ["rev"], equals: expected } }, data: { params: { rev: expected + 1 } as never } });

R.patch("/timetables/:id/sessions/:sid", requirePermission("teaching.timetable_edit"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ rev: z.number().int(), dayOfWeek: z.number().int().min(1).max(7).optional(), startPeriod: z.number().int().min(1).max(30).optional(), periods: z.number().int().min(1).max(6).optional(), roomId: id.nullable().optional(), facultyId: id.optional(), locked: z.boolean().optional() }), req.body);
  const t = await loadDraft(req.params.id!, b.rev);
  const cur = await prisma.timetableSession.findFirst({ where: { id: req.params.sid!, timetableId: t.id } });
  if (!cur) throw notFound("Session not found");
  const { rev: _r, ...change } = b;
  const next = { ...dbSess([cur])[0]!, ...Object.fromEntries(Object.entries(change).filter(([, v]) => v !== undefined)) } as DbSession;
  const others = dbSess(await prisma.timetableSession.findMany({ where: { timetableId: t.id, id: { not: cur.id } } }));
  const errors = await checkCandidate(t.semesterId, [...others, next], cur.id);
  if (errors.length) throw unprocessable("This change would break a scheduling rule", errors, "TIMETABLE_INVALID");
  const row = await prisma.$transaction(async (tx) => {
    const ok = await bump(tx, t, b.rev); if (!ok.count) throw conflict("The draft was changed by someone else; reload it", undefined, "STALE_DRAFT");
    const r = await tx.timetableSession.update({ where: { id: cur.id }, data: change });
    await audit(req, { action: "teaching.timetable_session_edit", entityType: "Timetable", entityId: t.id, before: cur, after: r }, tx);
    return r;
  });
  res.json({ session: row, rev: b.rev + 1 });
}));
R.post("/timetables/:id/sessions", requirePermission("teaching.timetable_edit"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ rev: z.number().int(), classGroupId: id, subjectId: id, kind: z.enum(["THEORY", "PRACTICAL"]), facultyId: id, dayOfWeek: z.number().int().min(1).max(7), startPeriod: z.number().int().min(1).max(30), periods: z.number().int().min(1).max(6), roomId: id.nullable().optional() }), req.body);
  const t = await loadDraft(req.params.id!, b.rev);
  const req0 = await prisma.teachingRequirement.findFirst({ where: { semesterId: t.semesterId, classGroupId: b.classGroupId, subjectId: b.subjectId, active: true } });
  if (!req0) throw unprocessable("There is no teaching requirement for this class and subject", undefined, "NO_REQUIREMENT");
  const allowed = b.kind === "THEORY" ? req0.theorySessions : req0.practicalSessions;
  const existing = dbSess(await prisma.timetableSession.findMany({ where: { timetableId: t.id } }));
  if (existing.filter((s) => s.classGroupId === b.classGroupId && s.subjectId === b.subjectId && s.kind === b.kind).length >= allowed) throw unprocessable(`All ${allowed} configured ${b.kind.toLowerCase()} session(s) for this class and subject are already scheduled`, undefined, "NO_SESSION_LEFT");
  const cand: DbSession = { id: "new", classGroupId: b.classGroupId, subjectId: b.subjectId, facultyId: b.facultyId, roomId: b.roomId ?? null, dayOfWeek: b.dayOfWeek, startPeriod: b.startPeriod, periods: b.periods, kind: b.kind, locked: false };
  const errors = await checkCandidate(t.semesterId, [...existing, cand], "new");
  if (errors.length) throw unprocessable("This session would break a scheduling rule", errors, "TIMETABLE_INVALID");
  const row = await prisma.$transaction(async (tx) => {
    const ok = await bump(tx, t, b.rev); if (!ok.count) throw conflict("The draft was changed by someone else; reload it", undefined, "STALE_DRAFT");
    const { rev: _r, ...data } = b; const r = await tx.timetableSession.create({ data: { ...data, roomId: data.roomId ?? null, timetableId: t.id } });
    await audit(req, { action: "teaching.timetable_session_add", entityType: "Timetable", entityId: t.id, after: r }, tx); return r;
  });
  res.status(201).json({ session: row, rev: b.rev + 1 });
}));
R.delete("/timetables/:id/sessions/:sid", requirePermission("teaching.timetable_edit"), asyncHandler(async (req, res) => {
  const { rev: expected } = parse(z.object({ rev: z.coerce.number().int() }), req.query);
  const t = await loadDraft(req.params.id!, expected);
  const cur = await prisma.timetableSession.findFirst({ where: { id: req.params.sid!, timetableId: t.id } });
  if (!cur) throw notFound("Session not found");
  await prisma.$transaction(async (tx) => { const ok = await bump(tx, t, expected); if (!ok.count) throw conflict("The draft was changed by someone else; reload it", undefined, "STALE_DRAFT"); await tx.timetableSession.delete({ where: { id: cur.id } }); await audit(req, { action: "teaching.timetable_session_remove", entityType: "Timetable", entityId: t.id, before: cur }, tx); });
  res.json({ ok: true, rev: expected + 1 });
}));
R.post("/timetables/:id/discard", requirePermission("teaching.timetable_generate"), asyncHandler(async (req, res) => {
  const r = await prisma.timetable.updateMany({ where: { id: req.params.id!, status: "DRAFT" }, data: { status: "DISCARDED" } });
  if (!r.count) throw conflict("Only a draft can be discarded", undefined, "NOT_A_DRAFT");
  await audit(req, { action: "teaching.timetable_discarded", entityType: "Timetable", entityId: req.params.id! });
  res.json({ ok: true });
}));

/** Controlled revision: a published timetable is never edited; this clones it into a new DRAFT that supersedes it when published. */
R.post("/timetables/:id/revise", requirePermission("teaching.timetable_generate"), asyncHandler(async (req, res) => {
  const { note } = parse(z.object({ note: z.string().trim().min(5).max(500) }), req.body);
  const out = await prisma.$transaction(async (tx) => {
    const src = await tx.timetable.findUnique({ where: { id: req.params.id! } });
    if (!src) throw notFound("Timetable not found");
    if (src.status !== "PUBLISHED") throw conflict("Only the current published timetable can be revised", undefined, "NOT_PUBLISHED");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"timetable:" + src.semesterId}))`;
    if (await tx.timetable.findFirst({ where: { semesterId: src.semesterId, status: "DRAFT" } })) throw conflict("A draft already exists for this semester", undefined, "DRAFT_EXISTS");
    const last = await tx.timetable.aggregate({ where: { semesterId: src.semesterId }, _max: { version: true } });
    const t = await tx.timetable.create({ data: { semesterId: src.semesterId, version: (last._max.version ?? 0) + 1, name: `Revision of v${src.version}`, status: "DRAFT", params: { rev: 1 } as never, createdById: req.auth!.userId, supersedesId: src.id, revisionNote: note } });
    const rows = await tx.timetableSession.findMany({ where: { timetableId: src.id } });
    for (const r of rows) await tx.timetableSession.create({ data: { timetableId: t.id, classGroupId: r.classGroupId, subjectId: r.subjectId, facultyId: r.facultyId, roomId: r.roomId, dayOfWeek: r.dayOfWeek, startPeriod: r.startPeriod, periods: r.periods, kind: r.kind, locked: r.locked } });
    const carried = await getExceptions(src.id); if (carried.length) await setExceptions(t.id, carried, req.auth!.userId);
    await audit(req, { action: "teaching.timetable_revision_started", entityType: "Timetable", entityId: t.id, after: { supersedes: src.id }, reason: note }, tx);
    return t;
  });
  res.status(201).json({ ...tview(out), sessions: await enriched(out) });
}));

/** Publication: refuses invalid or partial timetables (no partial-publication policy exists), checks the draft revision, and archives the previous version. */
R.post("/timetables/:id/publish", requirePermission("teaching.timetable_publish"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ rev: z.number().int(), note: z.string().trim().max(500).optional() }), req.body);
  const out = await prisma.$transaction(async (tx) => {
    const t0 = await tx.timetable.findUnique({ where: { id: req.params.id! } });
    if (!t0) throw notFound("Timetable not found");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"timetable:" + t0.semesterId}))`;
    const t = await tx.timetable.findUnique({ where: { id: t0.id } });
    if (!t || t.status !== "DRAFT") throw conflict(t?.status === "PUBLISHED" ? "This timetable is already published" : "Only a draft can be published", { status: t?.status }, "NOT_A_DRAFT");
    if (rev(t) !== b.rev) throw conflict("The draft was changed after you reviewed it; validate it again", { currentRev: rev(t) }, "STALE_DRAFT");
    const rows = dbSess(await tx.timetableSession.findMany({ where: { timetableId: t.id } }));
    const v = await validateTimetable(t.semesterId, rows, t.id, { strictFaculty: true });
    if (v.errors.length) throw unprocessable("The timetable has hard conflicts and cannot be published", v.errors, "TIMETABLE_INVALID");
    const missing = v.coverage.missing.reduce((n, m) => n + m.missingSessions, 0);
    if (missing) throw unprocessable(`${missing} required session(s) are not scheduled. Partial timetables cannot be published (no partial-publication policy is configured).`, v.coverage.missing, "UNSCHEDULED_REMAIN");
    const prev = await tx.timetable.findFirst({ where: { semesterId: t.semesterId, status: "PUBLISHED" } });
    if (prev && !(t.revisionNote || b.note)) throw unprocessable("A revision note is required when replacing a published timetable", undefined, "REVISION_NOTE_REQUIRED");
    if (prev) await tx.timetable.update({ where: { id: prev.id }, data: { status: "SUPERSEDED" } });
    const done = await tx.timetable.update({ where: { id: t.id }, data: { status: "PUBLISHED", publishedAt: new Date(), publishedById: req.auth!.userId, supersedesId: prev?.id ?? t.supersedesId, revisionNote: t.revisionNote ?? b.note ?? null, params: { rev: b.rev + 1 } as never } });
    await audit(req, { action: "teaching.timetable_published", entityType: "Timetable", entityId: t.id, after: { version: t.version, supersedes: prev?.id ?? null, sessions: rows.length }, reason: b.note }, tx);
    return done;
  });
  res.json(tview(out));
}));


// ───────────────────────── Dated exceptions and examination-overlap policy ─────────────────────────
const exceptionItem = z.object({ sessionId: id, date: z.string().date(), action: z.enum(["CANCEL", "SUBSTITUTE"]), substituteFacultyId: id.nullable().optional(), reason: z.string().trim().min(5).max(300) });
R.get("/timetables/:id/exceptions", requireAnyPermission("teaching.view"), asyncHandler(async (req, res) => {
  const t = await prisma.timetable.findUnique({ where: { id: req.params.id! } }); if (!t) throw notFound("Timetable not found");
  const list = await getExceptions(t.id);
  const facs = new Map((await prisma.faculty.findMany({ where: { id: { in: list.map((e) => e.substituteFacultyId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } })).map((f) => [f.id, f.fullName]));
  res.json({ items: list.map((e) => ({ ...e, substituteName: e.substituteFacultyId ? facs.get(e.substituteFacultyId) ?? null : null })) });
}));
/** A cancellation or substitution applies to ONE date; the weekly pattern is untouched. On a published timetable this needs publication authority. */
R.post("/timetables/:id/exceptions", requireAnyPermission("teaching.timetable_edit", "teaching.timetable_publish"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ items: z.array(exceptionItem).min(1).max(300) }), req.body);
  const t = await prisma.timetable.findUnique({ where: { id: req.params.id! } }); if (!t) throw notFound("Timetable not found");
  if (!["DRAFT", "PUBLISHED"].includes(t.status)) throw conflict("Exceptions can only be recorded on a draft or the current published timetable", { status: t.status }, "NOT_ACTIVE");
  const need = t.status === "PUBLISHED" ? "teaching.timetable_publish" : "teaching.timetable_edit";
  if (!req.auth!.permissions.has(need)) throw forbidden(`Recording an exception on a ${t.status.toLowerCase()} timetable requires ${need}`);
  const sem = await prisma.semester.findUnique({ where: { id: t.semesterId } });
  const sessions = await prisma.timetableSession.findMany({ where: { timetableId: t.id } }); const byId = new Map(sessions.map((s) => [s.id, s]));
  const cur = await getExceptions(t.id); const map = new Map(cur.map((e) => [excKey(e), e]));
  const holidays = new Set((await prisma.holiday.findMany({ select: { date: true } })).map((h) => isoDate(h.date)));
  for (const it of b.items) {
    const s = byId.get(it.sessionId); if (!s) throw unprocessable("A session in the request does not belong to this timetable", { sessionId: it.sessionId }, "UNKNOWN_SESSION");
    const wd = (await getExtraDays()).find((e) => e.date === it.date)?.follows ?? weekdayOf(it.date);
    if (wd !== s.dayOfWeek) throw unprocessable(`${it.date} is a ${DAY_NAMES[weekdayOf(it.date)]}, but this session is held on ${DAY_NAMES[s.dayOfWeek]}`, { date: it.date }, "DATE_MISMATCH");
    if (sem?.startDate && sem?.endDate && (new Date(it.date) < sem.startDate || new Date(it.date) > sem.endDate)) throw unprocessable(`${it.date} is outside the semester`, { date: it.date }, "OUTSIDE_TERM");
    if (holidays.has(it.date)) throw unprocessable(`${it.date} is a holiday; the session is not held anyway`, { date: it.date }, "HOLIDAY");
    if (it.action === "SUBSTITUTE" && !it.substituteFacultyId) throw unprocessable("Name the substitute teacher", undefined, "SUBSTITUTE_REQUIRED");
    const e: TtException = { date: it.date, classGroupId: s.classGroupId, subjectId: s.subjectId, kind: s.kind, dayOfWeek: s.dayOfWeek, startPeriod: s.startPeriod, action: it.action, substituteFacultyId: it.action === "SUBSTITUTE" ? it.substituteFacultyId ?? null : null, reason: it.reason, byId: req.auth!.userId, at: new Date().toISOString() };
    map.set(excKey(e), e);
  }
  await setExceptions(t.id, [...map.values()], req.auth!.userId);
  await audit(req, { action: "teaching.timetable_exceptions_recorded", entityType: "Timetable", entityId: t.id, after: { count: b.items.length, actions: [...new Set(b.items.map((i) => i.action))] }, reason: b.items[0]!.reason });
  const v = await validateTimetable(t.semesterId, dbSess(sessions), t.id);
  res.status(201).json({ count: map.size, valid: v.errors.length === 0, errors: v.errors.filter((e) => e.date) });
}));
R.delete("/timetables/:id/exceptions", requireAnyPermission("teaching.timetable_edit", "teaching.timetable_publish"), asyncHandler(async (req, res) => {
  const q = parse(z.object({ sessionId: id, date: z.string().date() }), req.query);
  const t = await prisma.timetable.findUnique({ where: { id: req.params.id! } }); if (!t) throw notFound("Timetable not found");
  const s = await prisma.timetableSession.findFirst({ where: { id: q.sessionId, timetableId: t.id } }); if (!s) throw notFound("Session not found");
  const k = excKey({ date: q.date, classGroupId: s.classGroupId, subjectId: s.subjectId, kind: s.kind, dayOfWeek: s.dayOfWeek, startPeriod: s.startPeriod });
  const cur = await getExceptions(t.id); const next = cur.filter((e) => excKey(e) !== k);
  if (next.length === cur.length) throw notFound("No exception is recorded for that session and date");
  await setExceptions(t.id, next, req.auth!.userId);
  await audit(req, { action: "teaching.timetable_exception_removed", entityType: "Timetable", entityId: t.id, after: { date: q.date } });
  res.json({ count: next.length });
}));

/** Optional authority permitting teaching sessions to overlap PUBLISHED examinations. Without it, such overlaps block publication. */
R.get("/exam-overlap-policy", requireAnyPermission("teaching.view", "teaching.calendar"), asyncHandler(async (_req, res) => { const a = await getOverlapAuthority(); res.json({ configured: a !== null, authority: a }); }));
R.put("/exam-overlap-policy", requirePermission("teaching.calendar"), asyncHandler(async (req, res) => {
  const b = parse(z.object({ authority: z.string().trim().min(5).max(300).nullable(), reason: z.string().trim().min(5).max(300) }), req.body);
  const before = await getOverlapAuthority();
  await prisma.systemSetting.upsert({ where: { key: OVERLAP_AUTHORITY_KEY }, update: { value: (b.authority ?? "") as never, updatedById: req.auth!.userId }, create: { key: OVERLAP_AUTHORITY_KEY, value: (b.authority ?? "") as never, description: "Authority permitting teaching during published examinations", updatedById: req.auth!.userId } });
  await audit(req, { action: "teaching.exam_overlap_policy", entityType: "SystemSetting", entityId: OVERLAP_AUTHORITY_KEY, before: { authority: before }, after: { authority: b.authority }, reason: b.reason });
  res.json({ configured: b.authority !== null, authority: b.authority });
}));

// ───────────────────────── Views and exports ─────────────────────────
R.get("/published", requireAnyPermission("teaching.view"), asyncHandler(async (req, res) => {
  const { semesterId } = parse(z.object({ semesterId: id }), req.query);
  const t = await prisma.timetable.findFirst({ where: { semesterId, status: "PUBLISHED" } });
  if (!t) return void res.json({ timetable: null });
  res.json({ timetable: { ...tview(t), workingDays: await getWorkingDays(), dayNames: DAY_NAMES, periods: await prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } }), sessions: await enriched(t) } });
}));

/** Daily schedule for a calendar date from the PUBLISHED timetable (holidays and extra working days resolved). */
R.get("/daily", requireAnyPermission("teaching.view"), asyncHandler(async (req, res) => {
  const q = parse(z.object({ semesterId: id, date: z.string().date() }), req.query);
  const t = await prisma.timetable.findFirst({ where: { semesterId: q.semesterId, status: "PUBLISHED" } });
  const holiday = await prisma.holiday.findUnique({ where: { date: new Date(q.date) } });
  const extra = (await getExtraDays()).find((e) => e.date === q.date);
  const wd = extra?.follows ?? weekdayOf(q.date); const working = (await getWorkingDays())?.includes(wd) || !!extra;
  const excs = t ? (await getExceptions(t.id)).filter((e) => e.date === q.date) : [];
  const facName = new Map((await prisma.faculty.findMany({ where: { id: { in: excs.map((e) => e.substituteFacultyId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } })).map((f) => [f.id, f.fullName]));
  const sessions = (t && working && !holiday ? (await enriched(t)).filter((s) => s.dayOfWeek === wd) : []).map((s) => {
    const e = excs.find((x) => excKey(x) === excKey({ date: q.date, classGroupId: s.classGroupId, subjectId: s.subjectId, kind: s.kind, dayOfWeek: s.dayOfWeek, startPeriod: s.startPeriod }));
    return e ? { ...s, exception: { action: e.action, reason: e.reason, substitute: e.substituteFacultyId ? facName.get(e.substituteFacultyId) ?? null : null } } : s;
  });
  res.json({ date: q.date, weekday: DAY_NAMES[weekdayOf(q.date)], holiday: holiday?.name ?? null, extraWorkingDay: extra?.name ?? null, working: !!working && !holiday, timetable: t ? { id: t.id, version: t.version } : null, sessions });
}));

const dt = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Not a valid date-time");
const exportQuery = z.object({ by: z.enum(["class", "faculty", "room", "master"]).default("master"), ref: id.optional(), format: z.enum(["pdf", "xlsx", "csv", "html"]).default("pdf") });
R.get("/timetables/:id/export", requirePermission("teaching.view"), asyncHandler(async (req, res) => {
  const q = parse(exportQuery, req.query);
  const t = await prisma.timetable.findUnique({ where: { id: req.params.id! } });
  if (!t) throw notFound("Timetable not found");
  if (q.by !== "master" && !q.ref) throw unprocessable("Choose which class, faculty member or room to export", undefined, "REF_REQUIRED");
  const [all, periods, wd, sem] = await Promise.all([enriched(t), prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } }), getWorkingDays(), prisma.semester.findUnique({ where: { id: t.semesterId }, select: { label: true } })]);
  const rows = all.filter((s) => q.by === "master" || (q.by === "class" ? s.classGroupId === q.ref : q.by === "faculty" ? s.facultyId === q.ref : s.roomId === q.ref));
  const subject = q.by === "master" ? "Master timetable" : q.by === "class" ? `Class ${all.find((s) => s.classGroupId === q.ref)?.classCode ?? ""}` : q.by === "faculty" ? `Faculty ${all.find((s) => s.facultyId === q.ref)?.facultyName ?? ""}` : `Room ${all.find((s) => s.roomId === q.ref)?.roomCode ?? ""}`;
  const days = wd ?? [1, 2, 3, 4, 5, 6];
  const cellText = (d: number, pno: number) => rows.filter((s) => s.dayOfWeek === d && pno >= s.startPeriod && pno < s.startPeriod + s.periods).map((s) => { const cont = pno > s.startPeriod ? " (cont.)" : ""; const who = q.by === "faculty" ? s.classCode : q.by === "class" ? s.facultyName : `${s.classCode} · ${s.facultyName}`; return `${s.subjectCode} ${s.kind === "PRACTICAL" ? "[Practical]" : ""}${cont} — ${who}${s.roomCode && q.by !== "room" ? ` @ ${s.roomCode}` : ""}${q.by === "room" ? ` (${s.classCode})` : ""}`; }).join("; ");
  const doc = { title: `${subject} — ${sem?.label ?? ""}`, subtitle: `Version ${t.version} (${t.status.toLowerCase()})${t.publishedAt ? `, published ${isoDate(t.publishedAt)}` : ", not published"}`, notice: t.status === "PUBLISHED" ? undefined : "DRAFT — not a published timetable", columns: [{ key: "period", label: "Period", width: 90 }, ...days.map((d) => ({ key: `d${d}`, label: DAY_NAMES[d]! }))], rows: periods.map((p) => ({ period: `${p.label} ${p.startTime}–${p.endTime}`, ...Object.fromEntries(days.map((d) => [`d${d}`, p.isBreak ? "Break" : cellText(d, p.number)])) })) };
  const fmt = q.format as Format;
  if (!FORMATS.includes(fmt)) throw unprocessable("Unsupported format");
  const buf = await render(doc, fmt);
  res.setHeader("Content-Type", MIME[fmt]);
  res.setHeader("Content-Disposition", `attachment; filename="timetable-${q.by}-v${t.version}.${fmt}"`);
  await audit(req, { action: "teaching.timetable_exported", entityType: "Timetable", entityId: t.id, after: { by: q.by, format: fmt } });
  res.send(buf);
}));

// ───────────────────────── Restricted examination-conflict lookup ─────────────────────────
/** For examination operations: do published teaching sessions overlap a proposed examination window? Class, subject code and time only — no teachers, rooms or other timetable data. */
R.get("/conflict-lookup", requireAnyPermission("teaching.conflict_lookup", "teaching.view"), asyncHandler(async (req, res) => {
  const q = parse(z.object({ from: dt, to: dt, classGroupId: id.optional() }), req.query);
  const from = new Date(q.from), to = new Date(q.to);
  if (!(to > from)) throw unprocessable("The end must be after the start", undefined, "RANGE_INVALID");
  if (to.getTime() - from.getTime() > 14 * 86400000) throw unprocessable("Look up at most 14 days at a time", undefined, "RANGE_TOO_LONG");
  const pubs = await prisma.timetable.findMany({ where: { status: "PUBLISHED" }, select: { id: true } });
  const sessions = await prisma.timetableSession.findMany({ where: { timetableId: { in: pubs.map((p) => p.id) }, ...(q.classGroupId ? { classGroupId: q.classGroupId } : {}) } });
  const periods = new Map((await prisma.teachingPeriod.findMany()).map((p) => [p.number, p]));
  const holidays = new Set((await prisma.holiday.findMany()).map((h) => isoDate(h.date)));
  const extras = new Map((await getExtraDays()).map((e) => [e.date, e.follows]));
  const [cls, subs] = await Promise.all([prisma.classGroup.findMany({ select: { id: true, code: true } }), prisma.subject.findMany({ select: { id: true, code: true } })]);
  const cc = new Map(cls.map((c) => [c.id, c.code])), sc = new Map(subs.map((s) => [s.id, s.code]));
  const out: { date: string; classCode: string; subjectCode: string; start: string; end: string }[] = [];
  const localISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  for (let d = new Date(from.getFullYear(), from.getMonth(), from.getDate()); d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const iso = localISO(d); if (holidays.has(iso)) continue;
    const wd = extras.get(iso) ?? weekdayOf(iso);
    for (const s of sessions.filter((x) => x.dayOfWeek === wd)) {
      const a = periods.get(s.startPeriod), b = periods.get(s.startPeriod + s.periods - 1); if (!a || !b) continue;
      const st = new Date(`${iso}T${a.startTime}:00`), en = new Date(`${iso}T${b.endTime}:00`);
      if (st < to && en > from) out.push({ date: iso, classCode: cc.get(s.classGroupId) ?? "?", subjectCode: sc.get(s.subjectId) ?? "?", start: a.startTime, end: b.endTime });
    }
  }
  res.json({ from: q.from, to: q.to, conflicts: out.slice(0, 500), count: out.length });
}));
