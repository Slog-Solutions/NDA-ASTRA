import { apiRequest, errorMessage } from "../../../lib/api";
import type {
  DashboardOverviewResponse,
  NotificationItem,
  SearchResultItem,
} from "../types/dashboard.types";

export interface DashboardFilterParams {
  academicYearId?: string;
  courseId?: string;
  streamId?: string;
  semesterId?: string;
}

interface Settled<T> { ok: true; v: T }
interface Failed { ok: false; error: string }
const settle = <T,>(p: Promise<T>): Promise<Settled<T> | Failed> =>
  p.then((v) => ({ ok: true as const, v }), (e) => ({ ok: false as const, error: errorMessage(e) }));
const IST = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

/**
 * Composes the dashboard from the real, permission-scoped aggregate endpoints. Each section is fetched
 * independently: a section that fails or is not permitted for the user is reported in `unavailable`
 * and shown as "—" — never as zero and never replaced by sample data.
 */
export async function fetchDashboardOverview(_params?: DashboardFilterParams): Promise<DashboardOverviewResponse> {
  const [ov, perf, comp, up, act] = await Promise.all([
    settle(apiRequest<any>("/api/v1/dashboard/overview")),
    settle(apiRequest<any>("/api/v1/dashboard/performance")),
    settle(apiRequest<any>("/api/v1/dashboard/compilation-status")),
    settle(apiRequest<any>("/api/v1/dashboard/upcoming-examinations")),
    settle(apiRequest<any>("/api/v1/dashboard/recent-activities")),
  ]);
  const unavailable: Record<string, string> = {};
  for (const [k, r] of [["overview", ov], ["performance", perf], ["compilation", comp], ["upcoming", up], ["activity", act]] as const)
    if (!r.ok) unavailable[k] = r.error;
  if (!ov.ok && !perf.ok && !comp.ok && !up.ok && !act.ok) throw new Error(ov.error);

  const o = ov.ok ? ov.v : {};
  const exBy: Record<string, number> = o.examinations?.byStatus ?? {};
  const completed = (exBy.CLOSED ?? 0) + (exBy.LOCKED ?? 0);
  const upcoming = (exBy.PLANNED ?? 0) + (exBy.OPEN ?? 0);

  const kpis: DashboardOverviewResponse["kpis"] = {
    totalCadets: o.cadets
      ? { value: o.cadets.total.toLocaleString("en-IN"), raw: o.cadets.total, active: o.cadets.active, trend: `${o.cadets.active.toLocaleString("en-IN")} active${o.cadets.scoped ? " (your classes)" : ""}` }
      : { value: "—", trend: "Not available" },
    activeCourses: o.academics
      ? { value: o.academics.activeCourses, streams: `${o.academics.activeStreams} stream(s) · ${o.academics.activeClasses} class(es)` }
      : { value: "—", streams: "Not available" },
    subjects: o.subjects ? { value: o.subjects.active, label: `${o.subjects.total} configured in total` } : { value: "—", label: "Not available" },
    examsThisTerm: o.examinations
      ? { value: o.examinations.total, completed, upcoming, label: `${completed} Completed | ${upcoming} Upcoming` }
      : { value: "—", label: "Not available" },
  };

  const performance = perf.ok
    ? (perf.v.items as any[]).map((r) => ({ runId: r.runId, label: r.label, state: r.state, cadets: r.cadets, averageSgpa: r.averageSgpa, passRate: r.passRate, provisional: !!r.provisional }))
    : null;

  let compilationStatus: DashboardOverviewResponse["compilationStatus"] | null = null;
  if (comp.ok) {
    const by: Record<string, number> = comp.v.byState ?? {};
    const sum = (...k: string[]) => k.reduce((t, x) => t + (by[x] ?? 0), 0);
    const total = Object.values(by).reduce((t, x) => t + x, 0);
    const done = sum("APPROVED", "PUBLISHED");
    compilationStatus = { percentage: total ? Math.round((done / total) * 100) : 0, completed: done, inProgress: sum("PENDING", "VALIDATING", "COMPILING", "COMPILED", "UNDER_REVIEW", "MODERATION_PENDING"), pending: sum("VALIDATION_FAILED", "FAILED"), canCompile: true, activeBatchId: null };
  }

  const upcomingExams = up.ok
    ? [
        ...(up.v.schedules as any[]).map((x) => ({ id: x.id, date: IST(x.startsAt), subject: x.title, course: x.venue ?? "—", class: "—", type: x.examType?.name ?? "—" })),
        ...(up.v.marksEntryDeadlines as any[]).map((x) => ({ id: x.id, date: IST(x.entryClosesAt), subject: `${x.subject?.code ?? ""} ${x.title}`.trim(), course: "Marks entry closes", class: x.classGroup?.code ?? "—", type: "Deadline" })),
      ]
    : null;

  const recentActivities = act.ok
    ? (act.v.items as any[]).map((a) => ({
        id: a.id,
        title: String(a.action).replace(/[._]/g, " ").replace(/^./, (c: string) => c.toUpperCase()),
        resource: `${a.entityType}${a.entityId ? ` #${String(a.entityId).slice(0, 8)}` : ""} · ${a.actorUsername ?? "system"}`,
        timeAgo: new Date(a.at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
        status: /policy|approv/.test(a.action) ? ("gold" as const) : ("maroon" as const),
        timestamp: a.at,
      }))
    : null;

  return { kpis, performance, compilationStatus, upcomingExams, recentActivities, unavailable };
}

export async function fetchNotifications(): Promise<{
  notifications: NotificationItem[];
  unreadCount: number;
}> {
  return apiRequest<{
    notifications: NotificationItem[];
    unreadCount: number;
  }>("/api/v1/notifications");
}

export async function searchGlobal(
  query: string,
): Promise<{ results: SearchResultItem[] }> {
  if (!query || query.trim().length < 2) return { results: [] };
  return apiRequest<{ results: SearchResultItem[] }>(
    `/api/v1/search?q=${encodeURIComponent(query.trim())}`,
  );
}

/** Real academic years from the master. A failure throws; no placeholder years are invented. */
export async function fetchAcademicYears(): Promise<{ id: string; label: string; isCurrent: boolean }[]> {
  const res = await apiRequest<{ items: { id: string; label: string; isCurrent: boolean }[] }>("/api/v1/masters/academic-years?pageSize=100");
  return res.items;
}
