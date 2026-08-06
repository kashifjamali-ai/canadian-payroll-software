-- Step 2: additive columns and tables (uses enum values committed in prior migration)

ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "type" "OrganizationType" NOT NULL DEFAULT 'EMPLOYER';
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Organization" ADD COLUMN IF NOT EXISTS "website" TEXT;

ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "businessNumber" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "craPayrollAccount" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "corporationNumber" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "businessType" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "industry" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "addressLine1" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "addressLine2" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "mainPhone" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "generalEmail" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "website" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "logoPath" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "payrollContactName" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "payrollContactEmail" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "payrollContactPhone" TEXT;
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "clientStatus" "CompanyStatus" NOT NULL DEFAULT 'ONBOARDING';
ALTER TABLE "Company" ADD COLUMN IF NOT EXISTS "setupStep" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "Company_organizationId_idx" ON "Company"("organizationId");
CREATE INDEX IF NOT EXISTS "Company_clientStatus_idx" ON "Company"("clientStatus");

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailNormalized" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "preferredName" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "jobTitle" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "timezone" TEXT NOT NULL DEFAULT 'America/Regina';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "photoPath" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "accountTypeIntent" "OrganizationType";
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "activeOrganizationId" TEXT;

UPDATE "User" SET "emailNormalized" = lower("email") WHERE "emailNormalized" IS NULL;
ALTER TABLE "User" ALTER COLUMN "emailNormalized" SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_emailNormalized_key') THEN
    ALTER TABLE "User" ADD CONSTRAINT "User_emailNormalized_key" UNIQUE ("emailNormalized");
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'User_activeOrganizationId_fkey') THEN
    ALTER TABLE "User"
      ADD CONSTRAINT "User_activeOrganizationId_fkey"
      FOREIGN KEY ("activeOrganizationId") REFERENCES "Organization"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "CompanyPayrollFoundation" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "payrollFrequency" TEXT,
    "defaultPaymentMethod" TEXT,
    "remittanceFrequency" TEXT,
    "defaultVacationTreatment" TEXT,
    "defaultHolidayJurisdiction" TEXT,
    "overtimePolicyPlaceholder" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyPayrollFoundation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CompanyPayrollFoundation_companyId_key" ON "CompanyPayrollFoundation"("companyId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompanyPayrollFoundation_companyId_fkey') THEN
    ALTER TABLE "CompanyPayrollFoundation" ADD CONSTRAINT "CompanyPayrollFoundation_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "PendingEmailChange" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "newEmail" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PendingEmailChange_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PendingEmailChange_tokenHash_key" ON "PendingEmailChange"("tokenHash");
CREATE INDEX IF NOT EXISTS "PendingEmailChange_userId_idx" ON "PendingEmailChange"("userId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PendingEmailChange_userId_fkey') THEN
    ALTER TABLE "PendingEmailChange" ADD CONSTRAINT "PendingEmailChange_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "LoginActivity" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LoginActivity_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "LoginActivity_userId_createdAt_idx" ON "LoginActivity"("userId", "createdAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LoginActivity_userId_fkey') THEN
    ALTER TABLE "LoginActivity" ADD CONSTRAINT "LoginActivity_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Invitation" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailNormalized" TEXT NOT NULL,
    "target" "InvitationTarget" NOT NULL,
    "organizationId" TEXT,
    "companyId" TEXT,
    "orgRole" "OrgRole",
    "companyRole" "CompanyRole",
    "tokenHash" TEXT NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Invitation_tokenHash_key" ON "Invitation"("tokenHash");
CREATE INDEX IF NOT EXISTS "Invitation_emailNormalized_status_idx" ON "Invitation"("emailNormalized", "status");
CREATE INDEX IF NOT EXISTS "Invitation_companyId_status_idx" ON "Invitation"("companyId", "status");
CREATE INDEX IF NOT EXISTS "Invitation_organizationId_status_idx" ON "Invitation"("organizationId", "status");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_organizationId_fkey') THEN
    ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_companyId_fkey') THEN
    ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Invitation_invitedByUserId_fkey') THEN
    ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedByUserId_fkey"
      FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ClientTag" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClientTag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ClientTag_organizationId_name_key" ON "ClientTag"("organizationId", "name");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClientTag_organizationId_fkey') THEN
    ALTER TABLE "ClientTag" ADD CONSTRAINT "ClientTag_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "CompanyTag" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,
    CONSTRAINT "CompanyTag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CompanyTag_companyId_tagId_key" ON "CompanyTag"("companyId", "tagId");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompanyTag_companyId_fkey') THEN
    ALTER TABLE "CompanyTag" ADD CONSTRAINT "CompanyTag_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CompanyTag_tagId_fkey') THEN
    ALTER TABLE "CompanyTag" ADD CONSTRAINT "CompanyTag_tagId_fkey"
      FOREIGN KEY ("tagId") REFERENCES "ClientTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ClientNote" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClientNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ClientNote_companyId_createdAt_idx" ON "ClientNote"("companyId", "createdAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClientNote_companyId_fkey') THEN
    ALTER TABLE "ClientNote" ADD CONSTRAINT "ClientNote_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ClientNote_authorId_fkey') THEN
    ALTER TABLE "ClientNote" ADD CONSTRAINT "ClientNote_authorId_fkey"
      FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "companyId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Notification_userId_fkey') THEN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Notification_organizationId_fkey') THEN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Notification_companyId_fkey') THEN
    ALTER TABLE "Notification" ADD CONSTRAINT "Notification_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ActivityEvent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "companyId" TEXT,
    "actorUserId" TEXT,
    "summary" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ActivityEvent_organizationId_createdAt_idx" ON "ActivityEvent"("organizationId", "createdAt");
CREATE INDEX IF NOT EXISTS "ActivityEvent_companyId_createdAt_idx" ON "ActivityEvent"("companyId", "createdAt");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ActivityEvent_organizationId_fkey') THEN
    ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_organizationId_fkey"
      FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ActivityEvent_companyId_fkey') THEN
    ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ActivityEvent_actorUserId_fkey') THEN
    ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_actorUserId_fkey"
      FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "DevEmailMessage" (
    "id" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyText" TEXT NOT NULL,
    "actionUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DevEmailMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DevEmailMessage_createdAt_idx" ON "DevEmailMessage"("createdAt");

UPDATE "User" u
SET "activeOrganizationId" = m."organizationId"
FROM "Membership" m
WHERE u."id" = m."userId"
  AND u."activeOrganizationId" IS NULL;
