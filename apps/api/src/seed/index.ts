/**
 * DEVELOPMENT DEMO DATA — every record is FICTIONAL and flagged isDemo.
 * Refuses to run unless ALLOW_DEMO_SEED=true and NODE_ENV != production.
 * Passwords are random per run, printed once and written to .demo-credentials.txt (gitignored).
 */
import fs from "node:fs";
import path from "node:path";
import { DEMO_POLICY } from "@nda/academic-domain";
import { env } from "../config/env.js";
import { prisma } from "../db.js";
import { generateTemporaryPassword, hashPassword } from "../security/password.js";
import { syncRbac } from "../services/rbac.js";
import { assertDisposableDatabase } from "./guard.js";

export async function seedDemo() {
  if (env.NODE_ENV === "production" || !env.ALLOW_DEMO_SEED) {
    throw new Error("Demo seeding is disabled (needs NODE_ENV!=production and ALLOW_DEMO_SEED=true)");
  }
  assertDisposableDatabase("seed demo data"); // never the normal working database, whatever the flag says
  await syncRbac();
  if ((await prisma.cadet.count({ where: { isDemo: true } })) > 0) {
    console.log("Demo data already present. Run `pnpm db:reset-demo` to rebuild it.");
    return;
  }

  const year = await prisma.academicYear.create({ data: { label: "DEMO-2026-27", startDate: new Date("2026-07-01"), endDate: new Date("2027-06-30"), isCurrent: true, isDemo: true } });
  const sem1 = await prisma.semester.create({ data: { academicYearId: year.id, number: 1, label: "DEMO Semester 1", isDemo: true } });
  const streams = await Promise.all(
    [["DEMO-BSC", "B.Sc. (demo)"], ["DEMO-BSCCS", "B.Sc. Computer Science (demo)"], ["DEMO-BA", "B.A. (demo)"], ["DEMO-BTECH", "B.Tech. (demo)"]].map(([code, name]) =>
      prisma.academicStream.create({ data: { code: code!, name: name!, isDemo: true } }),
    ),
  );
  const course = await prisma.academyCourse.create({ data: { code: "DEMO-COURSE-A", name: "Demo Course A (fictional batch)", streamId: streams[0]!.id, isDemo: true } });
  const sqn = await Promise.all([1, 2, 3].map((n) => prisma.squadron.create({ data: { code: `DEMO-SQN-${n}`, name: `Demo Squadron ${n}`, isDemo: true } })));
  const dept = await Promise.all([["DEMO-MATH", "Mathematics (demo)"], ["DEMO-ENG", "English (demo)"], ["DEMO-PHY", "Physics (demo)"]].map(([code, name]) => prisma.department.create({ data: { code: code!, name: name!, isDemo: true } })));
  const clsA = await prisma.classGroup.create({ data: { code: "DEMO-CLS-A", name: "Demo Class A", courseId: course.id, semesterId: sem1.id, isDemo: true } });
  const clsB = await prisma.classGroup.create({ data: { code: "DEMO-CLS-B", name: "Demo Class B", courseId: course.id, semesterId: sem1.id, isDemo: true } });
  const subjects = await Promise.all([
    ["DEMO-MTH101", "Demo Mathematics I", dept[0]!.id, 4], ["DEMO-ENG101", "Demo English Communication", dept[1]!.id, 2], ["DEMO-PHY101", "Demo Physics I", dept[2]!.id, 3],
  ].map(([code, name, departmentId, _c]) => prisma.subject.create({ data: { code: code as string, name: name as string, departmentId: departmentId as string, isDemo: true } })));
  const cur = await prisma.curriculumVersion.create({ data: { streamId: streams[0]!.id, version: 1, label: "DEMO curriculum v1", status: "DEMO" } });
  await prisma.curriculumSubject.createMany({ data: subjects.map((s, i) => ({ curriculumId: cur.id, semesterId: sem1.id, subjectId: s.id, credits: [4, 2, 3][i]! })) });

  const [cat, semx] = await Promise.all([
    prisma.examinationType.create({ data: { code: "DEMO-CAT", name: "Demo Continuous Assessment", isDemo: true } }),
    prisma.examinationType.create({ data: { code: "DEMO-SEM", name: "Demo Semester Exam", isDemo: true } }),
  ]);
  for (const s of subjects) {
    await prisma.assessment.create({ data: { subjectId: s.id, classGroupId: clsA.id, semesterId: sem1.id, examTypeId: cat.id, title: "CAT-1", maxMarks: 50, weightage: 30, status: "OPEN", isDemo: true } });
    await prisma.assessment.create({ data: { subjectId: s.id, classGroupId: clsA.id, semesterId: sem1.id, examTypeId: semx.id, title: "Semester Exam", maxMarks: 100, weightage: 70, status: "OPEN", isDemo: true } });
  }

  // 12 fictional cadets — names are obviously placeholders, numbers carry a DEMO prefix
  const names = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
  for (let i = 0; i < 12; i++) {
    const c = await prisma.cadet.create({
      data: {
        academyNumber: `DEMO-${String(i + 1).padStart(4, "0")}`, fullName: `Demo Cadet ${names[i]}`, fullNameHindi: `डेमो कैडेट ${i + 1}`, fatherName: "Demo Parent",
        squadronId: sqn[i % 3]!.id, courseId: course.id, isDemo: true,
      },
    });
    await prisma.cadetStatusHistory.create({ data: { cadetId: c.id, toStatus: "ACTIVE", reason: "DEMO seed" } });
    await prisma.cadetClassAllocation.create({ data: { cadetId: c.id, classGroupId: i < 8 ? clsA.id : clsB.id, academicYearId: year.id, method: "DEMO_SEED" } });
  }

  // fictional grading policy — status DEMO, can never be confirmed
  const pol = await prisma.academicPolicy.create({ data: { code: "DEMO-GRADING", kind: "GRADING", name: DEMO_POLICY.name } });
  await prisma.policyVersion.create({
    data: { policyId: pol.id, version: 1, status: "DEMO", mode: "ABSOLUTE", roundingDecimals: 2, roundingMode: "HALF_UP", bands: { create: DEMO_POLICY.bands.map((b) => ({ grade: b.grade, minPercent: b.minPercent, gradePoint: b.gradePoint, isPass: b.isPass })) } },
  });

  // users + faculty
  const roles = new Map((await prisma.role.findMany()).map((r) => [r.code, r.id]));
  const creds: string[] = ["# DEMO credentials (fictional users, dev only). Regenerated on every seed.", ""];
  const mk = async (username: string, displayName: string, role: string) => {
    const pw = env.DEMO_PASSWORD ?? generateTemporaryPassword();
    const u = await prisma.user.create({ data: { username, displayName, passwordHash: await hashPassword(pw), isDemo: true, roleAssignments: { create: [{ roleId: roles.get(role)! }] } } });
    creds.push(`${username.padEnd(22)} ${pw}   (${role})`);
    return u;
  };
  await mk("admin", "Demo Result Admin", "RESULT_ADMIN");
  await mk("examadmin", "Demo Exam Admin", "EXAM_ADMIN");
  await mk("techadmin", "Demo Technical Admin", "TECH_ADMIN");
  await mk("principal", "Demo Principal", "PRINCIPAL");
  await mk("dcci", "Demo DCCI", "DCCI");
  const i1 = await mk("instructor1", "Demo Instructor One", "INSTRUCTOR");
  const i2 = await mk("instructor2", "Demo Instructor Two", "INSTRUCTOR");
  const f1 = await prisma.faculty.create({ data: { userId: i1.id, fullName: "Demo Instructor One", employeeNo: "DEMO-F1", isDemo: true } });
  const f2 = await prisma.faculty.create({ data: { userId: i2.id, fullName: "Demo Instructor Two", employeeNo: "DEMO-F2", isDemo: true } });
  // Instructor 1 owns Maths + Physics for class A; Instructor 2 owns English only → scope tests
  await prisma.facultySubjectAssignment.createMany({
    data: [
      { facultyId: f1.id, subjectId: subjects[0]!.id, classGroupId: clsA.id },
      { facultyId: f1.id, subjectId: subjects[2]!.id, classGroupId: clsA.id },
      { facultyId: f2.id, subjectId: subjects[1]!.id, classGroupId: clsA.id },
    ],
  });

  const file = path.resolve(import.meta.dirname, "../../../../.demo-credentials.txt");
  fs.writeFileSync(file, creds.join("\n") + "\n", { mode: 0o600 });
  console.log(creds.join("\n"));
  console.log(`\n(also written to ${file})\nAll demo records are FICTIONAL.`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]).replace(/\\/g, "/"))) {
  seedDemo().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e.message); await prisma.$disconnect(); process.exit(1); });
}
