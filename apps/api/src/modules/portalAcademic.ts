import { Router } from "express";
import { prisma } from "../db.js";
import { asyncHandler, forbidden, notFound } from "../http.js";
import { candidatePairs } from "./teachingPlan.js";
import { DAY_NAMES, getWorkingDays } from "../services/teaching/data.js";
import { getExceptions, getExtraDays, isoDate, weekdayOf } from "../services/teaching/timetableService.js";

/**
 * Cadet academic views. Everything is derived from the AUTHENTICATED cadet's own current class allocation;
 * no id is accepted from the client, drafts are never read, and only PUBLISHED timetables/schedules are returned.
 */
export const portalAcademicRouter = Router();
portalAcademicRouter.use((req, _res, next) => (req.auth?.roles.includes("CADET") ? next() : next(forbidden("These views are for cadet accounts only"))));

async function context(userId: string) {
  const cadet = await prisma.cadet.findUnique({ where: { userId }, select: { id: true, academyNumber: true, fullName: true, status: true } });
  if (!cadet) throw notFound("No cadet record is linked to this account");
  const alloc = await prisma.cadetClassAllocation.findFirst({ where: { cadetId: cadet.id, toDate: null }, include: { classGroup: { select: { id: true, code: true, name: true, semesterId: true, semester: { select: { id: true, label: true, startDate: true, endDate: true } } } } }, orderBy: { fromDate: "desc" } });
  return { cadet, classGroup: alloc?.classGroup ?? null };
}

async function publishedFor(semesterId: string | null | undefined) {
  if (!semesterId) return null;
  return prisma.timetable.findFirst({ where: { semesterId, status: "PUBLISHED" } });
}

portalAcademicRouter.get("/subjects", asyncHandler(async (req, res) => {
  const { cadet, classGroup } = await context(req.auth!.userId);
  if (!classGroup?.semesterId) return void res.json({ class: classGroup && { code: classGroup.code, name: classGroup.name }, semester: null, subjects: [], available: false, reason: classGroup ? "Your class has no semester assigned yet" : "You have not been allotted to a class yet" });
  const sem = classGroup.semester!;
  const enrolled = await prisma.cadetSubjectEnrollment.findMany({ where: { cadetId: cadet.id, semesterId: sem.id }, select: { subjectId: true } });
  const cand = await candidatePairs(sem.id, [classGroup.id]);
  const onlyIds = enrolled.length ? new Set(enrolled.map((e) => e.subjectId)) : null;
  const list = cand.subjects.filter((s) => !onlyIds || onlyIds.has(s.id));
  const reqs = await prisma.teachingRequirement.findMany({ where: { semesterId: sem.id, classGroupId: classGroup.id, active: true } });
  const asg = await prisma.facultySubjectAssignment.findMany({ where: { endedAt: null, classGroupId: classGroup.id }, include: { faculty: { select: { fullName: true, rank: true } } } });
  res.json({
    available: cand.pairs.length > 0, reason: cand.pairs.length ? null : "No confirmed curriculum exists for your class yet",
    class: { code: classGroup.code, name: classGroup.name }, semester: { label: sem.label },
    basis: onlyIds ? "Your subject enrolment" : "Confirmed curriculum for your class",
    subjects: list.map((s) => { const r = reqs.find((x) => x.subjectId === s.id); const inst = asg.filter((a) => a.subjectId === s.id).map((a) => ({ name: a.faculty.fullName, rank: a.faculty.rank, covers: a.covers })); return { id: s.id, code: s.code, name: s.name, credits: s.credits, isElective: s.isElective, instructors: inst, theorySessionsPerWeek: r ? r.theorySessions : null, practicalSessionsPerWeek: r ? r.practicalSessions : null, hasPractical: r ? r.practicalSessions > 0 : null }; }),
  });
}));

portalAcademicRouter.get("/timetable", asyncHandler(async (req, res) => {
  const { classGroup } = await context(req.auth!.userId);
  const t = await publishedFor(classGroup?.semesterId);
  if (!classGroup || !t) return void res.json({ published: false, reason: classGroup ? "No timetable has been published for your class yet" : "You have not been allotted to a class yet", sessions: [] });
  const [rows, periods, wd, holidays, extras] = await Promise.all([
    prisma.timetableSession.findMany({ where: { timetableId: t.id, classGroupId: classGroup.id } }), prisma.teachingPeriod.findMany({ orderBy: { number: "asc" } }), getWorkingDays(),
    prisma.holiday.findMany({ select: { date: true, name: true } }), getExtraDays(),
  ]);
  const [subs, facs, rooms] = await Promise.all([
    prisma.subject.findMany({ where: { id: { in: rows.map((r) => r.subjectId) } }, select: { id: true, code: true, name: true } }),
    prisma.faculty.findMany({ where: { id: { in: rows.map((r) => r.facultyId) } }, select: { id: true, fullName: true } }),
    prisma.room.findMany({ where: { id: { in: rows.map((r) => r.roomId).filter(Boolean) as string[] } }, select: { id: true, code: true, name: true } }),
  ]);
  const pm = new Map(periods.map((p) => [p.number, p])), sm = new Map(subs.map((s) => [s.id, s])), fm = new Map(facs.map((f) => [f.id, f])), rm = new Map(rooms.map((r) => [r.id, r]));
  const sessions = rows.map((r) => ({ dayOfWeek: r.dayOfWeek, day: DAY_NAMES[r.dayOfWeek], startPeriod: r.startPeriod, periods: r.periods, kind: r.kind, startTime: pm.get(r.startPeriod)?.startTime ?? null, endTime: pm.get(r.startPeriod + r.periods - 1)?.endTime ?? null, subjectCode: sm.get(r.subjectId)?.code, subjectName: sm.get(r.subjectId)?.name, faculty: fm.get(r.facultyId)?.fullName ?? null, room: r.roomId ? rm.get(r.roomId)?.code ?? null : null })).sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startPeriod - b.startPeriod);
  const today = isoDate(new Date(Date.now() - new Date().getTimezoneOffset() * 60000));
  const hol = holidays.find((h) => isoDate(h.date) === today); const ex = extras.find((e) => e.date === today);
  const twd = ex?.follows ?? weekdayOf(today);
  const todayWorking = !hol && ((wd ?? []).includes(twd) || !!ex);
  // dated cancellations / substitutions recorded on the published timetable (this class only)
  const excs = (await getExceptions(t.id)).filter((e) => e.classGroupId === classGroup.id && e.date >= today);
  const subNames = new Map((await prisma.faculty.findMany({ where: { id: { in: excs.map((e) => e.substituteFacultyId).filter((x): x is string => !!x) } }, select: { id: true, fullName: true } })).map((f) => [f.id, f.fullName]));
  const subjCode = (id2: string) => sm.get(id2)?.code ?? "";
  const changes = excs.sort((x, y) => x.date.localeCompare(y.date)).slice(0, 30).map((e) => ({ date: e.date, subjectCode: subjCode(e.subjectId), subjectName: sm.get(e.subjectId)?.name ?? "", startTime: pm.get(e.startPeriod)?.startTime ?? null, action: e.action, substitute: e.substituteFacultyId ? subNames.get(e.substituteFacultyId) ?? null : null, reason: e.reason }));
  const todaySessions = (todayWorking ? sessions.filter((s) => s.dayOfWeek === twd) : []).map((s) => { const e = excs.find((x) => x.date === today && x.dayOfWeek === s.dayOfWeek && x.startPeriod === s.startPeriod && sm.get(x.subjectId)?.code === s.subjectCode && x.kind === s.kind); return e ? { ...s, exception: { action: e.action, reason: e.reason, substitute: e.substituteFacultyId ? subNames.get(e.substituteFacultyId) ?? null : null } } : s; });
  res.json({ published: true, version: t.version, publishedAt: t.publishedAt, class: { code: classGroup.code, name: classGroup.name }, workingDays: wd, periods, today: { date: today, weekday: DAY_NAMES[weekdayOf(today)], holiday: hol?.name ?? null, sessions: todaySessions }, changes, sessions });
}));

portalAcademicRouter.get("/examinations", asyncHandler(async (req, res) => {
  const { classGroup } = await context(req.auth!.userId);
  if (!classGroup) return void res.json({ items: [], reason: "You have not been allotted to a class yet" });
  const rows = await prisma.examinationSchedule.findMany({ where: { published: true, OR: [{ classGroupId: classGroup.id }, { classGroupId: null, semesterId: classGroup.semesterId }] }, orderBy: { startsAt: "asc" }, include: { examType: { select: { name: true } }, subject: { select: { code: true, name: true } } } });
  res.json({ items: rows.map((r) => ({ id: r.id, title: r.title, examType: r.examType.name, subject: r.subject, startsAt: r.startsAt, endsAt: r.endsAt, venue: r.venue, upcoming: r.endsAt >= new Date() })) });
}));

/** One call for the cadet dashboard: class, today's classes, next examinations. Results stay behind the access key. */
portalAcademicRouter.get("/academics", asyncHandler(async (req, res) => {
  const { cadet, classGroup } = await context(req.auth!.userId);
  const sess = await prisma.session.findUnique({ where: { id: req.auth!.sessionId }, select: { resultsUnlockedAt: true } });
  const published = await prisma.resultPublicationVersion.count({ where: { cadetId: cadet.id } });
  const exams = classGroup ? await prisma.examinationSchedule.findMany({ where: { published: true, endsAt: { gte: new Date() }, OR: [{ classGroupId: classGroup.id }, { classGroupId: null, semesterId: classGroup.semesterId }] }, orderBy: { startsAt: "asc" }, take: 5, include: { subject: { select: { code: true, name: true } } } }) : [];
  res.json({ cadet: { fullName: cadet.fullName, academyNumber: cadet.academyNumber }, class: classGroup && { code: classGroup.code, name: classGroup.name, semester: classGroup.semester?.label ?? null }, upcomingExaminations: exams.map((e) => ({ id: e.id, title: e.title, subject: e.subject, startsAt: e.startsAt, endsAt: e.endsAt, venue: e.venue })), results: { published: published > 0, unlocked: !!sess?.resultsUnlockedAt } });
}));
