import { roleCombinationProblems } from "@nda/permissions";
import { prisma } from "../db.js";
import { conflict, unprocessable } from "../http.js";

type Db = Pick<typeof prisma, "user" | "userRoleAssignment">;

export function assertRoleCombination(codes: string[]) {
  const problems = roleCombinationProblems(codes);
  if (problems.length) throw unprocessable("These roles cannot be held by one account", { problems }, "INCOMPATIBLE_ROLES");
}

/** Active (not disabled/locked-out-by-status) users currently holding SUPER_ADMIN, optionally excluding one user. */
export async function activeSuperAdmins(db: Db = prisma, excludeUserId?: string) {
  return db.user.count({
    where: {
      ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      status: { in: ["ACTIVE", "PENDING_PASSWORD_CHANGE"] },
      roleAssignments: { some: { revokedAt: null, role: { code: "SUPER_ADMIN" } } },
    },
  });
}

/** Call BEFORE removing SUPER_ADMIN from, or disabling, `userId`. Refuses when it would leave nobody. */
export async function assertNotLastSuperAdmin(userId: string, db: Db = prisma) {
  const holds = await db.userRoleAssignment.count({ where: { userId, revokedAt: null, role: { code: "SUPER_ADMIN" } } });
  if (!holds) return;
  if ((await activeSuperAdmins(db, userId)) === 0) throw conflict("This is the last active Super Admin; at least one must remain", undefined, "LAST_SUPER_ADMIN");
}
