import { beforeAll, describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, roleCombinationProblems } from "@nda/permissions";
import { prisma } from "../src/db.js";
import { applyRoleMigration, grantRoleToUser, planRoleMigration } from "../src/services/rbacMigration.js";
import { assertNotLastSuperAdmin } from "../src/services/roleGuard.js";
import { bootRbac, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture, sup: S, ia: S;
const D = DEFAULT_ROLE_PERMISSIONS as Record<string, string[]>;
const hasAny = (role: string, re: RegExp) => D[role]!.filter((p) => re.test(p));

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  sup = await login((await makeUser("SUPER_ADMIN", fx.t, "rbSuper")).username);
  ia = await login((await makeUser("INSTRUCTOR_ADMIN", fx.t, "rbIA")).username);
});

describe("default role matrix (what a fresh install gets)", () => {
  it("SUPER_ADMIN holds every permission", () => expect(new Set(D.SUPER_ADMIN)).toEqual(new Set(ALL_PERMISSIONS)));
  it("INSTRUCTOR_ADMIN has academic operations and no marks / grading / results / moderation / publication / backup / account powers", () => {
    expect(hasAny("INSTRUCTOR_ADMIN", /^(marks|grading|results|moderation|advisory|lists|reports|documents|backups|users|roles|sessions|settings|audit|integrations|network|system)\./)).toEqual([]);
    for (const p of ["academic.manage", "subject.manage", "cadet.create", "cadet.update", "class.allocate", "faculty.manage", "faculty.assign"]) expect(D.INSTRUCTOR_ADMIN).toContain(p);
    expect(D.INSTRUCTOR_ADMIN).not.toContain("cadet.view_sensitive");
  });
  it("RESULT_ADMIN keeps examination/result processing but has no academic-master, cadet, faculty, allocation or account powers", () => {
    expect(hasAny("RESULT_ADMIN", /^(academic\.manage|subject\.manage|cadet\.(create|update|import|status_change|view_sensitive)|faculty\.(manage|assign)|class\.allocate|users\.|roles\.|sessions\.|backups\.)/)).toEqual([]);
    for (const p of ["examination.manage", "examination.schedule", "marks.enter_admin", "marks.lock", "grading.configure", "results.compile", "results.publish", "results.issue_access_code", "academic.read", "cadet.read"]) expect(D.RESULT_ADMIN).toContain(p);
  });
  it("EXAM_ADMIN keeps the manual-allocation capability required by the client scope; instructors keep marks entry only for assigned work", () => {
    expect(D.EXAM_ADMIN).toContain("class.allocate");
    expect(D.INSTRUCTOR).toContain("marks.enter");
    expect(D.INSTRUCTOR).not.toContain("marks.enter_admin");
  });
  it("incompatible combinations are detected", () => {
    expect(roleCombinationProblems(["INSTRUCTOR_ADMIN", "RESULT_ADMIN"])).toHaveLength(1);
    expect(roleCombinationProblems(["PRINCIPAL", "DCCI"])).toHaveLength(1);
    expect(roleCombinationProblems(["CADET", "INSTRUCTOR"])).toHaveLength(1);
    expect(roleCombinationProblems(["SUPER_ADMIN"])).toEqual([]);
    expect(roleCombinationProblems(["EXAM_ADMIN", "INSTRUCTOR"])).toEqual([]);
  });
});

describe("Instructor Admin: direct API denial (not just hidden menus)", () => {
  it("can perform academic operations", async () => {
    const dep = await ia.post("/api/v1/masters/departments", { code: `RB-${fx.t}`.slice(0, 30), name: "ITEST rbac department" });
    expect(dep.status).toBe(201);
    expect((await ia.get("/api/v1/cadets")).status).toBe(200);
  });
  it("is refused marks, grading, results, moderation, reports, backups and account management", async () => {
    const denied: [string, string, unknown?][] = [
      ["get", "/api/v1/marks/assessments"], ["get", `/api/v1/marks/assessments/${fx.assessment.id}/roster`],
      ["put", `/api/v1/marks/assessments/${fx.assessment.id}/entries`, { entries: [{ cadetId: fx.cadets[0]!.id, marks: 1 }] }],
      ["get", "/api/v1/marks/locks"], ["get", "/api/v1/grading-policies/versions"],
      ["post", "/api/v1/grading-policies/versions", {}], ["get", "/api/v1/results/status"], ["post", "/api/v1/results", {}],
      ["get", "/api/v1/moderation/policy"], ["get", "/api/v1/admin/users"], ["get", "/api/v1/admin/backups"],
      ["post", "/api/v1/admin/users", { username: "x.y.z", displayName: "x" }],
    ];
    for (const [m, u, b] of denied) {
      const r = await (ia as any)[m](u, b);
      expect([m, u, r.status]).toEqual([m, u, 403]);
    }
  });
});

describe("Super Admin and role-assignment safeguards", () => {
  it("rejects incompatible role combinations at creation and on role change", async () => {
    const r = await sup.post("/api/v1/admin/users", { username: `rb.combo.${fx.t}`.slice(0, 40), displayName: "ITEST combo", roleCodes: ["INSTRUCTOR_ADMIN", "RESULT_ADMIN"] });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("INCOMPATIBLE_ROLES");
    const ok = await sup.post("/api/v1/admin/users", { username: `rb.ok.${fx.t}`.slice(0, 40), displayName: "ITEST ok", roleCodes: ["INSTRUCTOR_ADMIN"] });
    expect(ok.status).toBe(201);
    const bad = await sup.put(`/api/v1/admin/users/${ok.body.user.id}/roles`, { roleCodes: ["INSTRUCTOR_ADMIN", "PRINCIPAL"] });
    expect(bad.body.error.code).toBe("INCOMPATIBLE_ROLES");
  });
  it("Instructor Admin cannot assign roles or edit role permissions; SUPER_ADMIN role is fixed", async () => {
    expect((await ia.put(`/api/v1/admin/users/${fx.facultyA.userId}/roles`, { roleCodes: ["SUPER_ADMIN"] })).status).toBe(403);
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "SUPER_ADMIN" } });
    const r = await sup.put(`/api/v1/admin/roles/${role.id}/permissions`, { permissions: ["cadet.read"], reason: "attempt to shrink" });
    expect(r.body.error.code).toBe("ROLE_FIXED");
    expect(await prisma.rolePermission.count({ where: { roleId: role.id } })).toBe(ALL_PERMISSIONS.length);
  });
  it("last-active-Super-Admin protection (decision logic)", async () => {
    const fake = (holds: number, others: number) => ({ userRoleAssignment: { count: async () => holds }, user: { count: async () => others } }) as any;
    await expect(assertNotLastSuperAdmin("u", fake(1, 0))).rejects.toMatchObject({ code: "LAST_SUPER_ADMIN" });
    await expect(assertNotLastSuperAdmin("u", fake(1, 2))).resolves.toBeUndefined();
    await expect(assertNotLastSuperAdmin("u", fake(0, 0))).resolves.toBeUndefined();
  });
});

describe("controlled RBAC migration (dry run, apply, session revocation, idempotency)", () => {
  it("restricts a role whose persisted grants are the legacy broad set, only after a Super Admin exists; ends sessions; re-run is a no-op", async () => {
    // a throw-away role holding the LEGACY broad Result-Admin grants (what the owner's database has today)
    const legacy = ["cadet.create", "cadet.update", "academic.manage", "subject.manage", "faculty.manage", "faculty.assign", "class.allocate", "users.manage", "roles.assign", "marks.read", "marks.read_all", "grading.read", "examination.read", "cadet.read", "academic.read", "subject.read", "faculty.read"];
    const code = `ITEST_RA_${fx.t}`.slice(0, 30);
    const role = await prisma.role.create({ data: { code, name: "ITEST legacy role", isSystem: false } });
    const perms = await prisma.permission.findMany({ where: { code: { in: legacy } } });
    await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    const u = await prisma.user.create({ data: { username: `itest.ra.${fx.t}`, displayName: "ITEST legacy RA", passwordHash: (await prisma.user.findFirstOrThrow({ where: { username: { startsWith: "itest." } } })).passwordHash, isDemo: true, roleAssignments: { create: [{ roleId: role.id }] } } });
    const s = await login(u.username);
    expect((await s.post("/api/v1/masters/departments", { code: `RA-${fx.t}`.slice(0, 30), name: "before restriction" })).status).toBe(201);

    const target = ["cadet.read", "academic.read", "subject.read", "faculty.read", "examination.read", "marks.read", "marks.read_all", "grading.read"] as never[];
    const plan = await planRoleMigration(code, target);
    expect(plan.remove.sort()).toEqual(["academic.manage", "cadet.create", "cadet.update", "class.allocate", "faculty.assign", "faculty.manage", "roles.assign", "subject.manage", "users.manage"]);
    expect(plan.add).toEqual([]);
    expect(plan.holders.map((h) => h.username)).toEqual([u.username]);
    expect((await prisma.rolePermission.count({ where: { roleId: role.id } }))).toBe(legacy.length); // dry run changed nothing

    const res = await applyRoleMigration(code, target, { reason: "itest" });
    expect(res.sessionsRevokedFor).toBe(1);
    expect((await s.get("/api/v1/auth/me")).status).toBe(401); // old session ended
    const s2 = await login(u.username);
    expect((await s2.post("/api/v1/masters/departments", { code: `RB-${fx.t}`.slice(0, 20), name: "after restriction" })).status).toBe(403); // direct denial
    expect((await s2.get("/api/v1/marks/assessments")).status).toBe(200);
    expect(await prisma.auditEvent.count({ where: { action: "rbac.role_migrated", entityId: role.id } })).toBe(1);
    const again = await planRoleMigration(code, target);
    expect([again.add.length, again.remove.length]).toEqual([0, 0]); // idempotent
  });

  it("explicit account mapping: grants are audited, refused when incompatible, and never touch passwords", async () => {
    const user = await makeUser("RESULT_ADMIN", fx.t, "rbMap");
    const before = (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash;
    expect((await grantRoleToUser(user.username, "SUPER_ADMIN")).changed).toBe(true);
    expect((await grantRoleToUser(user.username, "SUPER_ADMIN")).changed).toBe(false);
    await expect(grantRoleToUser(user.username, "INSTRUCTOR_ADMIN")).rejects.toMatchObject({ code: "INCOMPATIBLE_ROLES" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).passwordHash).toBe(before);
    expect(await prisma.auditEvent.count({ where: { action: "rbac.role_granted", entityId: user.id } })).toBe(1);
  });
});
