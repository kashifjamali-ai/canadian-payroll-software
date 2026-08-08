-- CreateTable
CREATE TABLE "PayGroup" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayGroup_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN "payGroupId" TEXT,
ADD COLUMN "selectedPayCodes" JSONB;

-- CreateIndex
CREATE INDEX "PayGroup_companyId_idx" ON "PayGroup"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "PayGroup_companyId_name_key" ON "PayGroup"("companyId", "name");

-- CreateIndex
CREATE INDEX "Employee_payGroupId_idx" ON "Employee"("payGroupId");

-- AddForeignKey
ALTER TABLE "PayGroup" ADD CONSTRAINT "PayGroup_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_payGroupId_fkey" FOREIGN KEY ("payGroupId") REFERENCES "PayGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
