-- Company branding
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "brandColor" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "emailSignature" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "pdfBrandingEnabled" BOOLEAN NOT NULL DEFAULT true;

-- Employee profile expansions
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "addressLine1" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "addressLine2" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "provinceCode" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "commissionRate" DECIMAL(8,4);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "pieceRate" DECIMAL(12,4);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "emergencyContactName" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "emergencyContactPhone" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "emergencyContactRelation" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "vacationPercent" DECIMAL(6,3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "vacationPayMethod" TEXT;

ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "federalTD1ClaimCents" INTEGER;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "provincialTD1ClaimCents" INTEGER;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "taxYear" INTEGER;

ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "kind" "NotificationKind" NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "href" TEXT;
CREATE INDEX IF NOT EXISTS "Notification_userId_readAt_idx" ON "Notification"("userId", "readAt");

ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "kind" "PayRunKind" NOT NULL DEFAULT 'REGULAR';
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "taxYear" INTEGER;
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "mockNetFactor" DECIMAL(6,4);
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "validatedAt" TIMESTAMP(3);
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "previewedAt" TIMESTAMP(3);
ALTER TABLE "PayRun" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);

ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "payType" "PayType";
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "salaryAmount" DECIMAL(12,2);
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "pieceRate" DECIMAL(12,4);
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "pieceUnits" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "vacationPayout" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "netPreview" DECIMAL(14,2);

ALTER TABLE "YearToDateTotal" ADD COLUMN IF NOT EXISTS "provinceCode" TEXT;

CREATE TABLE IF NOT EXISTS "EmployeeDocument" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "storagePath" TEXT,
    "notes" TEXT,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "EmployeeDocument_employeeId_uploadedAt_idx" ON "EmployeeDocument"("employeeId", "uploadedAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EmployeeDocument_employeeId_fkey') THEN
    ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_employeeId_fkey"
      FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "PayrollAdjustment" (
    "id" TEXT NOT NULL,
    "payRunId" TEXT NOT NULL,
    "employeeId" TEXT,
    "kind" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "taxYear" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayrollAdjustment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PayrollAdjustment_payRunId_idx" ON "PayrollAdjustment"("payRunId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PayrollAdjustment_payRunId_fkey') THEN
    ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_payRunId_fkey"
      FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "TaxYearConfig" (
    "id" TEXT NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TaxYearConfig_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TaxYearConfig_taxYear_key" ON "TaxYearConfig"("taxYear");

INSERT INTO "TaxYearConfig" ("id", "taxYear", "label", "effectiveFrom", "updatedAt")
VALUES
  ('taxyear2025', 2025, 'CRA Tax Year 2025', TIMESTAMP '2025-01-01', CURRENT_TIMESTAMP),
  ('taxyear2026', 2026, 'CRA Tax Year 2026', TIMESTAMP '2026-01-01', CURRENT_TIMESTAMP)
ON CONFLICT ("taxYear") DO NOTHING;
