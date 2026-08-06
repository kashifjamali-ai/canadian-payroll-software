-- Additive payroll foundation: permanent number, snapshot, concurrency, completion
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "payrollNumber" TEXT;
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "approvedByUserId" TEXT;
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "snapshotJson" JSONB;

CREATE UNIQUE INDEX IF NOT EXISTS "PayRun_companyId_payrollNumber_key"
  ON "PayRun"("companyId", "payrollNumber");
