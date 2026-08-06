-- Employee foundation expansion (additive)
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "dateOfBirth" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "sinCiphertext" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "sinLast3" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "sinHash" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "isDraft" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "wizardStep" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "department" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "workLocation" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "managerName" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "defaultRegularHours" DECIMAL(8,2);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "overtimeEligible" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "overtimeMultiplier" DECIMAL(6,3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "perMileRate" DECIMAL(12,4);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "pieceUnitLabel" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "commissionDescription" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "basePayAmount" DECIMAL(12,2);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "payFrequency" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "payrollGroup" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "payrollActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "originalHireDate" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "rehireDate" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "vacationOpeningBalance" DECIMAL(10,2);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "vacationAccrualBasis" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "vacationAnniversaryDate" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "vacationCarryForward" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);

-- Existing employees are not drafts
UPDATE "Employee" SET "isDraft" = false, "status" = CASE WHEN "status"::text = 'ONBOARDING' THEN 'ACTIVE'::"EmployeeStatus" ELSE "status" END WHERE "isDraft" = true AND "firstName" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "Employee_companyId_isDraft_idx" ON "Employee"("companyId", "isDraft");

ALTER TABLE "EmployeeBanking" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT;
ALTER TABLE "EmployeeBanking" ADD COLUMN IF NOT EXISTS "accountType" TEXT;

ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "residenceProvinceCode" TEXT;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "employmentProvinceCode" TEXT;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "cppExempt" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "eiExempt" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "incomeTaxExempt" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "EmployeeTaxProfile" ADD COLUMN IF NOT EXISTS "otherElectionsJson" JSONB;

ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "miles" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "salaryPeriodAmount" DECIMAL(12,2);
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "expenseReimbursement" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "otherIncome" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "deductionAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "PayrollItem" ADD COLUMN IF NOT EXISTS "benefitAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "EmployeeEarningComponent" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "payType" "PayType" NOT NULL,
    "label" TEXT,
    "rate" DECIMAL(12,4),
    "amount" DECIMAL(12,2),
    "unitLabel" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeeEarningComponent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "EmployeeEarningComponent_employeeId_idx" ON "EmployeeEarningComponent"("employeeId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EmployeeEarningComponent_employeeId_fkey') THEN
    ALTER TABLE "EmployeeEarningComponent" ADD CONSTRAINT "EmployeeEarningComponent_employeeId_fkey"
      FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "EmployeeNote" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "authorId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeeNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "EmployeeNote_employeeId_createdAt_idx" ON "EmployeeNote"("employeeId", "createdAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'EmployeeNote_employeeId_fkey') THEN
    ALTER TABLE "EmployeeNote" ADD CONSTRAINT "EmployeeNote_employeeId_fkey"
      FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "SensitiveFieldAccessLog" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT,
    "companyId" TEXT,
    "actorUserId" TEXT,
    "field" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SensitiveFieldAccessLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SensitiveFieldAccessLog_employeeId_createdAt_idx" ON "SensitiveFieldAccessLog"("employeeId", "createdAt");
CREATE INDEX IF NOT EXISTS "SensitiveFieldAccessLog_actorUserId_createdAt_idx" ON "SensitiveFieldAccessLog"("actorUserId", "createdAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SensitiveFieldAccessLog_employeeId_fkey') THEN
    ALTER TABLE "SensitiveFieldAccessLog" ADD CONSTRAINT "SensitiveFieldAccessLog_employeeId_fkey"
      FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
