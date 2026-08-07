-- AlterTable
ALTER TABLE "CompanyPayrollFoundation" ADD COLUMN     "cppEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "cpp2Enabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "cppAgeExemption" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "eiEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "eiRateCategory" TEXT DEFAULT 'STANDARD',
ADD COLUMN     "eiOwnerFamilyExemption" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "remitterType" TEXT DEFAULT 'REGULAR',
ADD COLUMN     "autoRunEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "autoRunDaysBefore" INTEGER NOT NULL DEFAULT 2;
