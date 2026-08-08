-- AlterTable
ALTER TABLE "Contractor" ADD COLUMN "gstHstRegistered" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Contractor" ADD COLUMN "gstHstNumber" TEXT;
