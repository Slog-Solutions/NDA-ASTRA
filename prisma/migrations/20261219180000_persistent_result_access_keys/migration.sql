-- Persistent / reusable result access keys. Additive and data-preserving:
-- existing rows keep their meaning (mode defaults to SINGLE_USE, usedAt/revokedAt/expiresAt untouched).
ALTER TABLE "ResultAccessCode" ALTER COLUMN "expiresAt" DROP NOT NULL;
ALTER TABLE "ResultAccessCode" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'SINGLE_USE';
ALTER TABLE "ResultAccessCode" ADD COLUMN "lastVerifiedAt" TIMESTAMP(3);
ALTER TABLE "ResultAccessCode" ADD COLUMN "useCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ResultAccessCode" ADD COLUMN "revokedById" TEXT;
ALTER TABLE "ResultAccessCode" ADD COLUMN "revokedReason" TEXT;
ALTER TABLE "ResultAccessCode" ADD COLUMN "supersededById" TEXT;
ALTER TABLE "Session" ADD COLUMN "resultsUnlockKeyId" TEXT;
-- historical redemptions count as one use (the genuine redemption time is preserved in usedAt)
UPDATE "ResultAccessCode" SET "useCount" = 1, "lastVerifiedAt" = "usedAt" WHERE "usedAt" IS NOT NULL;
