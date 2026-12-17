/**
 * DEMONSTRATION DATASET — 100% fictional, deterministic, for an ISOLATED database only.
 *
 *  - Refuses to run unless the database name ends with `_demo` (never the shared/dev/production database).
 *  - Masters are inserted directly; everything workflow-related (marks, submission, policy, compilation,
 *    review, moderation, approval, withholding, publication, portal accounts) goes through the REAL HTTP API
 *    so permissions, validation, locks, separation of duties and audit trails all apply.
 *  - The grading policy is a FICTIONAL DEMONSTRATION policy confirmed through the normal confirmation endpoint
 *    with a clearly fictional authority. It is NOT an NDA policy and exists only in this isolated database.
 *  - Passwords are random per run and written to the git-ignored .demo-credentials.txt (never committed).
 *
 * Usage (PowerShell):  $env:DATABASE_URL="postgresql://…/nda_erms_demo?schema=public"; pnpm --filter @nda/api demo:seed
 */
import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { prisma } from "../db.js";
import { createApp } from "../app.js";
import { generateTemporaryPassword, hashPassword } from "../security/password.js";
import { syncRbac } from "../services/rbac.js";

const dbName = new URL(process.env.DATABASE_URL ?? "postgresql://x/none").pathname.replace(/^\//, "");
if (!/_demo$/.test(dbName) || process.env.NODE_ENV === "production") {
  console.error(`Refusing to seed: database "${dbName}" is not an isolated demo database (name must end with _demo).`);
  process.exit(1);
}

// deterministic PRNG so the dataset is identical on every run
let s = 20260718;
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const FIRST = ["Aarav", "Vihaan", "Reyansh", "Arjun", "Kabir", "Ishaan", "Rohan", "Dev", "Aditya", "Karan", "Nikhil", "Rahul", "Siddharth", "Yash", "Manav", "Tanmay", "Harsh", "Kunal", "Varun", "Pranav"];
const LAST = ["Sharma", "Verma", "Singh", "Patel", "Nair", "Reddy", "Gupta", "Mehta", "Kulkarni", "Deshmukh", "Iyer", "Chauhan", "Joshi", "Bose", "Rawat"];
const FIRST_HI = ["आरव", "विहान", "रेयांश", "अर्जुन", "कबीर", "ईशान", "रोहन", "देव", "आदित्य", "करण", "निखिल", "राहुल", "सिद्धार्थ", "यश", "मानव", "तन्मय", "हर्ष", "कुणाल", "वरुण", "प्रणव"];
const LAST_HI = ["शर्मा", "वर्मा", "सिंह", "पटेल", "नायर", "रेड्डी", "गुप्ता", "मेहता", "कुलकर्णी", "देशमुख", "अय्यर", "चौहान", "जोशी", "बोस", "रावत"];

const app = createApp();
const creds: string[] = ["# FICTIONAL demonstration accounts — isolated demo database only. Not committed. Regenerated on every seed.", ""];

async function main() {
  await syncRbac();
  if ((await prisma.cadet.count()) > 0) { console.log("Demo database already holds data; nothing done."); return; }

  // ───────── masters ─────────
  const year = await prisma.academicYear.create({ data: { label: "2026-27 (demo)", startDate: new Date("2026-07-01"), endDate: new Date("2027-06-30"), isCurrent: true, isDemo: true } });
  const sem = await prisma.semester.create({ data: { academicYearId: year.id, number: 1, label: "Semester 1 (demo)", isDemo: true } });
  const stream = await prisma.academicStream.create({ data: { code: "DEMO-SCI", name: "B.Sc. (demonstration stream)", isDemo: true } });
  const course = await prisma.academyCourse.create({ data: { code: "DEMO-CRS-1", name: "Demonstration Course 1", streamId: stream.id, isDemo: true } });
  const sqn = await Promise.all([1, 2, 3].map((n) => prisma.squadron.create({ data: { code: `DEMO-SQN-${n}`, name: `Demonstration Squadron ${n}`, isDemo: true } })));
  const depts = await Promise.all([["DEMO-MATH", "Mathematics"], ["DEMO-ENG", "English"], ["DEMO-PHY", "Physics"], ["DEMO-CS", "Computer Science"]].map(([code, name]) => prisma.department.create({ data: { code: code!, name: name!, isDemo: true } })));
  const classes = await Promise.all(["A", "B", "C"].map((l) => prisma.classGroup.create({ data: { code: `DEMO-CLS-${l}`, name: `Class ${l} (demo)`, courseId: course.id, semesterId: sem.id, isDemo: true } })));
  const subjDefs: [string, string, number][] = [["DEMO-MTH101", "Mathematics I", 4], ["DEMO-ENG101", "English Communication", 2], ["DEMO-PHY101", "Physics I", 3], ["DEMO-CSE101", "Programming Fundamentals", 3]];
  const subjects = await Promise.all(subjDefs.map(([code, name], i) => prisma.subject.create({ data: { code, name, departmentId: depts[i]!.id, isDemo: true } })));
  const cur = await prisma.curriculumVersion.create({ data: { streamId: stream.id, version: 1, label: "Demonstration curriculum v1", status: "DEMO" } });
  await prisma.curriculumSubject.createMany({ data: subjects.map((sb, i) => ({ curriculumId: cur.id, semesterId: sem.id, subjectId: sb.id, credits: subjDefs[i]![2] })) });
  const [cat, semx] = await Promise.all([
    prisma.examinationType.create({ data: { code: "DEMO-CAT", name: "Continuous Assessment", isDemo: true } }),
    prisma.examinationType.create({ data: { code: "DEMO-SEM", name: "Semester Examination", isDemo: true } }),
  ]);
  const assessments: { id: string; classIdx: number; subjIdx: number; kind: "CAT" | "SEM"; max: number }[] = [];
  for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++) {
    for (const kind of ["CAT", "SEM"] as const) {
      const a = await prisma.assessment.create({ data: { subjectId: subjects[i]!.id, classGroupId: classes[c]!.id, semesterId: sem.id, examTypeId: kind === "CAT" ? cat.id : semx.id, title: kind === "CAT" ? "CAT-1" : "Semester Exam", maxMarks: kind === "CAT" ? 50 : 100, weightage: kind === "CAT" ? 30 : 70, status: "OPEN", isDemo: true } });
      assessments.push({ id: a.id, classIdx: c, subjIdx: i, kind, max: kind === "CAT" ? 50 : 100 });
    }
  }

  // ───────── 60 fictional cadets (English + Devanagari names), 20 per class ─────────
  const cadets: { id: string; academyNumber: string; classIdx: number }[] = [];
  for (let i = 0; i < 60; i++) {
    const f = i % FIRST.length, l = (i * 7 + 3) % LAST.length;
    const classIdx = Math.floor(i / 20);
    const c = await prisma.cadet.create({
      data: { academyNumber: `DEMO-${String(i + 1).padStart(4, "0")}`, fullName: `${FIRST[f]} ${LAST[l]}`, fullNameHindi: `${FIRST_HI[f]} ${LAST_HI[l]}`, fatherName: `Demo Guardian ${i + 1}`, squadronId: sqn[i % 3]!.id, courseId: course.id, isDemo: true },
    });
    await prisma.cadetStatusHistory.create({ data: { cadetId: c.id, toStatus: "ACTIVE", reason: "Demonstration data" } });
    await prisma.cadetClassAllocation.create({ data: { cadetId: c.id, classGroupId: classes[classIdx]!.id, academicYearId: year.id, method: "DEMO_DATA" } });
    cadets.push({ id: c.id, academyNumber: c.academyNumber, classIdx });
  }

  // ───────── fictional staff accounts (real roles) ─────────
  const roles = new Map((await prisma.role.findMany()).map((r) => [r.code, r.id]));
  const mk = async (username: string, displayName: string, role: string) => {
    const pw = generateTemporaryPassword();
    const u = await prisma.user.create({ data: { username, displayName, passwordHash: await hashPassword(pw), isDemo: true, roleAssignments: { create: [{ roleId: roles.get(role)! }] } } });
    creds.push(`${username.padEnd(16)} ${pw}   (${role})`);
    return { u, pw };
  };
  const adminU = await mk("demo.admin", "Demo Result Administrator", "RESULT_ADMIN");
  await mk("demo.examadmin", "Demo Examination Administrator", "EXAM_ADMIN");
  await mk("demo.techadmin", "Demo Technical Administrator", "TECH_ADMIN");
  const principalU = await mk("demo.principal", "Demo Principal", "PRINCIPAL");
  const dcciU = await mk("demo.dcci", "Demo DCCI", "DCCI");
  await mk("demo.monitor", "Demo Official Monitor", "OFFICIAL_MONITOR");
  const instr = [await mk("demo.instructor1", "Demo Instructor One", "INSTRUCTOR"), await mk("demo.instructor2", "Demo Instructor Two", "INSTRUCTOR"), await mk("demo.instructor3", "Demo Instructor Three", "INSTRUCTOR")];
  // instructor 1: Maths + English, instructor 2: Physics, instructor 3: Programming
  const subjOwner = [0, 0, 1, 2];
  const facs = [];
  for (let i = 0; i < 3; i++) facs.push(await prisma.faculty.create({ data: { userId: instr[i]!.u.id, fullName: `Demo Instructor ${["One", "Two", "Three"][i]}`, employeeNo: `DEMO-F${i + 1}`, isDemo: true } }));
  for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++)
    await prisma.facultySubjectAssignment.create({ data: { facultyId: facs[subjOwner[i]!]!.id, subjectId: subjects[i]!.id, classGroupId: classes[c]!.id } });

  // ───────── real API from here on ─────────
  const session = async (username: string, password: string) => {
    const agent = request.agent(app);
    const r = await agent.post("/api/v1/auth/login").send({ username, password });
    if (r.status !== 200) throw new Error(`login ${username}: ${r.status} ${JSON.stringify(r.body)}`);
    const me = await agent.get("/api/v1/auth/me");
    const csrf = me.body.csrfToken as string;
    const call = (m: "post" | "put", url: string, body: unknown = {}) => (agent as any)[m](url).set("X-CSRF-Token", csrf).send(body);
    return { get: (u: string) => agent.get(u), post: (u: string, b?: unknown) => call("post", u, b), put: (u: string, b?: unknown) => call("put", u, b) };
  };
  const must = (r: { status: number; body: unknown }, label: string, ok = [200, 201]) => { if (!ok.includes(r.status)) throw new Error(`${label} failed: ${r.status} ${JSON.stringify(r.body).slice(0, 400)}`); return r as any; };
  const inst = await Promise.all(instr.map((x, i) => session(`demo.instructor${i + 1}`, x.pw)));
  const admin = await session("demo.admin", adminU.pw);
  const principal = await session("demo.principal", principalU.pw);
  const dcci = await session("demo.dcci", dcciU.pw);

  // marks: CAT-1 submitted everywhere; Semester Exam submitted for classes A and B; class C Semester Exam left partly drafted
  const strength = [0.74, 0.68, 0.62]; // fictional per-class level, only to make the data varied
  for (const a of assessments) {
    const owner = inst[subjOwner[a.subjIdx]!]!;
    const roster = cadets.filter((c) => c.classIdx === a.classIdx);
    const draftOnly = a.classIdx === 2 && a.kind === "SEM";
    const subset = draftOnly ? roster.slice(0, a.subjIdx === 0 ? 0 : 12) : roster;
    if (subset.length) {
      const entries = subset.map((c) => ({ cadetId: c.id, marks: Math.round(Math.min(1, Math.max(0.18, strength[a.classIdx]! + (rnd() - 0.5) * 0.7)) * a.max * 2) / 2, isAbsent: false, isAtc: false }));
      must(await owner.put(`/api/v1/marks/assessments/${a.id}/entries`, { entries }), `save ${a.id}`);
    }
    if (!draftOnly) must(await owner.post(`/api/v1/marks/assessments/${a.id}/submit`, {}), `submit ${a.id}`);
  }

  // grading policy: FICTIONAL demonstration policy through the normal create → validate → confirm lifecycle
  const bands = [["A", 80, 10, true], ["B", 65, 8, true], ["C", 50, 6, true], ["D", 40, 4, true], ["F", 0, 0, false]] as const;
  const pv = must(await admin.post("/api/v1/grading-policies/versions", {
    policyCode: "DEMO-GRADING", name: "FICTIONAL DEMONSTRATION grading policy (not an NDA policy)", mode: "ABSOLUTE", roundingDecimals: 2, roundingMode: "HALF_UP",
    authority: "FICTIONAL demonstration authority — isolated demo database only", bands: bands.map(([grade, minPercent, gradePoint, isPass]) => ({ grade, minPercent, gradePoint, isPass })),
  }), "policy create");
  must(await admin.post(`/api/v1/grading-policies/versions/${pv.body.id}/confirm`, { reason: "FICTIONAL demonstration policy confirmed for the isolated demo environment only" }), "policy confirm");

  // compile classes A and B (class C intentionally stays unready to show validation blockers)
  const runIds: string[] = [];
  for (const c of [0, 1]) {
    const r = must(await admin.post("/api/v1/results", { classGroupId: classes[c]!.id, semesterId: sem.id, policyVersionId: pv.body.id, idempotencyKey: `demo-seed-${c}` }), `compile ${c}`);
    runIds.push(r.body.runs[0].id);
  }
  const waitDone = async (id: string) => { for (let i = 0; i < 120; i++) { const st = (await admin.get(`/api/v1/results/${id}/status`)).body; if (st.done) return st; await new Promise((r) => setTimeout(r, 250)); } throw new Error("compile timeout"); };
  for (const id of runIds) { const st = await waitDone(id); if (st.failed) throw new Error(`run ${id} failed: ${JSON.stringify(st)}`); }

  // class A: full lifecycle → published, one cadet withheld. class B: left UNDER_REVIEW.
  const [runA, runB] = runIds as [string, string];
  must(await admin.post(`/api/v1/results/${runA}/advance`, { to: "UNDER_REVIEW" }), "A review");
  const mr = must(await principal.post("/api/v1/moderation/requests", { runId: runA, rationale: "Demonstration: routine moderation review of Class A results" }), "moderation request");
  must(await dcci.post(`/api/v1/moderation/requests/${mr.body.id}/decide`, { decision: "NO_CHANGE", detail: "Demonstration: reviewed, no change required" }), "moderation decide");
  must(await principal.post(`/api/v1/results/${runA}/advance`, { to: "APPROVED" }), "A approve");
  must(await admin.post(`/api/v1/results/${runA}/withhold`, { cadetId: cadets[19]!.id, reason: "Demonstration: result withheld pending an enquiry (fictional)" }), "withhold");
  must(await admin.post(`/api/v1/results/${runA}/advance`, { to: "PUBLISHED" }), "A publish");
  must(await admin.post(`/api/v1/results/${runB}/advance`, { to: "UNDER_REVIEW" }), "B review");

  // two fictional cadet portal accounts (class A): one with a published result, one withheld
  for (const c of [cadets[0]!, cadets[19]!]) {
    const a = must(await admin.post(`/api/v1/cadets/${c.id}/portal-account`, {}), `portal ${c.academyNumber}`);
    const t = await session(a.body.username, a.body.temporaryPassword);
    const np = generateTemporaryPassword();
    must(await t.post("/api/v1/auth/change-password", { currentPassword: a.body.temporaryPassword, newPassword: np }), "cadet pw");
    creds.push(`${String(a.body.username).padEnd(16)} ${np}   (CADET ${c.academyNumber}${c === cadets[19] ? ", result withheld" : ""})`);
  }

  const file = path.resolve(import.meta.dirname, "../../../../.demo-credentials.txt");
  fs.writeFileSync(file, creds.join("\n") + "\n", { mode: 0o600 });
  console.log(`Demo dataset ready in "${dbName}": 60 cadets, 3 classes, 4 subjects, 24 assessments, 1 published + 1 under-review result run.`);
  console.log(`Credentials written to ${file} (git-ignored).`);
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
