ALTER TABLE "Company" ADD COLUMN "payCodeCatalog" JSONB;
ALTER TABLE "Employee" ADD COLUMN "sinNeedsVerification" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PayrollItem" ADD COLUMN "lineItems" JSONB;
