-- AlterTable
ALTER TABLE "ContractorPayment" ADD COLUMN "receiptNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ContractorPayment_companyId_receiptNumber_key" ON "ContractorPayment"("companyId", "receiptNumber");
