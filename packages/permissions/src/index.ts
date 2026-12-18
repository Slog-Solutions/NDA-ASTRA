/**
 * Permission registry + role/permission matrix — single source of truth.
 * Used by the API (authoritative enforcement) and the web app (navigation only).
 * The matrix below is a PROPOSED default. NDA must confirm it; every cell is
 * editable at runtime via RolePermission rows (see docs/permissions).
 */

export const PERMISSIONS = {
  // cadets
  "cadet.create": "Create cadet records",
  "cadet.read": "View cadet records",
  "cadet.update": "Edit cadet records",
  "cadet.roster_lookup": "Minimal cadet roster lookup (name, Academy No., class) for examination work — no profile or identity data",
  "cadet.view_sensitive": "View unmasked sensitive identity data (e.g. Aadhaar)",
  "cadet.status_change": "Record relegation / resignation / withdrawal",
  "cadet.portal_manage": "Activate/deactivate cadet portal access (Academy Number + DOB sign-in)",
  "cadet.import": "Bulk import cadets",
  // academic master
  "academic.read": "View academic master data",
  "academic.lookup": "Read-only academic reference lookup (years, courses, streams, semesters, classes, subjects) for examination work",
  "academic.manage": "Manage streams, courses, semesters, classes, squadrons",
  "subject.read": "View subjects",
  "subject.manage": "Manage subjects, credits, curriculum",
  "class.allocate": "Allocate cadets to classes",
  // faculty
  "faculty.lookup": "Minimal faculty name lookup for examination work — no registry data",
  "faculty.read": "View faculty records",
  "faculty.manage": "Manage faculty records",
  "faculty.assign": "Assign faculty to classes/subjects",
  // teaching planning (Instructor Admin / Super Admin only; never Result Admin)
  "teaching.eligibility": "Manage which subjects (theory/practical) each faculty member may teach",
  "teaching.workload": "Manage faculty workload limits (weekly/daily periods, class-group limit)",
  "teaching.availability": "Manage faculty availability and unavailable periods",
  "teaching.requirements": "Manage weekly teaching requirements per class and subject",
  "teaching.allocate": "Generate, edit and commit automatic faculty allocations",
  "teaching.rooms": "Manage teaching rooms and laboratories",
  "teaching.calendar": "Manage working days, teaching periods, breaks and holidays",
  "teaching.timetable_generate": "Generate timetable drafts",
  "teaching.timetable_edit": "Edit, lock and validate timetable drafts",
  "teaching.timetable_publish": "Publish and revise timetables",
  "teaching.view": "View and export timetables and teaching plans",
  "teaching.conflict_lookup": "Restricted lookup: do teaching sessions overlap an examination window (class, subject code, time only)",
  // examinations
  "examination.read": "View examinations and schedules",
  "examination.manage": "Manage examination types, assessments, weightages",
  "examination.schedule": "Upload / manage examination schedules",
  // marks
  "marks.read": "View marks (scoped)",
  "marks.read_all": "View marks for all subjects/classes",
  "marks.enter": "Enter marks for assigned assessments",
  "marks.enter_admin": "Administrative marks entry",
  "marks.submit": "Submit marks",
  "marks.correct": "Correct submitted/locked marks",
  "marks.correct_approve": "Approve marks corrections",
  "marks.lock": "Lock marks",
  "marks.unlock": "Unlock marks",
  "marks.resolve_absentee": "Record how an absentee / ATC entry is to be treated",
  // grading / results
  "grading.read": "View grading policies",
  "grading.configure": "Configure grading policies",
  "results.compile": "Run result compilation",
  "results.review": "Review compiled results",
  "results.moderate": "Apply moderation decisions",
  "results.approve": "Approve results for publication",
  "results.publish": "Publish results",
  "results.read_unpublished": "View unpublished results",
  "results.amend": "Request / apply amendments to published results",
  "results.issue_access_code": "Issue single-use result access codes to cadets",
  "moderation.configure": "Configure the moderation policy",
  "moderation.propose": "Propose moderation adjustments",
  "moderation.apply": "Apply approved moderation adjustments",
  "advisory.read": "View DCCI advisory board reviews",
  "advisory.decide": "Record DCCI advisory board decisions",
  "lists.configure": "Configure selection policies for merit / torch / best-five lists",
  "lists.generate": "Generate policy-driven lists",
  // reports / documents
  "reports.view": "View reports",
  "reports.academic": "View academic-operations reports (cadet registration, allocation, faculty workload, timetables) — never examination, marks or result reports",
  "reports.export": "Export reports",
  "documents.generate": "Generate official documents",
  "documents.upload": "Upload annexures and documents",
  "documents.download": "Download stored documents and annexures",
  "reports.view_sensitive": "Include sensitive fields in reports",
  // admin
  "users.read": "View user accounts",
  "users.manage": "Create / edit / disable user accounts",
  "users.reset_credentials": "Reset credentials, force password change",
  "roles.assign": "Assign roles to users",
  "roles.manage": "Edit role-permission matrix",
  "sessions.manage": "View and revoke sessions",
  "audit.read": "View all audit events (system-wide, including security and account activity)",
  "audit.read_results": "View audit events for examinations, marks, grading, moderation and results only",
  "backups.read": "View backup status",
  "backups.execute": "Run backups",
  "settings.manage": "Manage system settings",
  "settings.results": "Manage result-processing settings only (marks, absentee, compilation, moderation switches)",
  "integrations.manage": "Manage integrations",
  "network.manage": "Manage trusted network rules",
  "system.diagnostics": "View system diagnostics",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

export const ROLE_CODES = [
  "SUPER_ADMIN",
  "INSTRUCTOR_ADMIN",
  "RESULT_ADMIN",
  "EXAM_ADMIN",
  "INSTRUCTOR",
  "HOF_OIC",
  "DCCI",
  "PRINCIPAL",
  "OFFICIAL_MONITOR",
  "TECH_ADMIN",
  "CADET",
] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export const ROLE_LABELS: Record<RoleCode, string> = {
  SUPER_ADMIN: "Super Admin",
  INSTRUCTOR_ADMIN: "Instructor Admin",
  RESULT_ADMIN: "Result Admin",
  EXAM_ADMIN: "Exam Admin",
  INSTRUCTOR: "Instructor / Faculty",
  HOF_OIC: "HoF / Course OIC",
  DCCI: "DCCI",
  PRINCIPAL: "Principal",
  OFFICIAL_MONITOR: "Official Monitor",
  TECH_ADMIN: "Technical Administrator",
  CADET: "Cadet (published results only)",
};

const P = (...p: Permission[]) => p;

/** Proposed defaults. Separation of duties: TECH_ADMIN has NO marks/results powers. */
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleCode, Permission[]> = {
  /** Every permission. Mandatory separation of duties is enforced by actor identity in the services (requester ≠ approver, author ≠ confirmer …), never by role, so holding every permission does not bypass them. */
  SUPER_ADMIN: [...ALL_PERMISSIONS],
  /** Academic operations only. NO marks, grading, results, moderation, publication, reports of results, backups or privileged account management. */
  INSTRUCTOR_ADMIN: P(
    "cadet.create", "cadet.read", "cadet.update", "cadet.status_change", "cadet.import", "cadet.portal_manage",
    "academic.read", "academic.manage", "subject.read", "subject.manage", "class.allocate",
    "faculty.read", "faculty.manage", "faculty.assign",
    "teaching.eligibility", "teaching.workload", "teaching.availability", "teaching.requirements", "teaching.allocate",
    "teaching.rooms", "teaching.calendar", "teaching.timetable_generate", "teaching.timetable_edit", "teaching.timetable_publish", "teaching.view",
    "reports.academic", "reports.export",
  ),
  /** Examination and result processing. Academic masters are read-only reference data (no create/edit of cadets, faculty, subjects, curricula, classes). */
  RESULT_ADMIN: P(
    "cadet.roster_lookup", "academic.lookup", "faculty.lookup", "teaching.conflict_lookup",
    "examination.read", "examination.manage", "examination.schedule",
    "marks.read", "marks.read_all", "marks.enter_admin", "marks.correct", "marks.lock", "marks.unlock", "marks.resolve_absentee",
    "grading.read", "grading.configure",
    "results.compile", "results.review", "results.publish", "results.read_unpublished",
    "results.amend", "results.issue_access_code", "moderation.configure", "moderation.propose", "advisory.read", "lists.configure", "lists.generate",
    "reports.view", "reports.export", "documents.generate", "documents.upload", "documents.download",
    "audit.read_results", "settings.results",
  ),
  EXAM_ADMIN: P(
    "cadet.read", "academic.read", "academic.manage", "subject.read", "subject.manage", "class.allocate",
    "faculty.read", "examination.read", "examination.manage", "examination.schedule",
    "marks.read", "marks.read_all", "marks.lock", "grading.read", "reports.view",
  ),
  INSTRUCTOR: P(
    "cadet.read", "academic.read", "subject.read", "faculty.read", "examination.read",
    "marks.read", "marks.enter", "marks.submit", "reports.view",
  ),
  HOF_OIC: P(
    "cadet.read", "academic.read", "subject.read", "faculty.read", "faculty.assign", "examination.read",
    "marks.read", "marks.read_all", "marks.enter", "marks.submit", "results.review", "reports.view", "reports.export",
  ),
  DCCI: P(
    "cadet.read", "academic.read", "subject.read", "faculty.read", "examination.read",
    "marks.read", "marks.read_all", "grading.read", "results.review", "results.moderate", "results.approve",
    "results.read_unpublished", "reports.view", "reports.export", "moderation.propose", "advisory.read", "advisory.decide", "documents.download",
  ),
  PRINCIPAL: P(
    "cadet.read", "academic.read", "subject.read", "faculty.read", "examination.read",
    "marks.read", "marks.read_all", "grading.read", "results.review", "results.moderate", "results.approve",
    "results.read_unpublished", "reports.view", "reports.export", "reports.view_sensitive", "moderation.configure", "moderation.propose", "moderation.apply", "advisory.read", "documents.download",
  ),
  OFFICIAL_MONITOR: P("cadet.read", "academic.read", "subject.read", "examination.read", "reports.view"),
  TECH_ADMIN: P(
    "users.read", "users.manage", "users.reset_credentials", "sessions.manage", "audit.read",
    "backups.read", "backups.execute", "settings.manage", "integrations.manage", "network.manage", "system.diagnostics",
  ),
  CADET: P(),
};

// ---- Navigation registry (frontend consumes; same permission registry) ----
export interface NavItem { path: string; label: string; any?: Permission[]; }
export interface NavGroup { id: string; label: string; icon: string; items: NavItem[]; }

export const NAVIGATION: NavGroup[] = [
  { id: "dashboard", label: "Dashboard", icon: "LayoutDashboard", items: [
    { path: "/dashboard", label: "Overview" },
    { path: "/dashboard/academics", label: "Academics", any: ["academic.read"] },
    { path: "/dashboard/examinations", label: "Examinations", any: ["examination.read"] },
    { path: "/dashboard/results", label: "Results", any: ["results.review", "results.compile"] },
    { path: "/dashboard/executive", label: "Executive", any: ["results.review", "reports.view"] },
  ]},
  { id: "cadets", label: "Cadets", icon: "Users", items: [
    { path: "/cadets", label: "Cadet Registry", any: ["cadet.read"] },
    { path: "/cadets/new", label: "Add Cadet", any: ["cadet.create"] },
    { path: "/cadets/import", label: "Bulk Import", any: ["cadet.import"] },
    { path: "/cadets/class-allotment", label: "Class Allotment", any: ["class.allocate"] },
    { path: "/cadets/status-management", label: "Status Management", any: ["cadet.status_change"] },
  ]},
  { id: "academics", label: "Academic Master", icon: "GraduationCap", items: [
    { path: "/academics/streams", label: "Streams", any: ["academic.read"] },
    { path: "/academics/courses", label: "Courses", any: ["academic.read"] },
    { path: "/academics/semesters", label: "Semesters", any: ["academic.read"] },
    { path: "/academics/classes", label: "Classes", any: ["academic.read"] },
    { path: "/academics/squadrons", label: "Squadrons", any: ["academic.read"] },
    { path: "/academics/subjects", label: "Subjects", any: ["subject.read"] },
    { path: "/academics/credits", label: "Credits", any: ["subject.read"] },
    { path: "/academics/curriculum", label: "Curriculum", any: ["subject.read"] },
  ]},
  { id: "faculty", label: "Faculty", icon: "UserSquare", items: [
    { path: "/faculty", label: "Faculty Registry", any: ["faculty.read"] },
    { path: "/faculty/assignments", label: "Assignments", any: ["faculty.read", "faculty.assign"] },
    { path: "/faculty/classes", label: "My Classes", any: ["marks.enter"] },
  ]},
  { id: "examinations", label: "Examinations", icon: "ClipboardList", items: [
    { path: "/examinations", label: "Overview", any: ["examination.read"] },
    { path: "/examinations/types", label: "Exam Types", any: ["examination.read"] },
    { path: "/examinations/schedules", label: "Schedules", any: ["examination.read"] },
    { path: "/examinations/assessments", label: "Assessments", any: ["examination.read"] },
    { path: "/examinations/weightages", label: "Weightages", any: ["examination.read"] },
  ]},
  { id: "marks", label: "Marks", icon: "PenLine", items: [
    { path: "/marks", label: "Overview", any: ["marks.read"] },
    { path: "/marks/entry", label: "Marks Entry", any: ["marks.enter"] },
    { path: "/marks/admin-entry", label: "Admin Entry", any: ["marks.enter_admin"] },
    { path: "/marks/submissions", label: "Submissions", any: ["marks.read"] },
    { path: "/marks/locks", label: "Locks", any: ["marks.lock", "marks.unlock"] },
    { path: "/marks/corrections", label: "Corrections", any: ["marks.correct", "marks.correct_approve"] },
    { path: "/marks/audit", label: "Marks Audit", any: ["audit.read"] },
    { path: "/marks/absentees", label: "Absentees / ATC", any: ["marks.read"] },
  ]},
  { id: "results", label: "Results", icon: "Award", items: [
    { path: "/results", label: "Overview", any: ["results.review", "results.compile", "grading.read"] },
    { path: "/results/compile", label: "Compile", any: ["results.compile"] },
    { path: "/results/review", label: "Review", any: ["results.review"] },
    { path: "/results/grading", label: "Grading Schemes", any: ["grading.read"] },
    { path: "/results/policies", label: "Policies", any: ["grading.read"] },
    { path: "/results/compiled", label: "Compiled", any: ["results.review"] },
    { path: "/results/approval", label: "Approval", any: ["results.approve"] },
    { path: "/results/publication", label: "Publication", any: ["results.publish", "results.approve"] },
    { path: "/results/history", label: "History", any: ["results.review"] },
    { path: "/results/withheld", label: "Withheld", any: ["results.review"] },
  ]},
  { id: "moderation", label: "Moderation", icon: "Scale", items: [
    { path: "/moderation", label: "Overview", any: ["results.moderate", "results.review"] },
    { path: "/moderation/requests", label: "Requests", any: ["results.moderate", "results.review"] },
    { path: "/moderation/principal", label: "Principal", any: ["results.moderate"] },
    { path: "/moderation/dcci", label: "DCCI Advisory", any: ["results.moderate"] },
    { path: "/moderation/history", label: "History", any: ["results.review"] },
  ]},
  { id: "reports", label: "Reports", icon: "BarChart3", items: [
    { path: "/reports", label: "Report Centre", any: ["reports.view"] },
    { path: "/reports/cadets", label: "Cadet-wise", any: ["reports.view"] },
    { path: "/reports/squadrons", label: "Squadron-wise", any: ["reports.view"] },
    { path: "/reports/courses", label: "Course-wise", any: ["reports.view"] },
    { path: "/reports/subjects", label: "Subject-wise", any: ["reports.view"] },
    { path: "/reports/end-of-term", label: "End of Term", any: ["reports.view"] },
    { path: "/reports/merit", label: "Merit List", any: ["reports.view"] },
    { path: "/reports/torches", label: "Torch List", any: ["reports.view"] },
    { path: "/reports/absentees", label: "Absentees", any: ["reports.view"] },
    { path: "/reports/failures", label: "Failures", any: ["reports.view"] },
    { path: "/reports/low-cgpa", label: "Low CGPA", any: ["reports.view"] },
    { path: "/reports/withheld", label: "Withheld", any: ["reports.view"] },
    { path: "/reports/demographics", label: "Demographics", any: ["reports.view"] },
    { path: "/reports/academic-history", label: "Academic History", any: ["reports.view"] },
  ]},
  { id: "documents", label: "Documents", icon: "FileText", items: [
    { path: "/documents", label: "Document Centre", any: ["documents.generate"] },
    { path: "/documents/marks-register", label: "Marks Register", any: ["documents.generate"] },
    { path: "/documents/grades-register", label: "Grades Register", any: ["documents.generate"] },
    { path: "/documents/tabulation", label: "Tabulation", any: ["documents.generate"] },
    { path: "/documents/transcripts", label: "Transcripts", any: ["documents.generate"] },
    { path: "/documents/migration", label: "Migration", any: ["documents.generate"] },
    { path: "/documents/adbd", label: "ADBD Papers", any: ["documents.generate"] },
    { path: "/documents/annexures", label: "Annexures", any: ["documents.generate"] },
    { path: "/documents/dossiers", label: "Dossiers", any: ["documents.generate"] },
  ]},
  { id: "admin", label: "Administration", icon: "Settings", items: [
    { path: "/admin/users", label: "Users", any: ["users.read"] },
    { path: "/admin/roles", label: "Roles", any: ["users.read", "roles.manage"] },
    { path: "/admin/permissions", label: "Permission Matrix", any: ["users.read", "roles.manage"] },
    { path: "/admin/security", label: "Security", any: ["settings.manage"] },
    { path: "/admin/network-rules", label: "Network Rules", any: ["network.manage"] },
    { path: "/admin/policies", label: "Academic Policies", any: ["grading.read"] },
    { path: "/admin/audit", label: "Audit Log", any: ["audit.read"] },
    { path: "/admin/backups", label: "Backups", any: ["backups.read"] },
    { path: "/admin/integrations", label: "Integrations", any: ["integrations.manage"] },
    { path: "/admin/system", label: "System", any: ["system.diagnostics", "settings.manage"] },
  ]},
];

export function visibleNavigation(granted: ReadonlySet<string>): NavGroup[] {
  return NAVIGATION.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.any || i.any.some((p) => granted.has(p))),
  })).filter((g) => g.items.length > 0);
}

/**
 * Role combinations one account may NOT hold together. Derived from the separation-of-duties requirements
 * (academic administration vs marks/results; independent moderation vs compilation/publication; technical
 * administration without result powers; cadet accounts are portal-only). PROPOSED — NDA/owner to confirm.
 */
export const INCOMPATIBLE_ROLE_PAIRS: ReadonlyArray<readonly [RoleCode, RoleCode, string]> = [
  ["INSTRUCTOR_ADMIN", "RESULT_ADMIN", "academic administration and marks/result processing must stay with different people"],
  ["INSTRUCTOR_ADMIN", "PRINCIPAL", "academic administration and moderation authority must stay with different people"],
  ["INSTRUCTOR_ADMIN", "DCCI", "academic administration and Board review must stay with different people"],
  ["RESULT_ADMIN", "PRINCIPAL", "the compiler/publisher must not be the moderator"],
  ["RESULT_ADMIN", "DCCI", "the compiler/publisher must not be the Board reviewer"],
  ["PRINCIPAL", "DCCI", "Principal moderation and DCCI Board review are independent stages"],
  ["TECH_ADMIN", "RESULT_ADMIN", "technical administration carries no marks/result powers"],
  ["TECH_ADMIN", "INSTRUCTOR_ADMIN", "technical administration carries no academic-management powers"],
  ["TECH_ADMIN", "PRINCIPAL", "technical administration carries no result powers"],
  ["TECH_ADMIN", "DCCI", "technical administration carries no result powers"],
];
/** Returns the violated rule messages for a set of role codes (CADET may not be combined with anything). */
export function roleCombinationProblems(codes: string[]): string[] {
  const set = new Set(codes);
  const out: string[] = [];
  if (set.has("CADET") && set.size > 1) out.push("CADET is a portal-only role and cannot be combined with any other role");
  for (const [a, b, why] of INCOMPATIBLE_ROLE_PAIRS) if (set.has(a) && set.has(b)) out.push(`${a} + ${b}: ${why}`);
  return out;
}
