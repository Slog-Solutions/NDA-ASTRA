-- AlterTable
ALTER TABLE "Cadet" ADD COLUMN     "userId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Cadet_userId_key" ON "Cadet"("userId");

-- AddForeignKey
ALTER TABLE "Cadet" ADD CONSTRAINT "Cadet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

