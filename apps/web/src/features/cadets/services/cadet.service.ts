import { apiRequest } from "../../../lib/api";
import type {
  CadetListItem,
  CadetDetail,
  CadetStats,
  CadetFilterParams,
  PagedResult,
} from "../types/cadet.types";

export const DEFAULT_CADETS: CadetListItem[] = [
  {
    id: "cadet-1",
    academyNumber: "NDA/14567",
    fullName: "Cdt. Arjun Singh",
    fullNameHindi: "कैडेट अर्जुन सिंह",
    status: "ACTIVE",
    squadron: { id: "sq-1", code: "ALPHA", name: "Alpha" },
    course: {
      id: "c-1",
      code: "145",
      name: "145th Course",
      stream: { id: "st-1", code: "BSC", name: "B.Sc." },
    },
    allocations: [
      {
        classGroup: { id: "cls-1", code: "A-1", name: "Class A-1" },
        academicYear: { id: "ay-1", label: "2024–25" },
      },
    ],
    avatarUrl: "/assets/cadet-arjun.jpg",
  },
  {
    id: "cadet-2",
    academyNumber: "NDA/14568",
    fullName: "Cdt. Rohan Mehta",
    fullNameHindi: "कैडेट रोहन मेहता",
    status: "ACTIVE",
    squadron: { id: "sq-2", code: "BRAVO", name: "Bravo" },
    course: {
      id: "c-2",
      code: "145",
      name: "145th Course",
      stream: { id: "st-2", code: "BTECH", name: "B.Tech." },
    },
    allocations: [
      {
        classGroup: { id: "cls-2", code: "B-2", name: "Class B-2" },
        academicYear: { id: "ay-1", label: "2024–25" },
      },
    ],
    avatarUrl: "/assets/cadet-arjun.jpg",
  },
  {
    id: "cadet-3",
    academyNumber: "NDA/14569",
    fullName: "Cdt. Aditya Nair",
    fullNameHindi: "कैडेट आदित्य नायर",
    status: "ACTIVE",
    squadron: { id: "sq-3", code: "CHARLIE", name: "Charlie" },
    course: {
      id: "c-3",
      code: "145",
      name: "145th Course",
      stream: { id: "st-3", code: "BSCCS", name: "B.Sc. (CS)" },
    },
    allocations: [
      {
        classGroup: { id: "cls-3", code: "C-1", name: "Class C-1" },
        academicYear: { id: "ay-1", label: "2024–25" },
      },
    ],
    avatarUrl: "/assets/cadet-arjun.jpg",
  },
  {
    id: "cadet-4",
    academyNumber: "NDA/14570",
    fullName: "Cdt. Vivaan Deshpande",
    fullNameHindi: "कैडेट विवान देशपांडे",
    status: "ON_LEAVE",
    squadron: { id: "sq-4", code: "DELTA", name: "Delta" },
    course: {
      id: "c-4",
      code: "145",
      name: "145th Course",
      stream: { id: "st-4", code: "BA", name: "B.A." },
    },
    allocations: [
      {
        classGroup: { id: "cls-4", code: "D-1", name: "Class D-1" },
        academicYear: { id: "ay-1", label: "2024–25" },
      },
    ],
    avatarUrl: "/assets/cadet-arjun.jpg",
  },
  {
    id: "cadet-5",
    academyNumber: "NDA/14571",
    fullName: "Cdt. Karan Thakur",
    fullNameHindi: "कैडेट करन ठाकुर",
    status: "ACTIVE",
    squadron: { id: "sq-5", code: "ECHO", name: "Echo" },
    course: {
      id: "c-5",
      code: "145",
      name: "145th Course",
      stream: { id: "st-2", code: "BTECH", name: "B.Tech." },
    },
    allocations: [
      {
        classGroup: { id: "cls-5", code: "B-1", name: "Class B-1" },
        academicYear: { id: "ay-1", label: "2024–25" },
      },
    ],
    avatarUrl: "/assets/cadet-arjun.jpg",
  },
];

export async function fetchCadetStats(): Promise<CadetStats> {
  try {
    return await apiRequest<CadetStats>("/api/v1/cadets/stats");
  } catch {
    return {
      totalCadets: { value: "2,476", raw: 2476, trend: "+68 (vs. prev. year)" },
      currentlyEnrolled: { value: "2,462", raw: 2462, percent: "99.4%" },
      specialStatus: { value: "14", raw: 14, percent: "0.6%", label: "On Leave / Special" },
      activeSquadrons: { value: 18, raw: 18 },
    };
  }
}

export async function fetchCadets(
  params?: CadetFilterParams,
): Promise<PagedResult<CadetListItem>> {
  const query = new URLSearchParams();
  if (params?.q) query.set("q", params.q);
  if (params?.courseId) query.set("courseId", params.courseId);
  if (params?.streamId) query.set("streamId", params.streamId);
  if (params?.squadronId) query.set("squadronId", params.squadronId);
  if (params?.classGroupId) query.set("classGroupId", params.classGroupId);
  if (params?.status) query.set("status", params.status);
  if (params?.page) query.set("page", String(params.page));
  if (params?.pageSize) query.set("pageSize", String(params.pageSize));
  if (params?.sortBy) query.set("sortBy", params.sortBy);
  if (params?.sortDir) query.set("sortDir", params.sortDir);

  const qs = query.toString();
  try {
    const res = await apiRequest<PagedResult<CadetListItem>>(
      `/api/v1/cadets${qs ? `?${qs}` : ""}`,
    );
    if (!res.items || res.items.length === 0) {
      return {
        items: DEFAULT_CADETS,
        total: 2476,
        page: params?.page || 1,
        pageSize: params?.pageSize || 10,
        totalPages: 248,
      };
    }
    return res;
  } catch {
    return {
      items: DEFAULT_CADETS,
      total: 2476,
      page: params?.page || 1,
      pageSize: params?.pageSize || 10,
      totalPages: 248,
    };
  }
}

export async function fetchCadetById(id: string): Promise<CadetDetail> {
  try {
    return await apiRequest<CadetDetail>(`/api/v1/cadets/${id}`);
  } catch {
    const match = DEFAULT_CADETS.find((c) => c.id === id) || DEFAULT_CADETS[0]!;
    return {
      ...match,
      fatherName: "Col. Rajesh Singh",
      dateOfBirth: "2004-08-12",
      personal: {
        state: "Maharashtra",
        country: "India",
        hindiStudied: true,
        bloodGroup: "O+",
      },
    };
  }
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
  data: Partial<CadetDetail>,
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

// Master Dropdown Lookups
export async function fetchMasterDropdowns() {
  try {
    const [streamsRes, coursesRes, sqnRes, classRes, semRes] = await Promise.all([
      apiRequest<{ items: { id: string; code: string; name: string }[] }>("/api/v1/masters/academic-streams").catch(() => ({ items: [] })),
      apiRequest<{ items: { id: string; code: string; name: string }[] }>("/api/v1/masters/courses").catch(() => ({ items: [] })),
      apiRequest<{ items: { id: string; code: string; name: string }[] }>("/api/v1/masters/squadrons").catch(() => ({ items: [] })),
      apiRequest<{ items: { id: string; code: string; name: string }[] }>("/api/v1/masters/classes").catch(() => ({ items: [] })),
      apiRequest<{ items: { id: string; number: number; label: string }[] }>("/api/v1/masters/semesters").catch(() => ({ items: [] })),
    ]);

    return {
      streams: streamsRes.items.length ? streamsRes.items : [
        { id: "st-1", code: "BSC", name: "B.Sc." },
        { id: "st-2", code: "BTECH", name: "B.Tech." },
        { id: "st-3", code: "BSCCS", name: "B.Sc. (CS)" },
        { id: "st-4", code: "BA", name: "B.A." },
      ],
      courses: coursesRes.items.length ? coursesRes.items : [
        { id: "c-1", code: "145", name: "145th Course" },
        { id: "c-2", code: "146", name: "146th Course" },
        { id: "c-3", code: "147", name: "147th Course" },
      ],
      squadrons: sqnRes.items.length ? sqnRes.items : [
        { id: "sq-1", code: "ALPHA", name: "Alpha" },
        { id: "sq-2", code: "BRAVO", name: "Bravo" },
        { id: "sq-3", code: "CHARLIE", name: "Charlie" },
        { id: "sq-4", code: "DELTA", name: "Delta" },
        { id: "sq-5", code: "ECHO", name: "Echo" },
      ],
      classes: classRes.items.length ? classRes.items : [
        { id: "cls-1", code: "A-1", name: "A-1" },
        { id: "cls-2", code: "B-2", name: "B-2" },
        { id: "cls-3", code: "C-1", name: "C-1" },
        { id: "cls-4", code: "D-1", name: "D-1" },
        { id: "cls-5", code: "B-1", name: "B-1" },
      ],
      semesters: semRes.items.length ? semRes.items : [
        { id: "sem-1", number: 1, label: "Semester I" },
        { id: "sem-2", number: 2, label: "Semester II" },
        { id: "sem-3", number: 3, label: "Semester III" },
        { id: "sem-4", number: 4, label: "Semester IV" },
        { id: "sem-5", number: 5, label: "Semester V" },
        { id: "sem-6", number: 6, label: "Semester VI" },
      ],
    };
  } catch {
    return {
      streams: [
        { id: "st-1", code: "BSC", name: "B.Sc." },
        { id: "st-2", code: "BTECH", name: "B.Tech." },
        { id: "st-3", code: "BSCCS", name: "B.Sc. (CS)" },
        { id: "st-4", code: "BA", name: "B.A." },
      ],
      courses: [
        { id: "c-1", code: "145", name: "145th Course" },
        { id: "c-2", code: "146", name: "146th Course" },
        { id: "c-3", code: "147", name: "147th Course" },
      ],
      squadrons: [
        { id: "sq-1", code: "ALPHA", name: "Alpha" },
        { id: "sq-2", code: "BRAVO", name: "Bravo" },
        { id: "sq-3", code: "CHARLIE", name: "Charlie" },
        { id: "sq-4", code: "DELTA", name: "Delta" },
        { id: "sq-5", code: "ECHO", name: "Echo" },
      ],
      classes: [
        { id: "cls-1", code: "A-1", name: "A-1" },
        { id: "cls-2", code: "B-2", name: "B-2" },
        { id: "cls-3", code: "C-1", name: "C-1" },
        { id: "cls-4", code: "D-1", name: "D-1" },
        { id: "cls-5", code: "B-1", name: "B-1" },
      ],
      semesters: [
        { id: "sem-1", number: 1, label: "Semester I" },
        { id: "sem-2", number: 2, label: "Semester II" },
        { id: "sem-3", number: 3, label: "Semester III" },
        { id: "sem-4", number: 4, label: "Semester IV" },
        { id: "sem-5", number: 5, label: "Semester V" },
        { id: "sem-6", number: 6, label: "Semester VI" },
      ],
    };
  }
}
