-- Additive payroll foundation + employee structure

ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "gstHstNumber" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "wcbNumber" TEXT;

CREATE TYPE "EmployeeStatus" AS ENUM ('ONBOARDING', 'ACTIVE', 'INACTIVE', 'TERMINATED');
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'SEASONAL', 'CONTRACT');
CREATE TYPE "PayType" AS ENUM ('HOURLY', 'SALARY');
CREATE TYPE "PayPeriodStatus" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "PayRunStatus" AS ENUM ('DRAFT', 'HOURS_ENTRY', 'PREVIEW', 'APPROVED', 'PROCESSING', 'PAID', 'VOID');

CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeNumber" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "preferredName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'ONBOARDING',
    "positionTitle" TEXT,
    "employmentType" "EmploymentType" NOT NULL DEFAULT 'FULL_TIME',
    "payType" "PayType" NOT NULL DEFAULT 'HOURLY',
    "hourlyRate" DECIMAL(12,4),
    "salaryAmount" DECIMAL(12,2),
    "hireDate" TIMESTAMP(3),
    "terminationDate" TIMESTAMP(3),
    "lastPayrollDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Employee_companyId_employeeNumber_key" ON "Employee"("companyId", "employeeNumber");
CREATE INDEX "Employee_companyId_status_idx" ON "Employee"("companyId", "status");
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Employment" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "positionTitle" TEXT,
    "employmentType" "EmploymentType" NOT NULL,
    "payType" "PayType" NOT NULL,
    "hourlyRate" DECIMAL(12,4),
    "salaryAmount" DECIMAL(12,2),
    "provinceCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Employment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Employment_employeeId_effectiveFrom_idx" ON "Employment"("employeeId", "effectiveFrom");
ALTER TABLE "Employment" ADD CONSTRAINT "Employment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EmployeeBanking" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "institutionNumber" TEXT,
    "transitNumber" TEXT,
    "accountNumberMasked" TEXT,
    "accountCiphertext" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeeBanking_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmployeeBanking_employeeId_key" ON "EmployeeBanking"("employeeId");
ALTER TABLE "EmployeeBanking" ADD CONSTRAINT "EmployeeBanking_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EmployeeTaxProfile" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "sinMasked" TEXT,
    "federalTD1Json" JSONB,
    "provincialTD1Json" JSONB,
    "taxProvinceCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EmployeeTaxProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EmployeeTaxProfile_employeeId_key" ON "EmployeeTaxProfile"("employeeId");
ALTER TABLE "EmployeeTaxProfile" ADD CONSTRAINT "EmployeeTaxProfile_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PayPeriod" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "payDate" TIMESTAMP(3) NOT NULL,
    "status" "PayPeriodStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PayPeriod_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PayPeriod_companyId_startDate_idx" ON "PayPeriod"("companyId", "startDate");
ALTER TABLE "PayPeriod" ADD CONSTRAINT "PayPeriod_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PayRun" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "payPeriodId" TEXT NOT NULL,
    "status" "PayRunStatus" NOT NULL DEFAULT 'DRAFT',
    "employeeCount" INTEGER NOT NULL DEFAULT 0,
    "totalGross" DECIMAL(14,2),
    "totalNet" DECIMAL(14,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    CONSTRAINT "PayRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PayRun_companyId_status_idx" ON "PayRun"("companyId", "status");
CREATE INDEX "PayRun_payPeriodId_idx" ON "PayRun"("payPeriodId");
ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayRun" ADD CONSTRAINT "PayRun_payPeriodId_fkey" FOREIGN KEY ("payPeriodId") REFERENCES "PayPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PayrollItem" (
    "id" TEXT NOT NULL,
    "payRunId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "hourlyRate" DECIMAL(12,4),
    "regularHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "overtimeHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "vacationHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "statHolidayHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sickHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "bonusAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "commissionAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "grossPreview" DECIMAL(14,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PayrollItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PayrollItem_payRunId_employeeId_key" ON "PayrollItem"("payRunId", "employeeId");
CREATE INDEX "PayrollItem_employeeId_idx" ON "PayrollItem"("employeeId");
ALTER TABLE "PayrollItem" ADD CONSTRAINT "PayrollItem_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollItem" ADD CONSTRAINT "PayrollItem_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PayStatement" (
    "id" TEXT NOT NULL,
    "payRunId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "grossPay" DECIMAL(14,2),
    "netPay" DECIMAL(14,2),
    "issuedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PayStatement_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PayStatement_payRunId_employeeId_key" ON "PayStatement"("payRunId", "employeeId");
ALTER TABLE "PayStatement" ADD CONSTRAINT "PayStatement_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayStatement" ADD CONSTRAINT "PayStatement_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "PayrollHistory" (
    "id" TEXT NOT NULL,
    "payRunId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayrollHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PayrollHistory_payRunId_createdAt_idx" ON "PayrollHistory"("payRunId", "createdAt");
ALTER TABLE "PayrollHistory" ADD CONSTRAINT "PayrollHistory_payRunId_fkey" FOREIGN KEY ("payRunId") REFERENCES "PayRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CraFiling" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "filingType" TEXT NOT NULL,
    "periodLabel" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CraFiling_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CraFiling_companyId_dueDate_idx" ON "CraFiling"("companyId", "dueDate");
ALTER TABLE "CraFiling" ADD CONSTRAINT "CraFiling_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VacationBalance" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "calendarYear" INTEGER NOT NULL,
    "accruedHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "usedHours" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VacationBalance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VacationBalance_employeeId_calendarYear_key" ON "VacationBalance"("employeeId", "calendarYear");
ALTER TABLE "VacationBalance" ADD CONSTRAINT "VacationBalance_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "YearToDateTotal" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "calendarYear" INTEGER NOT NULL,
    "grossPay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cpp" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "ei" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "federalTax" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "provincialTax" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPay" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "YearToDateTotal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "YearToDateTotal_employeeId_calendarYear_key" ON "YearToDateTotal"("employeeId", "calendarYear");
ALTER TABLE "YearToDateTotal" ADD CONSTRAINT "YearToDateTotal_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
