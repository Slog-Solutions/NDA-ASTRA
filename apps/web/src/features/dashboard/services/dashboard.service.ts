import { apiRequest } from "../../../lib/api";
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

export async function fetchDashboardOverview(
  params?: DashboardFilterParams,
): Promise<DashboardOverviewResponse> {
  const query = new URLSearchParams();
  if (params?.academicYearId) query.set("academicYearId", params.academicYearId);
  if (params?.courseId) query.set("courseId", params.courseId);
  if (params?.streamId) query.set("streamId", params.streamId);
  if (params?.semesterId) query.set("semesterId", params.semesterId);

  const qs = query.toString();
  const url = `/api/v1/dashboard/overview${qs ? `?${qs}` : ""}`;
  return apiRequest<DashboardOverviewResponse>(url);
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

export async function fetchAcademicYears(): Promise<
  { id: string; label: string; isCurrent: boolean }[]
> {
  try {
    const res = await apiRequest<{
      items: { id: string; label: string; isCurrent: boolean }[];
    }>("/api/v1/masters/academic-years");
    return res.items || [];
  } catch {
    return [
      { id: "ay-2024-25", label: "2024–25", isCurrent: false },
      { id: "ay-2025-26", label: "2025–26", isCurrent: false },
      { id: "ay-2026-27", label: "2026–27", isCurrent: true },
    ];
  }
}
