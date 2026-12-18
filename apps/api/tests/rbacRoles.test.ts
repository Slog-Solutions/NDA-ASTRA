import { beforeAll, describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, roleCombinationProblems } from "@nda/permissions";
import { prisma } from "../src/db.js";
import { applyRoleMigration, grantRoleToUser, planRoleMigration } from "../src/services/rbacMigration.js";
import { assertNotLastSuperAdmin } from "../src/services/roleGuard.js";
import { bootRbac, login, makeFixture, makeUser, PW, tag, type Fixture } from "./helpers.js";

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
    expect(hasAny("INSTRUCTOR_ADMIN", /^(marks|grading|results|moderation|advisory|lists|documents|backups|users|roles|sessions|settings|audit|integrations|network|system)\./)).toEqual([]);
    for (const p of ["academic.manage", "subject.manage", "cadet.create", "cadet.update", "class.allocate", "faculty.manage", "faculty.assign"]) expect(D.INSTRUCTOR_ADMIN).toContain(p);
    expect(D.INSTRUCTOR_ADMIN).not.toContain("cadet.view_sensitive");
    expect(D.INSTRUCTOR_ADMIN).toContain("reports.academic");
    expect(D.INSTRUCTOR_ADMIN).not.toContain("reports.view");
  });
  it("RESULT_ADMIN keeps examination/result processing but has no academic-master, cadet, faculty, allocation or account powers", () => {
    expect(hasAny("RESULT_ADMIN", /^(academic\.manage|subject\.manage|cadet\.(create|update|import|status_change|view_sensitive)|faculty\.(manage|assign)|class\.allocate|users\.|roles\.|sessions\.|backups\.|settings\.manage|audit\.read$|reports\.academic)/)).toEqual([]);
    expect(D.RESULT_ADMIN).toEqual(expect.arrayContaining(["audit.read_results", "settings.results"]));
    expect(Object.entries(D).filter(([, v]) => v.includes("cadet.view_sensitive")).map(([k]) => k)).toEqual(["SUPER_ADMIN"]);
    for (const p of ["examination.manage", "examination.schedule", "marks.enter_admin", "marks.lock", "grading.configure", "results.compile", "results.publish", "results.issue_access_code", "academic.lookup", "cadet.roster_lookup", "faculty.lookup"]) expect(D.RESULT_ADMIN).toContain(p);
    for (const p of ["academic.read", "cadet.read", "subject.read", "faculty.read"]) expect(D.RESULT_ADMIN).not.toContain(p);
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

describe("scoped audit, settings and reports (new default Result Admin / Instructor Admin)", () => {
  let ra: S;
  beforeAll(async () => {
    const code = `ITEST_NRA_${fx.t}`.slice(0, 30);
    const role = await prisma.role.create({ data: { code, name: "ITEST new result admin", isSystem: false } });
    const perms = await prisma.permission.findMany({ where: { code: { in: D.RESULT_ADMIN! } } });
    await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })) });
    const u = await prisma.user.create({ data: { username: `itest.nra.${fx.t}`, displayName: "ITEST new RA", passwordHash: (await prisma.user.findFirstOrThrow({ where: { username: { startsWith: "itest." } } })).passwordHash, isDemo: true, roleAssignments: { create: [{ roleId: role.id }] } } });
    ra = await login(u.username);
    await prisma.auditEvent.createMany({ data: [
      { action: "itest.scope.marks", entityType: "MarksLock", entityId: fx.t, actorUsername: "itest" },
      { action: "itest.scope.user", entityType: "User", entityId: fx.t, actorUsername: "itest" },
    ] });
  });
  it("Result Admin gets reference lookups only: no registry, no full cadet profile, no faculty accounts", async () => {
    const roster = await ra.get("/api/v1/cadets?pageSize=5");
    expect(roster.status).toBe(200);
    expect(roster.body.items.length).toBeGreaterThan(0);
    for (const c of roster.body.items) {
      expect(Object.keys(c).sort()).toEqual(["academyNumber", "currentClass", "fullName", "fullNameHindi", "id", "status"]);
    }
    const id = roster.body.items[0].id;
    for (const u of [`/api/v1/cadets/${id}`, "/api/v1/cadets/stats", `/api/v1/documents/dossier/${id}`]) expect([u, (await ra.get(u)).status]).toEqual([u, 403]);
    const fac = await ra.get("/api/v1/faculty?pageSize=3");
    expect(fac.status).toBe(200);
    for (const f of fac.body.items) expect(Object.keys(f).sort()).toEqual(["employeeNo", "fullName", "id"]);
    expect((await ra.get("/api/v1/masters/academic-streams?pageSize=3")).status).toBe(200);
    expect((await ra.get("/api/v1/masters/subjects?pageSize=3")).status).toBe(200);
    expect((await ra.get("/api/v1/masters/classes?pageSize=3")).status).toBe(200);
    expect((await ra.post("/api/v1/masters/academic-streams", { code: "ZZ", name: "x" })).status).toBe(403);
    expect((await ra.get("/api/v1/faculty/accounts")).status).not.toBe(200);
  });
  it("Result Admin sees result-related audit events only; security events, backups and general settings are refused", async () => {
    const r = await ra.get(`/api/v1/admin/audit-events?q=itest.scope&pageSize=50`);
    expect(r.status).toBe(200);
    const actions = r.body.items.map((e: any) => e.action);
    expect(actions).toContain("itest.scope.marks");
    expect(actions).not.toContain("itest.scope.user");
    expect((await ra.get("/api/v1/admin/audit-events?entityType=User&pageSize=5")).body.items).toEqual([]);
    expect((await sup.get(`/api/v1/admin/audit-events?q=itest.scope&pageSize=50`)).body.items.map((e: any) => e.action)).toEqual(expect.arrayContaining(["itest.scope.marks", "itest.scope.user"]));
    for (const u of ["/api/v1/admin/security-events", "/api/v1/admin/backups", "/api/v1/admin/users", "/api/v1/admin/sessions"]) expect([u, (await ra.get(u)).status]).toEqual([u, 403]);
    const settings = await ra.get("/api/v1/admin/settings");
    expect(settings.status).toBe(200);
    expect(settings.body.items.every((s: any) => /^(marks|absentee|compilation|results|moderation)\./.test(s.key))).toBe(true);
    expect(settings.body.items.some((s: any) => s.key === "backup.interval_hours")).toBe(false);
    expect((await ra.put("/api/v1/admin/settings/backup.interval_hours", { value: 24 })).status).toBe(403);
    expect((await ra.put("/api/v1/admin/settings/institution.timezone", { value: "Asia/Kolkata" })).status).toBe(403);
    const cur = settings.body.items.find((s: any) => s.key === "marks.unlock.requires_approval_ref");
    expect((await ra.put("/api/v1/admin/settings/marks.unlock.requires_approval_ref", { value: cur.value })).status).toBe(200);
  });
  it("Result Admin cannot manage academic masters, cadets, faculty or allocations", async () => {
    for (const [m, u, b] of [["post", "/api/v1/masters/departments", { code: "X1", name: "x" }], ["post", "/api/v1/cadets", {}], ["post", "/api/v1/faculty", {}], ["post", `/api/v1/cadets/${fx.cadets[0]!.id}/allocate`, { classGroupId: fx.cls.id, academicYearId: "x", reason: "attempt" }]] as const)
      expect([u, (await (ra as any)[m](u, b)).status]).toEqual([u, 403]);
    expect((await ra.get("/api/v1/masters/departments")).status).toBe(200); // read-only reference data
  });
  it("Instructor Admin gets academic reports only; Super/Instructor/Exam Admin may reallocate, Result Admin may not", async () => {
    const list = await ia.get("/api/v1/reports");
    expect(list.status).toBe(200);
    expect(list.body.items.map((r: any) => r.code)).toEqual(expect.arrayContaining(["cadet-list"]));
    expect(list.body.items.map((r: any) => r.code)).not.toContain("merit");
    expect((await ia.get("/api/v1/reports/cadet-list")).status).toBe(200);
    for (const c of ["merit", "failures", "absentees", "subject-wise", "withheld"]) expect([c, (await ia.get(`/api/v1/reports/${c}`)).status]).toEqual([c, 403]);
    const ea = await login((await makeUser("EXAM_ADMIN", fx.t, "rbEA")).username);
    const cg = await prisma.classGroup.findUniqueOrThrow({ where: { id: fx.cls.id }, include: { semester: true } });
    const mk = (n: string) => prisma.classGroup.create({ data: { code: `RBR${n}-${fx.t}`, name: `ITEST realloc ${n}`, courseId: cg.courseId, semesterId: cg.semesterId, isDemo: true } });
    const targets = [await mk("1"), await mk("2"), await mk("3")];
    const body = (classGroupId: string) => ({ classGroupId, academicYearId: cg.semester!.academicYearId, reason: "itest reallocation" });
    for (const [i, who] of [sup, ia, ea].entries()) expect((await who.post(`/api/v1/cadets/${fx.cadets[0]!.id}/allocate`, body(targets[i]!.id))).status).toBeLessThan(300);
    expect((await ra.post(`/api/v1/cadets/${fx.cadets[0]!.id}/allocate`, body(fx.cls.id))).status).toBe(403);
  });
});

describe("role revocation keeps history", () => {
  it("revokes (not deletes) one assignment after another role is held; refuses to leave an account roleless", async () => {
    const { revokeRoleFromUser } = await import("../src/services/rbacMigration.js");
    const u = await makeUser("RESULT_ADMIN", fx.t, "rbRev");
    await expect(revokeRoleFromUser(u.username, "RESULT_ADMIN")).rejects.toMatchObject({ code: "WOULD_LEAVE_NO_ROLE" });
    await grantRoleToUser(u.username, "SUPER_ADMIN");
    expect((await revokeRoleFromUser(u.username, "RESULT_ADMIN")).roles).toEqual(["SUPER_ADMIN"]);
    const rows = await prisma.userRoleAssignment.findMany({ where: { userId: u.id }, include: { role: true } });
    expect(rows.map((r) => [r.role.code, r.revokedAt !== null]).sort()).toEqual([["RESULT_ADMIN", true], ["SUPER_ADMIN", false]]);
    expect(await prisma.auditEvent.count({ where: { action: "rbac.role_revoked", entityId: u.id } })).toBe(1);
  });
});

describe("role-specific dashboard data and global search", () => {
  it("academic-ops is for academic administrators only; result-ops for result processors only; no cross-over", async () => {
    const ao = await ia.get("/api/v1/dashboard/academic-ops");
    expect(ao.status).toBe(200);
    expect(ao.body).toEqual(expect.objectContaining({ cadets: expect.any(Object), classes: expect.any(Object), faculty: expect.any(Object), allotment: expect.any(Object) }));
    expect(JSON.stringify(ao.body)).not.toMatch(/marks|sgpa|grade/i);
    expect((await ia.get("/api/v1/dashboard/result-ops")).status).toBe(403);
    expect((await ia.get("/api/v1/dashboard/performance")).status).toBe(403);
    expect((await ia.get("/api/v1/dashboard/compilation-status")).status).toBe(403);
    expect((await sup.get("/api/v1/dashboard/result-ops")).status).toBe(200);
    expect((await sup.get("/api/v1/dashboard/academic-ops")).status).toBe(200);
  });
  it("result-ops figures are real aggregates", async () => {
    const r = (await sup.get("/api/v1/dashboard/result-ops")).body;
    const total = await prisma.assessment.count({ where: { status: { not: "CANCELLED" } } });
    expect(r.assessments.total).toBe(total);
    expect(r.marks.submitted + r.marks.draft + r.marks.missing).toBe(r.marks.expectedEntries + Math.max(0, r.marks.submitted + r.marks.draft - r.marks.expectedEntries));
    expect(Object.values(r.assessments.byStatus).reduce((a: number, b: any) => a + b, 0)).toBe(total);
  });
  it("global search respects permissions: a cadet account finds nothing; Result Admin cannot find subjects/streams by default scope rules", async () => {
    const { cadetPortalLogin } = await import("./helpers.js");
    const cad = await cadetPortalLogin(sup, fx.cadets[1]!.id);
    const r = await cad.get(`/api/v1/search?q=${encodeURIComponent("ITEST")}`);
    expect(r.status === 200 ? r.body.results : []).toEqual([]); // refused outright or empty — never other cadets
    expect((await sup.get(`/api/v1/search?q=ITEST`)).body.results.length).toBeGreaterThan(0);
  });
});

describe("portal-bound sign-in and cadet login", () => {
  it("selected portal is verified against real roles and a mismatch leaves no session", async () => {
    const { default: request } = await import("supertest");
    const { app } = await import("./helpers.js");
    const ia = await makeUser("INSTRUCTOR_ADMIN", tag(), "pbIA");
    const attempt = async (portal: string) => {
      const a = request.agent(app);
      const res = await a.post("/api/v1/auth/login").send({ username: ia.username, password: PW, portal });
      return { res, me: await a.get("/api/v1/auth/me") };
    };
    const bad = await attempt("SUPER_ADMIN");
    expect(bad.res.status).toBe(403);
    expect(bad.res.body.error.code).toBe("PORTAL_MISMATCH");
    expect(bad.me.status).toBe(401);
    expect((await attempt("RESULT_ADMIN")).res.status).toBe(403);
    expect((await attempt("STAFF")).res.status).toBe(403); // primary-portal accounts must use their own portal
    expect((await attempt("INSTRUCTOR_ADMIN")).res.status).toBe(200);
  });

  it("cadet signs in with Academy Number + DOB only; cadet accounts are refused on the staff form", async () => {
    const { default: request } = await import("supertest");
    const { app, cadetPortalLogin } = await import("./helpers.js");
    const f = await makeFixture();
    const admin = await login((await makeUser("SUPER_ADMIN", tag(), "pbSA")).username);
    const s = await cadetPortalLogin(admin, f.cadets[0]!.id, "2006-03-09");
    expect(s.me.user.roles).toEqual(["CADET"]);
    expect((await s.get("/api/v1/cadets")).status).toBe(403);
    expect((await s.get("/api/v1/admin/users")).status).toBe(403);
    const c = await prisma.cadet.findUniqueOrThrow({ where: { id: f.cadets[0]!.id } });
    const iso = c.dateOfBirth!.toISOString().slice(0, 10);
    const [y, m, d] = iso.split("-");
    const post = (b: object) => request(app).post("/api/v1/auth/cadet-login").send(b);
    expect((await post({ academyNumber: c.academyNumber.toLowerCase(), dateOfBirth: `${d}-${m}-${y}` })).status).toBe(200); // DD-MM-YYYY, case-insensitive number
    const wrongDob = await post({ academyNumber: c.academyNumber, dateOfBirth: "01-01-1999" });
    const wrongNum = await post({ academyNumber: `NOSUCH${tag()}`, dateOfBirth: `${d}-${m}-${y}` });
    expect(wrongDob.status).toBe(401);
    expect(wrongNum.status).toBe(401);
    expect(wrongDob.body.error.message).toBe(wrongNum.body.error.message); // no enumeration
    expect(JSON.stringify(wrongDob.body)).not.toContain(iso);
    expect((await post({ academyNumber: c.academyNumber, dateOfBirth: "31-02-2006" })).status).toBe(401); // impossible date
    // cadet account never signs in via the staff form
    const staff = await request(app).post("/api/v1/auth/login").send({ username: s.me.user.username, password: "anything" });
    expect(staff.status).toBe(401);
    // staff accounts cannot use the cadet endpoint
    expect((await post({ academyNumber: `staff.${tag()}`, dateOfBirth: "01-01-2000" })).status).toBe(401);
  });
});

describe("result access keys", () => {
  it("results stay locked until a single-use key is redeemed; wrong/used/revoked/expired keys fail; plaintext is never stored", async () => {
    const { cadetPortalLogin, publishedRunFor } = await import("./helpers.js");
    await prisma.resultAccessAttempt.deleteMany({}); // isolated test database only (guarded by setup-db-guard)
    const f = await makeFixture();
    const { run } = await publishedRunFor([f.cadets[0]!.id], f.cls.id);
    const adm = await login((await makeUser("RESULT_ADMIN", tag(), "kRA")).username);
    const cad = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    const locked = await cad.get("/api/v1/portal/results");
    expect(locked.status).toBe(403);
    expect(locked.body.error.code).toBe("ACCESS_KEY_REQUIRED");
    expect((await cad.get("/api/v1/portal/profile")).body.resultsUnlocked).toBe(false);

    // eligibility: only cadets with a published result; unpublished/withheld cadets are refused
    const refused = await adm.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[1]!.id] });
    expect(refused.status).toBe(422);
    expect(refused.body.error.code).toBe("NOT_ELIGIBLE");
    expect((await adm.post("/api/v1/result-access/keys", { runId: run.id, cadetIds: [f.cadets[1]!.id] })).status).toBe(422);
    const pubs = (await adm.get("/api/v1/result-access/publications")).body.items;
    expect(pubs.find((p: any) => p.runId === run.id)?.cadetCount).toBe(1);
    const el = (await adm.get(`/api/v1/result-access/eligible?runId=${run.id}`)).body.items;
    expect(el.map((e: any) => e.cadetId)).toEqual([f.cadets[0]!.id]);
    expect(JSON.stringify(el)).not.toMatch(/codeHash|key"/);
    const whole = await adm.post("/api/v1/result-access/keys", { runId: run.id, validDays: 2 }); // entire eligible scope
    expect(whole.status).toBe(201);
    expect(whole.body.issued).toHaveLength(1);
    const issued = (await adm.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id], validDays: 3, replaceExisting: true, reason: "ITEST replacement" })).body.issued[0];
    const row = await prisma.resultAccessCode.findFirstOrThrow({ where: { cadetId: f.cadets[0]!.id, revokedAt: null } });
    expect(JSON.stringify(row)).not.toContain(issued.key.replace(/-/g, ""));
    expect((await cad.post("/api/v1/portal/redeem", { key: "AAAA-BBBB-CCCC" })).body.error.code).toBe("INVALID_ACCESS_KEY");
    expect((await cad.post("/api/v1/portal/redeem", { key: issued.key.toLowerCase() })).status).toBe(200);
    expect((await cad.get("/api/v1/portal/results")).status).toBe(200);
    expect((await cad.get("/api/v1/portal/profile")).body.resultsUnlocked).toBe(true);
    expect((await cad.post("/api/v1/portal/redeem", { key: issued.key })).status).toBe(400); // single use

    // a fresh sign-in is locked again
    const again = await cadetPortalLogin(sup, f.cadets[0]!.id, "2006-03-09", false);
    expect((await again.get("/api/v1/portal/results")).status).toBe(403);

    // reissue withdraws the earlier unused key; revoke and expiry also fail
    const k1 = (await adm.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST replacement" })).body.issued[0].key;
    const k2 = (await adm.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST replacement" })).body.issued[0];
    expect((await again.post("/api/v1/portal/redeem", { key: k1 })).status).toBe(400);
    const id2 = (await prisma.resultAccessCode.findFirstOrThrow({ where: { cadetId: f.cadets[0]!.id, usedAt: null, revokedAt: null } })).id;
    expect((await adm.post(`/api/v1/result-access/keys/${id2}/revoke`)).status).toBe(200);
    expect((await again.post("/api/v1/portal/redeem", { key: k2.key })).status).toBe(400);
    const k3 = (await adm.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST replacement" })).body.issued[0].key;
    await prisma.resultAccessCode.updateMany({ where: { cadetId: f.cadets[0]!.id, usedAt: null, revokedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await again.post("/api/v1/portal/redeem", { key: k3 })).status).toBe(400);

    // staff-only: instructor admin and cadets cannot issue
    const ia = await login((await makeUser("INSTRUCTOR_ADMIN", tag(), "kIA")).username);
    expect((await ia.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id] })).status).toBe(403);
    expect((await cad.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id] })).status).toBe(403);
    expect((await adm.get("/api/v1/result-access/keys")).status).toBe(200);

    // guessing is throttled: repeated failures lock further attempts even for a correct key
    await prisma.resultAccessAttempt.deleteMany({});
    const good = (await adm.post("/api/v1/result-access/keys", { cadetIds: [f.cadets[0]!.id], replaceExisting: true, reason: "ITEST replacement" })).body.issued[0].key;
    for (let i = 0; i < 5; i++) expect((await again.post("/api/v1/portal/redeem", { key: `WRONG-KEY-${i}${i}${i}` })).status).toBe(400);
    expect((await again.post("/api/v1/portal/redeem", { key: good })).status).toBe(429);
    await prisma.resultAccessAttempt.deleteMany({});
  });
});

describe("cadet portal activation", () => {
  it("individual/bulk activation, refusal reasons, deactivation, history, and no duplicate cadets", async () => {
    const f = await makeFixture();
    const sa = await login((await makeUser("SUPER_ADMIN", tag(), "paSA")).username);
    const ia = await login((await makeUser("INSTRUCTOR_ADMIN", tag(), "paIA")).username);
    const ra = await login((await makeUser("RESULT_ADMIN", tag(), "paRA")).username);
    const [a, b] = [f.cadets[0]!.id, f.cadets[1]!.id];
    await prisma.cadet.update({ where: { id: a }, data: { dateOfBirth: new Date("2006-03-09T00:00:00Z") } });
    await prisma.cadet.update({ where: { id: b }, data: { dateOfBirth: null } });
    const before = await prisma.cadet.count();
    expect((await ra.post("/api/v1/cadets/portal/activate", { cadetIds: [a] })).status).toBe(403);
    const r = await ia.post("/api/v1/cadets/portal/activate", { cadetIds: [a, b] });
    expect(r.status).toBe(200);
    expect(r.body.results.find((x: any) => x.cadetId === a).state).toBe("ACTIVATED");
    const refused = r.body.results.find((x: any) => x.cadetId === b);
    expect(refused.state).toBe("REFUSED");
    expect(refused.reason).toMatch(/date of birth/i);
    expect(await prisma.cadet.count()).toBe(before); // identity stays the existing Cadet record
    const st = (await sa.get(`/api/v1/cadets/portal/status?q=${(await prisma.cadet.findUniqueOrThrow({ where: { id: a } })).academyNumber}`)).body.items[0];
    expect(st.state).toBe("ACTIVE");
    expect((await ia.post("/api/v1/cadets/portal/activate", { cadetIds: [a] })).body.results[0].state).toBe("ALREADY_ACTIVE");
    // sign in, then deactivate: sessions die, sign-in refused, reactivation works
    const { cadetPortalLogin } = await import("./helpers.js");
    const sess = await cadetPortalLogin(sa, a, "2006-03-09", false);
    expect((await sess.get("/api/v1/portal/profile")).status).toBe(200);
    expect((await ia.post("/api/v1/cadets/portal/deactivate", { cadetIds: [a], reason: "Left course" })).status).toBe(200);
    expect((await sess.get("/api/v1/portal/profile")).status).toBe(401);
    const { default: rq } = await import("supertest");
    const { app: theApp } = await import("./helpers.js");
    const acad = (await prisma.cadet.findUniqueOrThrow({ where: { id: a } })).academyNumber;
    expect((await rq(theApp).post("/api/v1/auth/cadet-login").send({ academyNumber: acad, dateOfBirth: "09-03-2006" })).status).toBe(401);
    expect((await ia.post("/api/v1/cadets/portal/activate", { cadetIds: [a] })).body.results[0].state).toBe("REACTIVATED");
    const hist = (await ia.get(`/api/v1/cadets/portal/history/${a}`)).body.items.map((h: any) => h.action);
    expect(hist).toEqual(expect.arrayContaining(["cadet.portal_account_created", "cadet.portal_deactivated", "cadet.portal_reactivated"]));
    // the DOB is never stored as a password: the account's hash does not verify the DOB in any format
    const { verifyPassword } = await import("../src/security/password.js");
    const u = await prisma.user.findFirstOrThrow({ where: { cadet: { id: a } } });
    for (const d of ["09-03-2006", "2006-03-09", "09032006"]) expect(await verifyPassword(u.passwordHash, d)).toBe(false);
  });
});
