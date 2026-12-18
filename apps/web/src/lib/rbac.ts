export type RoleCode =
  | "SUPER_ADMIN"
  | "INSTRUCTOR_ADMIN"
  | "RESULT_ADMIN"
  | "EXAM_ADMIN"
  | "INSTRUCTOR"
  | "HOF_OIC"
  | "DCCI"
  | "PRINCIPAL"
  | "OFFICIAL_MONITOR"
  | "TECH_ADMIN"
  | "CADET";

export const ROLE_LANDING_ROUTES: Record<RoleCode, string> = {
  SUPER_ADMIN: "/dashboard/super",
  INSTRUCTOR_ADMIN: "/dashboard/academic",
  RESULT_ADMIN: "/dashboard/results",
  EXAM_ADMIN: "/dashboard/examinations",
  INSTRUCTOR: "/dashboard/marks",
  HOF_OIC: "/dashboard/course",
  DCCI: "/dashboard/dcci",
  PRINCIPAL: "/dashboard/principal",
  OFFICIAL_MONITOR: "/dashboard/monitor",
  TECH_ADMIN: "/dashboard/admin",
  CADET: "/cadet-portal",
};

export const ROLE_HIERARCHY: RoleCode[] = [
  "SUPER_ADMIN",
  "INSTRUCTOR_ADMIN",
  "TECH_ADMIN",
  "PRINCIPAL",
  "DCCI",
  "RESULT_ADMIN",
  "EXAM_ADMIN",
  "HOF_OIC",
  "INSTRUCTOR",
  "OFFICIAL_MONITOR",
  "CADET",
];

/**
 * Given a list of assigned roles, resolves the primary landing route
 * according to institutional operational hierarchy.
 */
export function resolveLandingRoute(roles: string[]): string {
  if (!roles || roles.length === 0) {
    return "/dashboard";
  }

  for (const prioritizedRole of ROLE_HIERARCHY) {
    if (roles.includes(prioritizedRole)) {
      return ROLE_LANDING_ROUTES[prioritizedRole];
    }
  }

  return "/dashboard";
}
