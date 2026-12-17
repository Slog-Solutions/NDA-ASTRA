-- Forward-only: adds nullable/defaulted columns, no data change.
ALTER TABLE "ModerationAdjustment" ADD COLUMN "appliedById" TEXT, ADD COLUMN "decisionNote" TEXT, ADD COLUMN "annexureIds" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "ResultCorrectionRequest" ADD COLUMN "originalValues" JSONB, ADD COLUMN "proposedChange" JSONB, ADD COLUMN "annexureIds" JSONB NOT NULL DEFAULT '[]', ADD COLUMN "decidedById" TEXT, ADD COLUMN "decidedAt" TIMESTAMP(3), ADD COLUMN "decisionNote" TEXT, ADD COLUMN "appliedPublicationId" TEXT, ADD COLUMN "appliedById" TEXT, ADD COLUMN "appliedAt" TIMESTAMP(3);
