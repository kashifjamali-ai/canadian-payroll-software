-- CreateEnum
CREATE TYPE "ContractorStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "Contractor" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "contractorNumber" TEXT NOT NULL,
    "legalName" TEXT NOT NULL,
    "operatingName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "businessNumber" TEXT,
    "sinLast3" TEXT,
    "addressLine1" TEXT,
    "city" TEXT,
    "provinceCode" TEXT,
    "postalCode" TEXT,
    "paymentTerms" TEXT,
    "defaultRate" DECIMAL(12,4),
    "rateUnit" TEXT,
    "notes" TEXT,
    "status" "ContractorStatus" NOT NULL DEFAULT 'ACTIVE',
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contractor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractorPayment" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "paidOn" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "description" TEXT,
    "invoiceRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractorPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedCustomReport" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "name" TEXT NOT NULL,
    "baseReportType" TEXT NOT NULL,
    "scopeJson" JSONB NOT NULL,
    "columnsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedCustomReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Contractor_companyId_status_idx" ON "Contractor"("companyId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Contractor_companyId_contractorNumber_key" ON "Contractor"("companyId", "contractorNumber");

-- CreateIndex
CREATE INDEX "ContractorPayment_companyId_taxYear_idx" ON "ContractorPayment"("companyId", "taxYear");

-- CreateIndex
CREATE INDEX "ContractorPayment_contractorId_paidOn_idx" ON "ContractorPayment"("contractorId", "paidOn");

-- CreateIndex
CREATE INDEX "SavedCustomReport_companyId_idx" ON "SavedCustomReport"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedCustomReport_companyId_name_key" ON "SavedCustomReport"("companyId", "name");

-- AddForeignKey
ALTER TABLE "Contractor" ADD CONSTRAINT "Contractor_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorPayment" ADD CONSTRAINT "ContractorPayment_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedCustomReport" ADD CONSTRAINT "SavedCustomReport_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
