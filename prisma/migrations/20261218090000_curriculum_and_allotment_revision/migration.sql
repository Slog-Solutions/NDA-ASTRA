-- Additive only: nullable / defaulted columns, one self-referencing FK. No data is changed or removed.
ALTER TABLE "CurriculumVersion"
  ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "createdById" TEXT,
  ADD COLUMN "revisedFromId" TEXT,
  ADD COLUMN "revisionReason" TEXT,
  ADD COLUMN "confirmedAt" TIMESTAMP(3),
  ADD COLUMN "confirmedById" TEXT,
  ADD COLUMN "confirmReason" TEXT;
ALTER TABLE "CurriculumVersion"
  ADD CONSTRAINT "CurriculumVersion_revisedFromId_fkey" FOREIGN KEY ("revisedFromId") REFERENCES "CurriculumVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AllotmentRule"
  ADD COLUMN "revisedFromId" TEXT,
  ADD COLUMN "revisionReason" TEXT,
  ADD COLUMN "retiredAt" TIMESTAMP(3),
  ADD COLUMN "retiredReason" TEXT;
