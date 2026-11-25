-- CreateTable
CREATE TABLE "AllotmentRule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "semesterId" TEXT,
    "targetClassId" TEXT NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 100,
    "maxCapacity" INTEGER,
    "criteria" JSONB NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "authority" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedById" TEXT,
    "confirmedAt" TIMESTAMP(3),

    CONSTRAINT "AllotmentRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllotmentRun" (
    "id" TEXT NOT NULL,
    "academicYearId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "semesterId" TEXT,
    "state" TEXT NOT NULL DEFAULT 'PREVIEW',
    "plan" JSONB NOT NULL,
    "planHash" TEXT NOT NULL,
    "allConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "committedById" TEXT,
    "committedAt" TIMESTAMP(3),

    CONSTRAINT "AllotmentRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AllotmentRule_academicYearId_courseId_idx" ON "AllotmentRule"("academicYearId", "courseId");

-- CreateIndex
CREATE INDEX "AllotmentRun_academicYearId_courseId_state_idx" ON "AllotmentRun"("academicYearId", "courseId", "state");

