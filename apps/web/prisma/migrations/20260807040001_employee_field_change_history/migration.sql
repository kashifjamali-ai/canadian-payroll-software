-- CreateTable
CREATE TABLE "EmployeeFieldChange" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "oldValue" TEXT,
    "newValue" TEXT,
    "actorUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeFieldChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EmployeeFieldChange_employeeId_createdAt_idx" ON "EmployeeFieldChange"("employeeId", "createdAt");

-- CreateIndex
CREATE INDEX "EmployeeFieldChange_companyId_createdAt_idx" ON "EmployeeFieldChange"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "EmployeeFieldChange_employeeId_fieldName_createdAt_idx" ON "EmployeeFieldChange"("employeeId", "fieldName", "createdAt");

-- AddForeignKey
ALTER TABLE "EmployeeFieldChange" ADD CONSTRAINT "EmployeeFieldChange_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeFieldChange" ADD CONSTRAINT "EmployeeFieldChange_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeFieldChange" ADD CONSTRAINT "EmployeeFieldChange_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
