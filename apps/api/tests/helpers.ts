import crypto from "node:crypto";
import request from "supertest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/security/password.js";
import { syncRbac } from "../src/services/rbac.js";
import { generateAccessKey, hashKey } from "../src/modules/resultAccess.js";

if (!/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Refusing to run integration tests against a non-local database");
}

export const app = createApp();
export const PW = "Test-Passw0rd!x1";
export const tag = () => crypto.randomBytes(3).toString("hex");

export async function bootRbac() {
  await syncRbac();
}

export async function makeUser(role: string, t: string, name = role.toLowerCase()) {
  const r = await prisma.role.findUniqueOrThrow({ where: { code: role } });
  return prisma.user.create({
    data: { username: `itest.${name}.${t}`, displayName: `ITEST ${name}`, passwordHash: await hashPassword(PW), isDemo: true, roleAssignments: { create: [{ roleId: r.id }] } },
  });
}

/** Logged-in supertest agent that automatically sends the CSRF header. */
export async function login(username: string, password = PW) {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/login").send({ username, password });
  if (res.status !== 200) throw new Error(`login failed ${res.status} ${JSON.stringify(res.body)}`);
  const me = await agent.get("/api/v1/auth/me");
  const csrf = me.body.csrfToken as string;
  const send = (method: "post" | "put" | "patch" | "delete", url: string, body?: unknown) =>
    (agent as any)[method](url).set("X-CSRF-Token", csrf).send(body ?? {});
  return { agent, csrf, me: me.body, get: (url: string) => agent.get(url), post: (u: string, b?: unknown) => send("post", u, b), put: (u: string, b?: unknown) => send("put", u, b), patch: (u: string, b?: unknown) => send("patch", u, b), delete: (u: string, b?: unknown) => send("delete", u, b) };
}

/** Provision a cadet's portal account (admin) and sign in through the cadet portal: Academy Number + DOB. */
export async function cadetPortalLogin(adminS: { post: (u: string, b?: unknown) => Promise<any> }, cadetId: string, dob = "2006-03-09", unlock = true) {
  const c = await prisma.cadet.findUniqueOrThrow({ where: { id: cadetId } });
  if (!c.dateOfBirth) await prisma.cadet.update({ where: { id: cadetId }, data: { dateOfBirth: new Date(`${dob}T00:00:00Z`) } });
  const r = await adminS.post(`/api/v1/cadets/${cadetId}/portal-account`, {});
  if (r.status !== 201 && r.status !== 409) throw new Error(`portal-account failed ${r.status}`); // 409: already provisioned
  const when = (c.dateOfBirth ?? new Date(`${dob}T00:00:00Z`)).toISOString().slice(0, 10);
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/auth/cadet-login").send({ academyNumber: c.academyNumber, dateOfBirth: when });
  if (res.status !== 200) throw new Error(`cadet login failed ${res.status} ${JSON.stringify(res.body)}`);
  const me = await agent.get("/api/v1/auth/me");
  const csrf = me.body.csrfToken as string;
  const send = (method: "post" | "put" | "patch" | "delete", url: string, body?: unknown) => (agent as any)[method](url).set("X-CSRF-Token", csrf).send(body ?? {});
  if (unlock) {
    // test shortcut: insert a key directly (the issuing API requires a genuinely published result, covered by its own tests)
    const key = generateAccessKey();
    const issuer = await prisma.user.findFirstOrThrow({ where: { username: { startsWith: "itest." } } });
    await prisma.resultAccessCode.create({ data: { cadetId, codeHash: hashKey(key), issuedById: issuer.id, expiresAt: new Date(Date.now() + 3_600_000) } });
    const rd = await send("post", "/api/v1/portal/redeem", { key });
    if (rd.status !== 200) throw new Error(`redeem failed ${rd.status}`);
  }
  return { agent, csrf, me: me.body, get: (url: string) => agent.get(url), post: (u: string, b?: unknown) => send("post", u, b), put: (u: string, b?: unknown) => send("put", u, b), patch: (u: string, b?: unknown) => send("patch", u, b), delete: (u: string, b?: unknown) => send("delete", u, b) };
}

/** Test fixture: a PUBLISHED run + publication containing the given cadets (isolated test DB only). */
export async function publishedRunFor(cadetIds: string[], classGroupId?: string) {
  const starter = await prisma.user.findFirstOrThrow({ where: { username: { startsWith: "itest." } } });
  const run = await prisma.resultCompilationRun.create({ data: { scopeLabel: `ITEST pub ${tag()}`, classGroupId: classGroupId ?? null, state: "PUBLISHED", snapshotHash: "x", snapshot: {}, idempotencyKey: `itest-${tag()}-${Date.now()}`, startedById: starter.id } });
  const pub = await prisma.resultPublication.create({ data: { runId: run.id, publishedById: starter.id } });
  for (const id of cadetIds) await prisma.resultPublicationVersion.create({ data: { publicationId: pub.id, cadetId: id, payload: { subjects: [] } } });
  return { run, pub };
}

export interface Fixture {
  t: string;
  cls: { id: string };
  subject: { id: string };
  semester: { id: string };
  assessment: { id: string };
  cadets: { id: string }[];
  facultyA: { id: string; userId: string; username: string };
  facultyB: { id: string; username: string };
}

/** Self-contained academic fixture: one class, 3 cadets, one OPEN assessment (max 50), instructor A assigned, B not. */
export async function makeFixture(): Promise<Fixture> {
  const t = tag();
  const year = await prisma.academicYear.create({ data: { label: `ITEST-${t}`, startDate: new Date("2030-01-01"), endDate: new Date("2030-12-31"), isDemo: true } });
  const semester = await prisma.semester.create({ data: { academicYearId: year.id, number: 1, label: `ITEST sem ${t}`, isDemo: true } });
  const stream = await prisma.academicStream.create({ data: { code: `ITEST-S-${t}`, name: "itest stream", isDemo: true } });
  const course = await prisma.academyCourse.create({ data: { code: `ITEST-C-${t}`, name: "itest course", streamId: stream.id, isDemo: true } });
  const cls = await prisma.classGroup.create({ data: { code: `ITEST-CLS-${t}`, name: "itest class", courseId: course.id, semesterId: semester.id, isDemo: true } });
  const subject = await prisma.subject.create({ data: { code: `ITEST-SUB-${t}`, name: "itest subject", isDemo: true } });
  const cur = await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 1, label: "itest", status: "DEMO" } });
  await prisma.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: semester.id, subjectId: subject.id, credits: 3 } });
  const et = await prisma.examinationType.create({ data: { code: `ITEST-ET-${t}`, name: "itest exam", isDemo: true } });
  const assessment = await prisma.assessment.create({ data: { subjectId: subject.id, classGroupId: cls.id, semesterId: semester.id, examTypeId: et.id, title: "ITEST", maxMarks: 50, weightage: 100, status: "OPEN", isDemo: true } });
  const cadets = [];
  for (let i = 1; i <= 3; i++) {
    const c = await prisma.cadet.create({ data: { academyNumber: `ITEST-${t}-${i}`, fullName: `ITEST Cadet ${i}`, isDemo: true } });
    await prisma.cadetClassAllocation.create({ data: { cadetId: c.id, classGroupId: cls.id, academicYearId: year.id } });
    cadets.push(c);
  }
  const ua = await makeUser("INSTRUCTOR", t, "instA");
  const ub = await makeUser("INSTRUCTOR", t, "instB");
  const fa = await prisma.faculty.create({ data: { userId: ua.id, fullName: "ITEST A", isDemo: true } });
  const fb = await prisma.faculty.create({ data: { userId: ub.id, fullName: "ITEST B", isDemo: true } });
  await prisma.facultySubjectAssignment.create({ data: { facultyId: fa.id, subjectId: subject.id, classGroupId: cls.id } });
  return { t, cls, subject, semester, assessment, cadets, facultyA: { id: fa.id, userId: ua.id, username: ua.username }, facultyB: { id: fb.id, username: ub.username } };
}

const chainUsers = new Map<string, Promise<Awaited<ReturnType<typeof login>>>>();
const chainAgent = (role: string, name: string, t: string) => {
  const k = `${role}:${name}:${t}`;
  if (!chainUsers.has(k)) chainUsers.set(k, makeUser(role, t, name).then((u) => login(u.username)));
  return chainUsers.get(k)!;
};

/**
 * Drive a run through the required review chain (verification → Principal → DCCI) with three distinct users.
 * Returns {status: 200, ...} when all stages were recorded (the run is then APPROVED), otherwise the first failing response.
 */
const PROC_TAG = tag();
export async function approveViaChain(runId: string) {
  const t = PROC_TAG;
  const steps: [string, string, "VERIFICATION" | "PRINCIPAL_REVIEW" | "DCCI_REVIEW"][] = [["RESULT_ADMIN", "chainverifier", "VERIFICATION"], ["PRINCIPAL", "chainprincipal", "PRINCIPAL_REVIEW"], ["DCCI", "chaindcci", "DCCI_REVIEW"]];
  let last: { status: number; body: any } = { status: 200, body: {} };
  for (const [role, name, stage] of steps) {
    const a = await chainAgent(role, name, t);
    last = await a.post(`/api/v1/results/${runId}/stages`, { stage, decision: "APPROVE", remarks: `ITEST ${stage} recorded` });
    if (last.status !== 201) return last;
  }
  return { status: 200, body: last.body };
}
