-- CreateTable
CREATE TABLE "ModerationAdjustment" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "cadetId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "originalPercent" DECIMAL(6,2),
    "originalGrade" TEXT,
    "originalGradePoint" DECIMAL(4,2),
    "proposedPercent" DECIMAL(6,2) NOT NULL,
    "appliedGrade" TEXT,
    "appliedGradePoint" DECIMAL(4,2),
    "reason" TEXT NOT NULL,
    "policyRef" TEXT NOT NULL DEFAULT 'UNCONFIGURED',
    "status" TEXT NOT NULL DEFAULT 'PROPOSED',
    "proposedById" TEXT NOT NULL,
    "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "ModerationAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvisoryReview" (
    "id" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "title" TEXT NOT NULL,
    "reviewers" JSONB NOT NULL DEFAULT '[]',
    "outcome" TEXT,
    "authorityRef" TEXT,
    "openedById" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "attachments" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "AdvisoryReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdvisoryReviewDecision" (
    "id" TEXT NOT NULL,
    "reviewId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stance" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdvisoryReviewDecision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResultAmendment" (
    "id" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "cadetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "requestedById" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decisionNote" TEXT,
    "appliedPublicationId" TEXT,
    "appliedAt" TIMESTAMP(3),

    CONSTRAINT "ResultAmendment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResultAccessCode" (
    "id" TEXT NOT NULL,
    "cadetId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "ResultAccessCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResultAccessAttempt" (
    "id" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "academyNumberHash" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResultAccessAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CadetDossierSnapshot" (
    "id" TEXT NOT NULL,
    "cadetId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "builtById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CadetDossierSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListGenerationRun" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "policy" JSONB NOT NULL,
    "entries" JSONB NOT NULL,
    "sha256" TEXT NOT NULL,
    "generatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListGenerationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnexureFile" (
    "id" TEXT NOT NULL,
    "groupKey" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "cadetId" TEXT,
    "runId" TEXT,
    "originalName" TEXT NOT NULL,
    "storedName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnexureFile_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ModerationAdjustment_runId_idx" ON "ModerationAdjustment"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "ModerationAdjustment_requestId_cadetId_subjectId_key" ON "ModerationAdjustment"("requestId", "cadetId", "subjectId");

-- CreateIndex
CREATE INDEX "AdvisoryReview_runId_idx" ON "AdvisoryReview"("runId");

-- CreateIndex
CREATE INDEX "AdvisoryReviewDecision_reviewId_idx" ON "AdvisoryReviewDecision"("reviewId");

-- CreateIndex
CREATE INDEX "ResultAmendment_publicationId_idx" ON "ResultAmendment"("publicationId");

-- CreateIndex
CREATE UNIQUE INDEX "ResultAccessCode_codeHash_key" ON "ResultAccessCode"("codeHash");

-- CreateIndex
CREATE INDEX "ResultAccessCode_cadetId_idx" ON "ResultAccessCode"("cadetId");

-- CreateIndex
CREATE INDEX "ResultAccessAttempt_ipHash_at_idx" ON "ResultAccessAttempt"("ipHash", "at");

-- CreateIndex
CREATE INDEX "ResultAccessAttempt_academyNumberHash_at_idx" ON "ResultAccessAttempt"("academyNumberHash", "at");

-- CreateIndex
CREATE UNIQUE INDEX "CadetDossierSnapshot_cadetId_version_key" ON "CadetDossierSnapshot"("cadetId", "version");

-- CreateIndex
CREATE INDEX "ListGenerationRun_kind_runId_idx" ON "ListGenerationRun"("kind", "runId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnexureFile_storedName_key" ON "AnnexureFile"("storedName");

-- CreateIndex
CREATE INDEX "AnnexureFile_cadetId_idx" ON "AnnexureFile"("cadetId");

-- CreateIndex
CREATE INDEX "AnnexureFile_runId_idx" ON "AnnexureFile"("runId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnexureFile_groupKey_version_key" ON "AnnexureFile"("groupKey", "version");

-- AddForeignKey
ALTER TABLE "AdvisoryReviewDecision" ADD CONSTRAINT "AdvisoryReviewDecision_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "AdvisoryReview"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

