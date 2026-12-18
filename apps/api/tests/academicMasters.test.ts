import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { bootRbac, cadetPortalLogin, login, makeFixture, makeUser, type Fixture } from "./helpers.js";

type S = Awaited<ReturnType<typeof login>>;
let fx: Fixture, admin: S, inst: S, cad: S;
const A = "/api/v1/masters";

beforeAll(async () => {
  await bootRbac();
  fx = await makeFixture();
  admin = await login((await makeUser("SUPER_ADMIN", fx.t, "amAdmin")).username);
  inst = await login(fx.facultyA.username);
  cad = await cadetPortalLogin(admin, fx.cadets[0]!.id, "2006-03-09", false);
});

describe("departments", () => {
  let id: string;
  const code = () => `DP-${fx.t}`.slice(0, 30);
  it("create / list / filter-by-department / edit / deactivate; duplicate code → 409; audited; never deleted", async () => {
    const c = await admin.post(`${A}/departments`, { code: code(), name: "ITEST Department (fictional)" });
    expect(c.status).toBe(201);
    id = c.body.id;
    expect((await admin.post(`${A}/departments`, { code: code(), name: "dup" })).status).toBe(409);
    expect((await admin.post(`${A}/departments`, { code: "", name: "x" })).status).toBe(400);

    const sub = await admin.post(`${A}/subjects`, { code: `SB-${fx.t}`.slice(0, 30), name: "ITEST Subject", departmentId: id });
    expect(sub.status).toBe(201);
    const list = await admin.get(`${A}/departments?q=${code()}`);
    expect(list.body.items[0]._count).toMatchObject({ subjects: 1, faculty: 0 });
    // department-based subject filtering
    const bySub = await admin.get(`${A}/subjects?departmentId=${id}`);
    expect(bySub.body.total).toBe(1);
    expect((await admin.get(`${A}/subjects?departmentId=does-not-exist`)).body.total).toBe(0);
    // an unmapped subject carries no credits at all (no misleading zero)
    expect(bySub.body.items[0]._count.curricula).toBe(0);
    expect(bySub.body.items[0].credits).toBeUndefined();

    expect((await admin.patch(`${A}/departments/${id}`, { name: "ITEST Department renamed" })).body.name).toBe("ITEST Department renamed");
    // deactivate keeps the row and its subject association (history preserved)
    expect((await admin.patch(`${A}/departments/${id}`, { active: false })).body.active).toBe(false);
    expect((await admin.get(`${A}/departments?active=false&q=${code()}`)).body.total).toBe(1);
    expect((await admin.get(`${A}/subjects/${sub.body.id}`)).body.department.code).toBe(code());
    expect((await admin.delete(`${A}/departments/${id}`)).status).toBe(404); // no delete route exists
    expect(await prisma.auditEvent.count({ where: { entityType: "Department", entityId: id } })).toBe(3);
  });

  it("RBAC: instructors cannot manage, cadets cannot read masters", async () => {
    expect((await inst.post(`${A}/departments`, { code: `X-${fx.t}`.slice(0, 30), name: "no" })).status).toBe(403);
    expect((await cad.post(`${A}/departments`, { code: `Y-${fx.t}`.slice(0, 30), name: "no" })).status).toBe(403);
    expect((await cad.get(`${A}/departments`)).status).toBe(403);
  });
});

describe("course ↔ stream ↔ class filters", () => {
  it("course carries an optional single stream (NDA relationship is pending decision #1); filters work", async () => {
    const st = await admin.post(`${A}/academic-streams`, { code: `ST-${fx.t}`.slice(0, 30), name: "ITEST Stream" });
    const co = await admin.post(`${A}/courses`, { code: `CO-${fx.t}`.slice(0, 30), name: "ITEST Course", streamId: st.body.id });
    expect(co.status).toBe(201);
    expect((await admin.get(`${A}/courses?streamId=${st.body.id}`)).body.total).toBe(1);
    const cl = await admin.post(`${A}/classes`, { code: `CL-${fx.t}`.slice(0, 30), name: "ITEST Class", courseId: co.body.id });
    expect(cl.status).toBe(201);
    expect((await admin.get(`${A}/classes?courseId=${co.body.id}`)).body.total).toBe(1);
    expect((await admin.post(`${A}/classes`, { code: `CL2-${fx.t}`.slice(0, 30), name: "bad", courseId: "missing" })).status).toBeGreaterThanOrEqual(400);
    expect((await admin.get(`${A}/semesters?academicYearId=${(await prisma.semester.findUniqueOrThrow({ where: { id: fx.semester.id } })).academicYearId}`)).body.total).toBeGreaterThanOrEqual(1);
  });
});
