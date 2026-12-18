-- Additive migration: structured laboratory / room capabilities for specialized practical compatibility.
ALTER TABLE "TeachingRequirement" ADD COLUMN "practicalCapabilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Room" ADD COLUMN "capabilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
