-- AlterTable
ALTER TABLE "Invitation" ADD COLUMN "purpose" TEXT;
ALTER TABLE "Invitation" ADD COLUMN "assignedClientIds" JSONB;
