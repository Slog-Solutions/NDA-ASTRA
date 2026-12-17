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

export interface PerformanceOverviewData {
  streamAverages: StreamPerformance[];
  overallPassPercent: number;
  passTrend: string;
  averageScore: number;
  avgTrend: string;
  highestAvg: number;
  highestStream: string;
  policyConfigured: boolean;
  currentSemester: string;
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
  user: UserContext;
  kpis: {
    totalCadets: KpiCardData;
    activeCourses: KpiCardData;
    subjects: KpiCardData;
    examsThisTerm: KpiCardData;
  };
  performance: PerformanceOverviewData | null;
  compilationStatus: CompilationStatusData;
  upcomingExams: UpcomingExamItem[];
  recentActivities: ActivityTimelineItem[];
  filtersApplied?: {
    academicYearId?: string;
    courseId?: string;
    streamId?: string;
    semesterId?: string;
  };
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
