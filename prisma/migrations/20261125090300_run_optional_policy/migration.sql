-- DropForeignKey
ALTER TABLE "ResultCompilationRun" DROP CONSTRAINT "ResultCompilationRun_policyVersionId_fkey";

-- AlterTable
ALTER TABLE "ResultCompilationRun" ADD COLUMN     "allPoliciesConfirmed" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "policyVersionId" DROP NOT NULL,
ALTER COLUMN "state" SET DEFAULT 'COMPILED';

-- AddForeignKey
ALTER TABLE "ResultCompilationRun" ADD CONSTRAINT "ResultCompilationRun_policyVersionId_fkey" FOREIGN KEY ("policyVersionId") REFERENCES "PolicyVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

