-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.



-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.



-- AlterTable
ALTER TABLE "AbsenteeRecord" ADD COLUMN     "resolutionNote" TEXT,
ADD COLUMN     "resolutionStatus" TEXT NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "resolvedAt" TIMESTAMP(3),
ADD COLUMN     "resolvedById" TEXT,
ADD COLUMN     "treatmentCode" TEXT;

-- AlterTable
ALTER TABLE "Assessment" ADD COLUMN     "category" TEXT,
ADD COLUMN     "policyVersionId" TEXT,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "ExaminationSchedule" ADD COLUMN     "assessmentId" TEXT,
ADD COLUMN     "classGroupId" TEXT,
ADD COLUMN     "published" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "publishedById" TEXT,
ADD COLUMN     "subjectId" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "GradeBand" ADD COLUMN     "maxPercent" DECIMAL(6,2);

-- AlterTable
ALTER TABLE "MarksLock" ADD COLUMN     "academicYearId" TEXT,
ADD COLUMN     "approvalRef" TEXT,
ADD COLUMN     "courseId" TEXT,
ADD COLUMN     "semesterId" TEXT,
ADD COLUMN     "unlockApprovalRef" TEXT;

-- AlterTable
ALTER TABLE "PolicyVersion" ADD COLUMN     "effectiveFrom" TIMESTAMP(3),
ADD COLUMN     "effectiveTo" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ResultCompilationRun" ADD COLUMN     "blockingCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "error" TEXT,
ADD COLUMN     "progressPct" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "scopeKey" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "stage" TEXT,
ADD COLUMN     "supersedesRunId" TEXT,
ADD COLUMN     "validationReport" JSONB,
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "warningCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "SubjectResult" ADD COLUMN     "explanation" JSONB,
ADD COLUMN     "policyVersionId" TEXT;

-- CreateTable
CREATE TABLE "AssessmentAmendment" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "fromVersion" INTEGER NOT NULL,
    "toVersion" INTEGER NOT NULL,
    "before" JSONB NOT NULL,
    "after" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "amendedById" TEXT NOT NULL,
    "amendedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssessmentAmendment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MarksAuditLog" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "assessmentId" TEXT,
    "cadetId" TEXT,
    "marksEntryId" TEXT,
    "previousMarks" DECIMAL(6,2),
    "newMarks" DECIMAL(6,2),
    "previousFlags" TEXT,
    "newFlags" TEXT,
    "actorId" TEXT,
    "actorUsername" TEXT,
    "actorRoles" TEXT,
    "authContext" TEXT,
    "reason" TEXT,
    "approvalRef" TEXT,
    "lockContext" TEXT,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "prevHash" TEXT NOT NULL,
    "hash" TEXT NOT NULL,

    CONSTRAINT "MarksAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GradingPolicyAssignment" (
    "id" TEXT NOT NULL,
    "policyVersionId" TEXT NOT NULL,
    "subjectId" TEXT,
    "streamId" TEXT,
    "semesterId" TEXT,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GradingPolicyAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResultStateTransition" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "fromState" "CompilationState" NOT NULL,
    "toState" "CompilationState" NOT NULL,
    "actorId" TEXT,
    "reason" TEXT,
    "approvalRef" TEXT,
    "resultVersion" INTEGER NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResultStateTransition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssessmentAmendment_assessmentId_idx" ON "AssessmentAmendment"("assessmentId");

-- CreateIndex
CREATE INDEX "MarksAuditLog_assessmentId_at_idx" ON "MarksAuditLog"("assessmentId", "at");

-- CreateIndex
CREATE INDEX "MarksAuditLog_cadetId_at_idx" ON "MarksAuditLog"("cadetId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "MarksAuditLog_scopeKey_seq_key" ON "MarksAuditLog"("scopeKey", "seq");

-- CreateIndex
CREATE INDEX "GradingPolicyAssignment_subjectId_active_idx" ON "GradingPolicyAssignment"("subjectId", "active");

-- CreateIndex
CREATE INDEX "ResultStateTransition_runId_at_idx" ON "ResultStateTransition"("runId", "at");

-- CreateIndex
CREATE INDEX "ResultCompilationRun_scopeKey_version_idx" ON "ResultCompilationRun"("scopeKey", "version");

-- AddForeignKey
ALTER TABLE "ExaminationSchedule" ADD CONSTRAINT "ExaminationSchedule_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExaminationSchedule" ADD CONSTRAINT "ExaminationSchedule_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExaminationSchedule" ADD CONSTRAINT "ExaminationSchedule_classGroupId_fkey" FOREIGN KEY ("classGroupId") REFERENCES "ClassGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_policyVersionId_fkey" FOREIGN KEY ("policyVersionId") REFERENCES "PolicyVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAmendment" ADD CONSTRAINT "AssessmentAmendment_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GradingPolicyAssignment" ADD CONSTRAINT "GradingPolicyAssignment_policyVersionId_fkey" FOREIGN KEY ("policyVersionId") REFERENCES "PolicyVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GradingPolicyAssignment" ADD CONSTRAINT "GradingPolicyAssignment_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultStateTransition" ADD CONSTRAINT "ResultStateTransition_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ResultCompilationRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── Data migration: legacy result states → Phase 2 lifecycle ─────────────────────────
-- (PRELIMINARY/MODERATED/VALIDATED/LOCKED/SUBMITTED/DRAFT_MARKS remain in the enum for history but are no longer used)
UPDATE "ResultCompilationRun" SET "state" = 'COMPILED' WHERE "state" = 'PRELIMINARY';
UPDATE "ResultCompilationRun" SET "state" = 'UNDER_REVIEW' WHERE "state" = 'MODERATED';
UPDATE "ResultCompilationRun" SET "scopeKey" = COALESCE("classGroupId", '') || ':' || COALESCE("semesterId", '') WHERE "scopeKey" = '';

-- ── Append-only protection (defence in depth: even a compromised app role cannot rewrite history) ──
CREATE OR REPLACE FUNCTION nda_forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not permitted', TG_TABLE_NAME, TG_OP USING ERRCODE = '42501';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AuditEvent_append_only" BEFORE UPDATE OR DELETE ON "AuditEvent"
  FOR EACH ROW EXECUTE FUNCTION nda_forbid_mutation();
CREATE TRIGGER "MarksAuditLog_append_only" BEFORE UPDATE OR DELETE ON "MarksAuditLog"
  FOR EACH ROW EXECUTE FUNCTION nda_forbid_mutation();
CREATE TRIGGER "ResultStateTransition_append_only" BEFORE UPDATE OR DELETE ON "ResultStateTransition"
  FOR EACH ROW EXECUTE FUNCTION nda_forbid_mutation();
CREATE TRIGGER "AssessmentAmendment_append_only" BEFORE UPDATE OR DELETE ON "AssessmentAmendment"
  FOR EACH ROW EXECUTE FUNCTION nda_forbid_mutation();
