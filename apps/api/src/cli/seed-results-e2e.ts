/**
 * Adds the RESULT-pipeline fixtures to an ISOLATED database already prepared by seed-teaching-e2e.ts: three more cadets in class
 * E2E-01, one open assessment per subject for that class, an instructor assigned to those subjects, and principal / DCCI /
 * second result-admin accounts (needed for separation-of-duties steps). Grading policy, marks, compilation, moderation,
 * publication and keys are deliberately NOT seeded — the browser test performs them.
 * REFUSES any database whose name does not end in _test / _ci / _claude_dev. Never run against nda_erms.
 */
import { prisma } from "../db.js";
import { hashPassword } from "../security/password.js";

const name = /\/([^/?]+)(\?|$)/.exec(process.env.DATABASE_URL ?? "")?.[1] ?? "";
if (!/(_test|_ci|_claude_dev)$/.test(name)) { console.error(`Refusing to seed database "${name}": only *_test, *_ci or *_claude_dev databases are allowed.`); process.exit(1); }
const pw = process.env.E2E_PASSWORD;
if (!pw || pw.length < 12) { console.error("Set E2E_PASSWORD (12+ characters)."); process.exit(1); }

const mk = async (username: string, role: string, displayName: string) => {
  const r = await prisma.role.findUniqueOrThrow({ where: { code: role } });
  return prisma.user.upsert({ where: { username }, update: {}, create: { username, displayName, passwordHash: await hashPassword(pw), isDemo: true, status: "ACTIVE", roleAssignments: { create: [{ roleId: r.id }] } } });
};
const inst = await mk("e2e.inst", "INSTRUCTOR", "E2E Instructor");
await mk("e2e.principal", "PRINCIPAL", "E2E Principal");
await mk("e2e.dcci", "DCCI", "E2E DCCI");
await mk("e2e.resultadmin2", "RESULT_ADMIN", "E2E Result Admin Two");

const cls = await prisma.classGroup.findUniqueOrThrow({ where: { code: "E2E-01" } });
const year = await prisma.academicYear.findUniqueOrThrow({ where: { label: "2031-32" } });
const course = await prisma.academyCourse.findUniqueOrThrow({ where: { code: "E2E-CRS" } });
for (let i = 1; i <= 3; i++) {
  const c = await prisma.cadet.upsert({ where: { academyNumber: `E2E-R0${i}` }, update: {}, create: { academyNumber: `E2E-R0${i}`, fullName: `Result Cadet ${i}`, dateOfBirth: new Date("2008-03-09T00:00:00Z"), courseId: course.id, isDemo: true } });
  if (!(await prisma.cadetClassAllocation.findFirst({ where: { cadetId: c.id, toDate: null } }))) await prisma.cadetClassAllocation.create({ data: { cadetId: c.id, classGroupId: cls.id, academicYearId: year.id } });
}
const fac = (await prisma.faculty.findFirst({ where: { userId: inst.id } })) ?? (await prisma.faculty.create({ data: { userId: inst.id, fullName: "E2E Instructor", employeeNo: "E2E-FINST", isDemo: true } }));
const et = await prisma.examinationType.upsert({ where: { code: "E2E-END" }, update: {}, create: { code: "E2E-END", name: "End-term", isDemo: true } });
for (const s of await prisma.subject.findMany({ where: { code: { startsWith: "E2E-S" } } })) {
  if (!(await prisma.assessment.findFirst({ where: { subjectId: s.id, classGroupId: cls.id, examTypeId: et.id } }))) await prisma.assessment.create({ data: { subjectId: s.id, classGroupId: cls.id, semesterId: cls.semesterId!, examTypeId: et.id, title: `End-term ${s.code}`, maxMarks: 100, weightage: 100, status: "OPEN", isDemo: true } });
  if (!(await prisma.facultySubjectAssignment.findFirst({ where: { facultyId: fac.id, subjectId: s.id, classGroupId: cls.id, endedAt: null } }))) await prisma.facultySubjectAssignment.create({ data: { facultyId: fac.id, subjectId: s.id, classGroupId: cls.id } });
}
console.log(JSON.stringify({ database: name, resultCadets: 3, assessments: 6 }));
await prisma.$disconnect();
