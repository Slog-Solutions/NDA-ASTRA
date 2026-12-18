/**
 * Seeds an ISOLATED database with a realistic base academic structure for the teaching-planning end-to-end browser check:
 * one academic year/semester, 20 class groups, 6 subjects, a CONFIRMED curriculum, 16 faculty, one cadet per class, a published
 * examination for the first class, and three staff accounts. The teaching configuration itself (eligibility, workload, availability,
 * requirements, calendar, periods, rooms, allocation, timetable) is deliberately NOT seeded — the browser test performs it.
 *
 * REFUSES any database whose name does not end in _test / _ci / _claude_dev. Never run against nda_erms.
 *   E2E_PASSWORD=… DATABASE_URL=…/nda_erms_e2e_test tsx src/cli/seed-teaching-e2e.ts
 */
import { prisma } from "../db.js";
import { hashPassword } from "../security/password.js";
import { syncRbac } from "../services/rbac.js";

const name = /\/([^/?]+)(\?|$)/.exec(process.env.DATABASE_URL ?? "")?.[1] ?? "";
if (!/(_test|_ci|_claude_dev)$/.test(name)) { console.error(`Refusing to seed database "${name}": only *_test, *_ci or *_claude_dev databases are allowed.`); process.exit(1); }
const pw = process.env.E2E_PASSWORD;
if (!pw || pw.length < 12) { console.error("Set E2E_PASSWORD (12+ characters)."); process.exit(1); }

await syncRbac();
const mk = async (username: string, role: string, displayName: string) => {
  const r = await prisma.role.findUniqueOrThrow({ where: { code: role } });
  return prisma.user.upsert({ where: { username }, update: {}, create: { username, displayName, passwordHash: await hashPassword(pw), isDemo: true, status: "ACTIVE", roleAssignments: { create: [{ roleId: r.id }] } } });
};
await mk("e2e.super", "SUPER_ADMIN", "E2E Super Admin");
await mk("e2e.instadmin", "INSTRUCTOR_ADMIN", "E2E Instructor Admin");
await mk("e2e.resultadmin", "RESULT_ADMIN", "E2E Result Admin");

const year = await prisma.academicYear.upsert({ where: { label: "2031-32" }, update: {}, create: { label: "2031-32", startDate: new Date("2031-01-01"), endDate: new Date("2031-12-31"), isCurrent: true, isDemo: true } });
const sem = await prisma.semester.upsert({ where: { academicYearId_number: { academicYearId: year.id, number: 1 } }, update: {}, create: { academicYearId: year.id, number: 1, label: "Semester I", isDemo: true } });
const stream = await prisma.academicStream.upsert({ where: { code: "E2E-ST" }, update: {}, create: { code: "E2E-ST", name: "E2E Stream", isDemo: true } });
const course = await prisma.academyCourse.upsert({ where: { code: "E2E-CRS" }, update: {}, create: { code: "E2E-CRS", name: "E2E Course", streamId: stream.id, isDemo: true } });
const subjectNames = ["Mathematics I", "Physics", "Chemistry", "English", "Computer Science", "Engineering Workshop"];
const subjects = [];
for (let i = 0; i < subjectNames.length; i++) subjects.push(await prisma.subject.upsert({ where: { code: `E2E-S${i + 1}` }, update: {}, create: { code: `E2E-S${i + 1}`, name: subjectNames[i]!, isDemo: true } }));
const cur = await prisma.curriculumVersion.upsert({ where: { streamId_version: { streamId: stream.id, version: 1 } }, update: {}, create: { streamId: stream.id, version: 1, label: "E2E curriculum", status: "CONFIRMED", confirmedAt: new Date() } });
for (const s of subjects) await prisma.curriculumSubject.upsert({ where: { curriculumId_semesterId_subjectId: { curriculumId: cur.id, semesterId: sem.id, subjectId: s.id } }, update: {}, create: { curriculumId: cur.id, semesterId: sem.id, subjectId: s.id, credits: 3 } });
const classes = [];
for (let i = 1; i <= 20; i++) classes.push(await prisma.classGroup.upsert({ where: { code: `E2E-${String(i).padStart(2, "0")}` }, update: {}, create: { code: `E2E-${String(i).padStart(2, "0")}`, name: `Class ${i}`, courseId: course.id, semesterId: sem.id, isDemo: true } }));
const first = ["Arjun", "Vikram", "Rohan", "Karan", "Aditya", "Nikhil", "Sameer", "Rahul", "Ankit", "Manish", "Deepak", "Suresh", "Pradeep", "Ajay", "Vijay", "Sanjay"];
const last = ["Sharma", "Verma", "Singh", "Patil", "Kulkarni", "Deshmukh", "Joshi", "Nair", "Reddy", "Iyer", "Gupta", "Mehta", "Rao", "Menon", "Bose", "Kapoor"];
for (let i = 0; i < 16; i++) await prisma.faculty.upsert({ where: { employeeNo: `E2E-F${String(i + 1).padStart(2, "0")}` }, update: {}, create: { employeeNo: `E2E-F${String(i + 1).padStart(2, "0")}`, fullName: `${first[i]} ${last[i]}`, rank: i % 3 === 0 ? "Professor" : "Lecturer", isDemo: true } });
for (let i = 0; i < 20; i++) {
  const c = await prisma.cadet.upsert({ where: { academyNumber: `E2E-C${String(i + 1).padStart(3, "0")}` }, update: {}, create: { academyNumber: `E2E-C${String(i + 1).padStart(3, "0")}`, fullName: `Cadet ${first[i % 16]} ${last[(i + 5) % 16]}`, dateOfBirth: new Date("2008-03-09T00:00:00Z"), courseId: course.id, isDemo: true } });
  if (!(await prisma.cadetClassAllocation.findFirst({ where: { cadetId: c.id, toDate: null } }))) await prisma.cadetClassAllocation.create({ data: { cadetId: c.id, classGroupId: classes[i]!.id, academicYearId: year.id } });
}
const et = await prisma.examinationType.upsert({ where: { code: "E2E-MID" }, update: {}, create: { code: "E2E-MID", name: "Mid-term", isDemo: true } });
if (!(await prisma.examinationSchedule.findFirst({ where: { title: "Mid-term Mathematics I" } }))) await prisma.examinationSchedule.create({ data: { examTypeId: et.id, semesterId: sem.id, classGroupId: classes[0]!.id, subjectId: subjects[0]!.id, title: "Mid-term Mathematics I", startsAt: new Date("2031-03-10T09:00:00"), endsAt: new Date("2031-03-10T12:00:00"), venue: "Examination Hall 1", published: true, publishedAt: new Date() } });
console.log(JSON.stringify({ database: name, classes: classes.length, subjects: subjects.length, faculty: 16, cadets: 20 }));
await prisma.$disconnect();
