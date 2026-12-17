export interface UserContext {
  id: string;
  displayName: string;
  roles: string[];
  primaryRole: string;
  academy: string;
}

export interface KpiCardData {
  value: string | number;
  raw?: number;
  active?: number;
  trend?: string;
  streams?: string;
  breakdown?: string[];
  label?: string;
  context?: string;
  completed?: number;
  upcoming?: number;
}

export interface StreamPerformance {
  stream: string;
  avgScore: number;
  passPercent: number;
  cadets?: number;
}

/** One compiled/published result run. provisional = computed under a policy that is not CONFIRMED. */
export interface RunPerformance {
  runId: string;
  label: string;
  state: string;
  cadets: number;
  averageSgpa: number | null;
  passRate: number | null;
  provisional: boolean;
}

export interface CompilationStatusData {
  percentage: number;
  completed: number;
  inProgress: number;
  pending: number;
  canCompile: boolean;
  activeBatchId: string | null;
}

export interface UpcomingExamItem {
  id: string;
  date: string;
  subject: string;
  course: string;
  class: string;
  type: string;
}

export interface ActivityTimelineItem {
  id: string;
  title: string;
  resource: string;
  timeAgo: string;
  status: "maroon" | "gold" | "green" | "info";
  timestamp: string;
}

export interface DashboardOverviewResponse {
  kpis: {
    totalCadets: KpiCardData;
    activeCourses: KpiCardData;
    subjects: KpiCardData;
    examsThisTerm: KpiCardData;
  };
  /** null = unavailable to this user or failed to load (distinct from an empty list) */
  performance: RunPerformance[] | null;
  compilationStatus: CompilationStatusData | null;
  upcomingExams: UpcomingExamItem[] | null;
  recentActivities: ActivityTimelineItem[] | null;
  /** sections that could not be loaded, with the reason */
  unavailable: Record<string, string>;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timeAgo: string;
  read: boolean;
  severity: "info" | "warning" | "success" | "danger";
}

export interface SearchResultItem {
  category: string;
  title: string;
  subtitle: string;
  link: string;
}
