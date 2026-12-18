import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, parse } from "../http.js";
import { cadetScopeWhere } from "../policies/cadetScope.js";

export const dashboardRouter = Router();

const filterSchema = z.object({
  academicYearId: z.string().optional(),
  courseId: z.string().optional(),
  streamId: z.string().optional(),
  semesterId: z.string().optional(),
});

function formatTimeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} mins ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
}

// ───────────────────────── Full Dashboard Overview ─────────────────────────
// Every figure below is read from the database. When nothing exists yet the value is 0 / empty — never invented.
dashboardRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const filters = parse(filterSchema, req.query);
    const can = (p: string) => req.auth?.permissions?.has(p) ?? false;
    const userRoles = req.auth?.roles ?? [];

    const [totalCadets, activeCadets, streams, totalSubjects, examsThisTerm, examsCompleted, examsUpcoming] = await Promise.all([
      prisma.cadet.count(),
      prisma.cadet.count({ where: { status: "ACTIVE" } }),
      prisma.academicStream.findMany({ where: { active: true }, select: { code: true }, orderBy: { code: "asc" }, take: 6 }),
      prisma.subject.count({ where: { active: true } }),
      prisma.assessment.count({ where: { status: { not: "CANCELLED" } } }),
      prisma.assessment.count({ where: { status: { in: ["CLOSED", "LOCKED"] } } }),
      prisma.assessment.count({ where: { status: { in: ["PLANNED", "OPEN"] } } }),
    ]);

    const [totalRuns, completedRuns, inProgressRuns, pendingRuns] = await Promise.all([
      prisma.resultCompilationRun.count(),
      prisma.resultCompilationRun.count({ where: { state: { in: ["APPROVED", "PUBLISHED"] } } }),
      prisma.resultCompilationRun.count({ where: { state: { in: ["PRELIMINARY", "UNDER_REVIEW", "MODERATED"] } } }),
      prisma.resultCompilationRun.count({ where: { state: { in: ["DRAFT_MARKS", "SUBMITTED", "VALIDATED"] } } }),
    ]);
    const compilationStatus = {
      percentage: totalRuns > 0 ? Math.round((completedRuns / totalRuns) * 100) : 0,
      completed: completedRuns,
      inProgress: inProgressRuns,
      pending: pendingRuns,
      canCompile: can("results.write") || userRoles.includes("RESULT_ADMIN"),
      activeBatchId: null as string | null,
    };

    const dbAssessments = await prisma.assessment.findMany({
      where: { status: { in: ["PLANNED", "OPEN"] } },
      include: {
        subject: { select: { name: true } },
        classGroup: { select: { code: true, course: { select: { code: true } } } },
        examType: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    });
    const upcomingExams = dbAssessments.map((a) => ({
      id: a.id,
      date: a.entryOpensAt ? a.entryOpensAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "Date not set",
      subject: a.subject.name,
      course: a.classGroup?.course?.code ?? "—",
      class: a.classGroup?.code ?? "—",
      type: a.examType?.name ?? "—",
    }));

    const audits = await prisma.auditEvent.findMany({ orderBy: { at: "desc" }, take: 5 });
    const recentActivities = audits.map((a) => {
      let title = a.action.replace(/\./g, " ").replace(/_/g, " ");
      title = title.charAt(0).toUpperCase() + title.slice(1);
      return {
        id: a.id,
        title,
        resource: `${a.entityType}${a.entityId ? ` #${a.entityId.slice(0, 8)}` : ""}`,
        timeAgo: formatTimeAgo(a.at),
        status: a.action.includes("policy") || a.action.includes("approval") ? "gold" : "maroon",
        timestamp: a.at.toISOString(),
      };
    });

    const primary = userRoles[0];
    const userContext = {
      id: req.auth?.userId ?? "",
      displayName: req.auth?.displayName ?? "",
      roles: userRoles,
      primaryRole: primary === "SUPER_ADMIN" ? "Super Admin" : primary === "INSTRUCTOR_ADMIN" ? "Instructor Admin" : primary === "RESULT_ADMIN" ? "Result Admin" : primary === "EXAM_ADMIN" ? "Exam Admin" : primary === "PRINCIPAL" ? "Principal" : primary === "INSTRUCTOR" ? "Instructor" : primary === "TECH_ADMIN" ? "Technical Admin" : primary === "DCCI" ? "DCCI" : "Authorized Officer",
      academy: "National Defence Academy, Khadakwasla",
    };

    res.json({
      user: userContext,
      kpis: {
        totalCadets: { value: totalCadets.toLocaleString("en-IN"), raw: totalCadets, active: activeCadets, trend: `${activeCadets.toLocaleString("en-IN")} active` },
        activeCourses: { value: streams.length, streams: streams.length ? streams.map((s) => s.code).join(", ") : "None configured" },
        subjects: { value: totalSubjects, label: "Active Configured Subjects", context: "Active Configured Subjects" },
        examsThisTerm: { value: examsThisTerm, completed: examsCompleted, upcoming: examsUpcoming, label: `${examsCompleted} Completed | ${examsUpcoming} Upcoming` },
      },
      // Performance statistics only exist once results are compiled; nothing is shown until then.
      performance: null,
      compilationStatus,
      upcomingExams,
      recentActivities,
      filtersApplied: filters,
    });
  }),
);

// ───────────────────────── Notifications ─────────────────────────
// No notification store exists yet, so nothing is invented.
dashboardRouter.get(
  "/notifications",
  asyncHandler(async (_req, res) => {
    res.json({ notifications: [], unreadCount: 0 });
  }),
);



// ───────────────────────── Global Search ─────────────────────────
dashboardRouter.get(
  "/search",
  asyncHandler(async (req, res) => {
    const query = String(req.query.q || "").trim().toLowerCase();
    if (!query || query.length < 2) {
      return res.json({ results: [] });
    }

    const results: { category: string; title: string; subtitle: string; link: string }[] = [];
    const can = (p: string) => req.auth!.permissions.has(p);
    const cadetScope = can("cadet.read") ? ((await cadetScopeWhere(req.auth!)) ?? {}) : null;

    try {
      // 1. Search Cadets
      const cadets = cadetScope === null ? [] : await prisma.cadet.findMany({
        where: {
          AND: [cadetScope],
          OR: [
            { academyNumber: { contains: query, mode: "insensitive" } },
            { fullName: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 3,
        select: { id: true, academyNumber: true, fullName: true },
      });
      for (const c of cadets) {
        results.push({
          category: "Cadet Registry",
          title: `${c.academyNumber} — ${c.fullName}`,
          subtitle: "Cadet Record",
          link: `/cadets/${c.id}`,
        });
      }

      // 2. Search Subjects
      const subjects = !can("subject.read") ? [] : await prisma.subject.findMany({
        where: {
          OR: [
            { code: { contains: query, mode: "insensitive" } },
            { name: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 3,
        select: { id: true, code: true, name: true },
      });
      for (const s of subjects) {
        results.push({
          category: "Subjects",
          title: `${s.code} — ${s.name}`,
          subtitle: "Academic Subject",
          link: `/academics/subjects/${s.id}`,
        });
      }

      // 3. Search Streams / Courses
      const streams = !can("academic.read") ? [] : await prisma.academicStream.findMany({
        where: {
          OR: [
            { code: { contains: query, mode: "insensitive" } },
            { name: { contains: query, mode: "insensitive" } },
          ],
        },
        take: 2,
        select: { id: true, code: true, name: true },
      });
      for (const st of streams) {
        results.push({
          category: "Academic Streams",
          title: `${st.code} — ${st.name}`,
          subtitle: "Degree Program",
          link: `/academics/streams/${st.id}`,
        });
      }
    } catch (e) {
      throw e;
    }

    res.json({ results });
  }),
);

// ───────────────────────── Legacy /summary route for existing tests ─────────────────────────
dashboardRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth?.permissions?.has(p) ?? false;
    const out: Record<string, unknown> = {
      user: { displayName: req.auth?.displayName, roles: req.auth?.roles },
    };
    const tasks: Promise<void>[] = [];
    const add = (k: string, f: () => Promise<unknown>) => tasks.push(f().then((v) => { out[k] = v; }).catch(() => {}));
    const grp = async (rows: Promise<{ _count: { _all: number } & Record<string, unknown> }[]>, field: string) =>
      Object.fromEntries(((await rows) as any[]).map((r) => [String(r[field]), r._count._all]));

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

    await Promise.all(tasks);
    res.json(out);
  }),
);
