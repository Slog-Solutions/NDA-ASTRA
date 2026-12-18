-- Additive: a cadet session is unlocked for result viewing only after redeeming a result access key.
ALTER TABLE "Session" ADD COLUMN "resultsUnlockedAt" TIMESTAMP(3);
