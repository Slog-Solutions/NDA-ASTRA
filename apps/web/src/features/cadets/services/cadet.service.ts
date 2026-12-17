import { apiRequest } from "../../../lib/api";
import type {
  CadetListItem,
  CadetDetail,
  CadetStats,
  CadetFilterParams,
  PagedResult,
} from "../types/cadet.types";

/**
 * Cadet service — real API only. Failures throw; an empty registry is an empty list (not sample cadets).
 */
const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : "0%");

/** Maps the server's grouped counts onto the dashboard tiles. Every number is a count of real records. */
export async function fetchCadetStats(): Promise<CadetStats> {
  const r = await apiRequest<{ total: number; byStatus: Record<string, number>; bySquadron: { squadronId: string | null }[] }>("/api/v1/cadets/stats");
  const active = r.byStatus["ACTIVE"] ?? 0;
  const special = r.total - active;
  return {
    totalCadets: { value: r.total.toLocaleString("en-IN"), raw: r.total },
    currentlyEnrolled: { value: active.toLocaleString("en-IN"), raw: active, percent: pct(active, r.total) },
    specialStatus: { value: special.toLocaleString("en-IN"), raw: special, percent: pct(special, r.total), label: "Not Active (leave / special / left)" },
    byStatus: r.byStatus,
    activeSquadrons: { value: r.bySquadron.filter((x) => x.squadronId).length, raw: r.bySquadron.filter((x) => x.squadronId).length },
  };
}

export async function fetchCadets(params?: CadetFilterParams): Promise<PagedResult<CadetListItem>> {
  const query = new URLSearchParams();
  if (params) for (const k of ["courseId","streamId","squadronId","classGroupId","semesterId","status"] as const) if (params[k] === "ALL") params = { ...params, [k]: undefined };
  if (params?.q) query.set("q", params.q);
  if (params?.courseId) query.set("courseId", params.courseId);
  if (params?.streamId) query.set("streamId", params.streamId);
  if (params?.squadronId) query.set("squadronId", params.squadronId);
  if (params?.classGroupId) query.set("classGroupId", params.classGroupId);
  if (params?.semesterId) query.set("semesterId", params.semesterId);
  if (params?.status) query.set("status", params.status);
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("pageSize", String(params.pageSize));
  if (params?.sortBy) query.set("sortBy", params.sortBy);
  if (params?.sortDir) query.set("sortDir", params.sortDir);
  const qs = query.toString();
  const res = await apiRequest<PagedResult<CadetListItem> & { pages?: number }>(`/api/v1/cadets${qs ? `?${qs}` : ""}`);
  return { ...res, totalPages: (res as { totalPages?: number }).totalPages ?? res.pages ?? 1 } as PagedResult<CadetListItem>;
}

export async function fetchCadetById(id: string): Promise<CadetDetail> {
  return apiRequest<CadetDetail>(`/api/v1/cadets/${encodeURIComponent(id)}`);
}

export async function fetchCadetAcademicHistory(id: string): Promise<{
  id: string;
  academyNumber: string;
  fullName: string;
  enrollments: { id: string; fromDate: string; toDate?: string | null; stream: { code: string; name: string } }[];
  allocations: { id: string; fromDate: string; toDate?: string | null; method?: string; reason?: string; classGroup: { code: string; name: string }; academicYear: { label: string } }[];
  statusHistory: { id: string; fromStatus?: string | null; toStatus: string; reason: string; effectiveOn?: string | null; createdAt: string }[];
  publishedResults: { examination: string; publishedAt?: string | null; sgpa?: number; cgpa?: number; result?: string; [k: string]: unknown }[];
}> {
  return apiRequest(`/api/v1/cadets/${encodeURIComponent(id)}/academic-history`);
}

export async function fetchCadetAudit(id: string): Promise<{
  items: { id: string; action: string; actorId?: string | null; actorRole?: string | null; reason?: string | null; at: string }[];
}> {
  return apiRequest(`/api/v1/cadets/${encodeURIComponent(id)}/audit`);
}

export async function createCadet(data: {
  academyNumber: string;
  fullName: string;
  fullNameHindi?: string;
  fatherName?: string;
  dateOfBirth?: string;
  dateOfReporting?: string;
  squadronId?: string;
  courseId?: string;
  personal?: {
    state?: string;
    country?: string;
    hindiStudied?: boolean;
    aadhaar?: string;
  };
  school?: {
    schoolName: string;
    board?: string;
    state?: string;
    yearPassed?: number;
  };
}): Promise<CadetListItem> {
  return apiRequest<CadetListItem>("/api/v1/cadets", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateCadet(
  id: string,
  data: Partial<CadetDetail> & {
    courseId?: string | null;
    squadronId?: string | null;
    personal?: {
      state?: string | null;
      country?: string | null;
      hindiStudied?: boolean | null;
    };
    school?: {
      schoolName: string;
      board?: string;
      state?: string;
      yearPassed?: number;
    };
  },
): Promise<CadetListItem> {
  return apiRequest<CadetListItem>(`/api/v1/cadets/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function changeCadetStatus(
  id: string,
  status: string,
  reason: string,
): Promise<CadetListItem> {
  return apiRequest<CadetListItem>(`/api/v1/cadets/${id}/status`, {
    method: "POST",
    body: JSON.stringify({ status, reason }),
  });
}

export async function allocateClass(
  cadetId: string,
  classGroupId: string,
  academicYearId: string,
  reason: string,
): Promise<unknown> {
  return apiRequest(`/api/v1/cadets/${cadetId}/allocate`, {
    method: "POST",
    body: JSON.stringify({ classGroupId, academicYearId, reason }),
  });
}

export async function previewBulkImport(csv: string): Promise<{
  rows: { line: number; data: Record<string, string>; errors: string[] }[];
  total: number;
  errorCount: number;
  validCount: number;
  canCommit: boolean;
}> {
  return apiRequest("/api/v1/cadets/import/preview", {
    method: "POST",
    body: JSON.stringify({ csv }),
  });
}

export async function commitBulkImport(csv: string): Promise<{ imported: number }> {
  return apiRequest("/api/v1/cadets/import/commit", {
    method: "POST",
    body: JSON.stringify({ csv }),
  });
}

// Master dropdown lookups: real master rows only. A failing lookup throws; an empty master is an empty list.
export async function fetchMasterDropdowns() {
  const get = <T,>(path: string) => apiRequest<{ items: T[] }>(`/api/v1/masters/${path}?pageSize=200`).then((r) => r.items);
  const [streams, courses, squadrons, classes, semesters, academicYears] = await Promise.all([
    get<{ id: string; code: string; name: string; active?: boolean }>("academic-streams"),
    get<{
      id: string;
      code: string;
      name: string;
      streamId?: string | null;
      startYear?: number | null;
      active?: boolean;
      stream?: { code: string; name: string } | null;
    }>("courses"),
    get<{ id: string; code: string; name: string; active?: boolean }>("squadrons"),
    get<{
      id: string;
      code: string;
      name: string;
      courseId?: string;
      semesterId?: string | null;
      active?: boolean;
      course?: { code: string } | null;
      semester?: { label: string } | null;
      _count?: { allocations?: number };
    }>("classes"),
    get<{
      id: string;
      academicYearId?: string;
      number: number;
      label: string;
      academicYear?: { label: string } | null;
    }>("semesters"),
    get<{ id: string; label: string; isCurrent?: boolean }>("academic-years"),
  ]);
  return { streams, courses, squadrons, classes, semesters, academicYears };
}
