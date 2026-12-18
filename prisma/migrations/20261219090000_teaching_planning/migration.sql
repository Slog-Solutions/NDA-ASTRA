-- CreateEnum
CREATE TYPE "PlanState" AS ENUM ('PREVIEW', 'COMMITTED', 'DISCARDED', 'STALE');

-- AlterTable
ALTER TABLE "FacultySubjectAssignment" ADD COLUMN     "allocationRunId" TEXT,
ADD COLUMN     "covers" TEXT NOT NULL DEFAULT 'BOTH',
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'MANUAL';

-- CreateTable
CREATE TABLE "FacultySubjectEligibility" (
    "id" TEXT NOT NULL,
    "facultyId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "canTheory" BOOLEAN NOT NULL DEFAULT true,
    "canPractical" BOOLEAN NOT NULL DEFAULT false,
    "preference" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FacultySubjectEligibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacultyWorkloadProfile" (
    "facultyId" TEXT NOT NULL,
    "maxClassGroups" INTEGER,
    "maxDailyPeriods" INTEGER,
    "maxWeeklyPeriods" INTEGER,
    "targetWeeklyPeriods" INTEGER,
    "otherResponsibilityPeriods" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FacultyWorkloadProfile_pkey" PRIMARY KEY ("facultyId")
);

-- CreateTable
CREATE TABLE "FacultyUnavailability" (
    "id" TEXT NOT NULL,
    "facultyId" TEXT NOT NULL,
    "dayOfWeek" INTEGER,
    "periodNo" INTEGER,
    "fromDate" TIMESTAMP(3),
    "toDate" TIMESTAMP(3),
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FacultyUnavailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeachingRequirement" (
    "id" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "theorySessions" INTEGER NOT NULL DEFAULT 0,
    "practicalSessions" INTEGER NOT NULL DEFAULT 0,
    "theoryPeriods" INTEGER NOT NULL DEFAULT 1,
    "practicalPeriods" INTEGER NOT NULL DEFAULT 2,
    "roomType" TEXT NOT NULL DEFAULT 'CLASSROOM',
    "practicalRoomType" TEXT NOT NULL DEFAULT 'LABORATORY',
    "classSize" INTEGER,
    "mandatory" BOOLEAN NOT NULL DEFAULT true,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeachingRequirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FacultyAllocationRun" (
    "id" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "state" "PlanState" NOT NULL DEFAULT 'PREVIEW',
    "params" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "inputHash" TEXT NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "committedById" TEXT,
    "committedAt" TIMESTAMP(3),

    CONSTRAINT "FacultyAllocationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeachingPeriod" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "isBreak" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TeachingPeriod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Holiday" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Holiday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Room" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roomType" TEXT NOT NULL DEFAULT 'CLASSROOM',
    "capacity" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Room_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Timetable" (
    "id" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "params" JSONB,
    "report" JSONB,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "supersedesId" TEXT,
    "revisionNote" TEXT,

    CONSTRAINT "Timetable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TimetableSession" (
    "id" TEXT NOT NULL,
    "timetableId" TEXT NOT NULL,
    "classGroupId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "facultyId" TEXT NOT NULL,
    "roomId" TEXT,
    "dayOfWeek" INTEGER NOT NULL,
    "startPeriod" INTEGER NOT NULL,
    "periods" INTEGER NOT NULL DEFAULT 1,
    "kind" TEXT NOT NULL DEFAULT 'THEORY',
    "locked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TimetableSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FacultySubjectEligibility_subjectId_active_idx" ON "FacultySubjectEligibility"("subjectId", "active");

-- CreateIndex
CREATE UNIQUE INDEX "FacultySubjectEligibility_facultyId_subjectId_key" ON "FacultySubjectEligibility"("facultyId", "subjectId");

-- CreateIndex
CREATE INDEX "FacultyUnavailability_facultyId_idx" ON "FacultyUnavailability"("facultyId");

-- CreateIndex
CREATE INDEX "TeachingRequirement_semesterId_idx" ON "TeachingRequirement"("semesterId");

-- CreateIndex
CREATE UNIQUE INDEX "TeachingRequirement_semesterId_classGroupId_subjectId_key" ON "TeachingRequirement"("semesterId", "classGroupId", "subjectId");

-- CreateIndex
CREATE INDEX "FacultyAllocationRun_semesterId_createdAt_idx" ON "FacultyAllocationRun"("semesterId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "TeachingPeriod_number_key" ON "TeachingPeriod"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Holiday_date_key" ON "Holiday"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Room_code_key" ON "Room"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Timetable_semesterId_version_key" ON "Timetable"("semesterId", "version");

-- CreateIndex
CREATE INDEX "TimetableSession_timetableId_classGroupId_idx" ON "TimetableSession"("timetableId", "classGroupId");

-- CreateIndex
CREATE INDEX "TimetableSession_timetableId_facultyId_idx" ON "TimetableSession"("timetableId", "facultyId");

-- CreateIndex
CREATE INDEX "TimetableSession_timetableId_roomId_idx" ON "TimetableSession"("timetableId", "roomId");

-- AddForeignKey
ALTER TABLE "TimetableSession" ADD CONSTRAINT "TimetableSession_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "Timetable"("id") ON DELETE CASCADE ON UPDATE CASCADE;

