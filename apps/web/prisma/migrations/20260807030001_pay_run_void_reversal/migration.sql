-- AlterEnum
ALTER TYPE "PayRunKind" ADD VALUE 'REVERSAL';
ALTER TYPE "PayRunStatus" ADD VALUE 'REVERSED';

-- AlterTable
ALTER TABLE "PayRun" ADD COLUMN "voidReason" TEXT;
ALTER TABLE "PayRun" ADD COLUMN "voidedAt" TIMESTAMP(3);
ALTER TABLE "PayRun" ADD COLUMN "voidedByUserId" TEXT;
ALTER TABLE "PayRun" ADD COLUMN "reversesPayRunId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "PayRun_reversesPayRunId_key" ON "PayRun"("reversesPayRunId");

-- AddForeignKey
ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_reversesPayRunId_fkey" FOREIGN KEY ("reversesPayRunId") REFERENCES "PayRun"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
