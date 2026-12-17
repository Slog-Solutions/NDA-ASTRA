export interface CadetListItem {
  id: string;
  academyNumber: string;
  fullName: string;
  fullNameHindi?: string | null;
  status: "ACTIVE" | "RELEGATED" | "RESIGNED" | "WITHDRAWN" | "PASSED_OUT" | string;
  isDemo?: boolean;
  squadron?: { id: string; code: string; name: string } | null;
  course?: {
    id: string;
    code: string;
    name: string;
    streamId?: string | null;
    stream?: { id: string; code: string; name: string } | null;
  } | null;
  allocations?: {
    id?: string;
    classGroupId?: string;
    academicYearId?: string;
    method?: string | null;
    reason?: string | null;
    classGroup?: { id?: string; code: string; name: string; semesterId?: string | null } | null;
    academicYear?: { id?: string; label: string } | null;
    fromDate?: string | null;
    toDate?: string | null;
  }[];
  /** Current class from the list endpoint (open allocation). */
  currentClass?: { code: string; name: string } | null;
}

export interface CadetStats {
  totalCadets: { value: string; raw: number; trend?: string };
  currentlyEnrolled: { value: string; raw: number; percent: string };
  specialStatus: { value: string; raw: number; percent: string; label: string };
  activeSquadrons: { value: number; raw: number };
  byStatus: Record<string, number>;
}

export interface CadetDetail extends CadetListItem {
  fatherName?: string | null;
  dateOfBirth?: string | null;
  dateOfReporting?: string | null;
  createdAt?: string;
  updatedAt?: string;
  personal?: {
    state?: string | null;
    country?: string | null;
    hindiStudied?: boolean | null;
    aadhaarMasked?: string | null;
    bloodGroup?: string | null;
  } | null;
  schools?: {
    id: string;
    schoolName: string;
    board?: string | null;
    state?: string | null;
    yearPassed?: number | null;
  }[];
  photos?: { id: string }[];
  statusHistory?: {
    id: string;
    fromStatus?: string | null;
    toStatus: string;
    reason: string;
    effectiveOn?: string | null;
    createdAt: string;
  }[];
}

export interface CadetFilterParams {
  q?: string;
  courseId?: string;
  streamId?: string;
  squadronId?: string;
  classGroupId?: string;
  semesterId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
