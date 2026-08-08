-- AlterTable
ALTER TABLE "PayRun" ADD COLUMN     "wizardStep" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "wizardState" JSONB;
