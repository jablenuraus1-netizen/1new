-- CreateTable
CREATE TABLE "Trainee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "traineeCode" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "gender" TEXT NOT NULL DEFAULT 'OTHER',
    "dateOfBirth" DATETIME,
    "address" TEXT,
    "emergencyContact" TEXT,
    "avatarUrl" TEXT,
    "departmentId" TEXT,
    "trainingDesignation" TEXT NOT NULL,
    "trainingProgram" TEXT NOT NULL,
    "supervisorId" TEXT,
    "startDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endDate" DATETIME,
    "durationMonths" INTEGER NOT NULL DEFAULT 6,
    "stipend" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'APPLIED',
    "completionDate" DATETIME,
    "convertedEmployeeId" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "deletedAt" DATETIME,
    CONSTRAINT "Trainee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Trainee_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "Employee" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TraineeAttendance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "traineeId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PRESENT',
    "checkIn" DATETIME,
    "checkOut" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TraineeAttendance_traineeId_fkey" FOREIGN KEY ("traineeId") REFERENCES "Trainee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TraineeEvaluation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "traineeId" TEXT NOT NULL,
    "evaluatorId" TEXT,
    "evaluatorName" TEXT NOT NULL,
    "evaluationDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "periodLabel" TEXT NOT NULL,
    "technicalScore" INTEGER NOT NULL DEFAULT 0,
    "conductScore" INTEGER NOT NULL DEFAULT 0,
    "attendanceScore" INTEGER NOT NULL DEFAULT 0,
    "overallScore" INTEGER NOT NULL DEFAULT 0,
    "rating" TEXT NOT NULL DEFAULT 'GOOD',
    "supervisorRemarks" TEXT,
    "recommendation" TEXT NOT NULL DEFAULT 'CONTINUE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TraineeEvaluation_traineeId_fkey" FOREIGN KEY ("traineeId") REFERENCES "Trainee" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TraineeEvaluation_evaluatorId_fkey" FOREIGN KEY ("evaluatorId") REFERENCES "Employee" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TraineeDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "traineeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "fileUrl" TEXT NOT NULL,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TraineeDocument_traineeId_fkey" FOREIGN KEY ("traineeId") REFERENCES "Trainee" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HrDocumentTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "docType" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'EMPLOYMENT',
    "titleEn" TEXT NOT NULL,
    "titleBn" TEXT NOT NULL,
    "subjectEn" TEXT NOT NULL,
    "subjectBn" TEXT NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "bodyBn" TEXT NOT NULL,
    "closingEn" TEXT NOT NULL,
    "closingBn" TEXT NOT NULL,
    "bilingualOrder" TEXT NOT NULL DEFAULT 'BN_FIRST',
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "HrDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "referenceNumber" TEXT NOT NULL,
    "docType" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'EMPLOYMENT',
    "recipientType" TEXT NOT NULL DEFAULT 'EMPLOYEE',
    "employeeId" TEXT,
    "traineeId" TEXT,
    "languageMode" TEXT NOT NULL DEFAULT 'EN',
    "bilingualOrder" TEXT NOT NULL DEFAULT 'BN_FIRST',
    "templateVersion" INTEGER NOT NULL DEFAULT 1,
    "localizeDigits" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyContent" TEXT NOT NULL,
    "closingContent" TEXT NOT NULL,
    "secondaryTitle" TEXT,
    "secondarySubject" TEXT,
    "secondaryBody" TEXT,
    "secondaryClosing" TEXT,
    "letterDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveDate" DATETIME,
    "terminationDate" DATETIME,
    "lastWorkingDay" DATETIME,
    "noticePeriod" TEXT,
    "reason" TEXT,
    "clearanceRequired" BOOLEAN NOT NULL DEFAULT false,
    "clearanceStatus" TEXT NOT NULL DEFAULT 'NOT_APPLICABLE',
    "remarks" TEXT,
    "authorizedSignatory" TEXT NOT NULL,
    "signatoryDesignation" TEXT NOT NULL DEFAULT 'Head of Human Resources',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "createdByName" TEXT,
    "approvedById" TEXT,
    "approvedByName" TEXT,
    "approvedAt" DATETIME,
    "issuedById" TEXT,
    "issuedByName" TEXT,
    "issuedAt" DATETIME,
    "snapshotJson" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HrDocument_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "HrDocument_traineeId_fkey" FOREIGN KEY ("traineeId") REFERENCES "Trainee" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Trainee_traineeCode_key" ON "Trainee"("traineeCode");

-- CreateIndex
CREATE UNIQUE INDEX "Trainee_email_key" ON "Trainee"("email");

-- CreateIndex
CREATE INDEX "Trainee_departmentId_idx" ON "Trainee"("departmentId");

-- CreateIndex
CREATE INDEX "Trainee_supervisorId_idx" ON "Trainee"("supervisorId");

-- CreateIndex
CREATE INDEX "Trainee_status_idx" ON "Trainee"("status");

-- CreateIndex
CREATE INDEX "Trainee_traineeCode_idx" ON "Trainee"("traineeCode");

-- CreateIndex
CREATE INDEX "TraineeAttendance_date_idx" ON "TraineeAttendance"("date");

-- CreateIndex
CREATE INDEX "TraineeAttendance_status_idx" ON "TraineeAttendance"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TraineeAttendance_traineeId_date_key" ON "TraineeAttendance"("traineeId", "date");

-- CreateIndex
CREATE INDEX "TraineeEvaluation_traineeId_idx" ON "TraineeEvaluation"("traineeId");

-- CreateIndex
CREATE INDEX "TraineeEvaluation_evaluationDate_idx" ON "TraineeEvaluation"("evaluationDate");

-- CreateIndex
CREATE INDEX "TraineeDocument_traineeId_idx" ON "TraineeDocument"("traineeId");

-- CreateIndex
CREATE UNIQUE INDEX "HrDocumentTemplate_docType_key" ON "HrDocumentTemplate"("docType");

-- CreateIndex
CREATE INDEX "HrDocumentTemplate_category_idx" ON "HrDocumentTemplate"("category");

-- CreateIndex
CREATE INDEX "HrDocumentTemplate_docType_idx" ON "HrDocumentTemplate"("docType");

-- CreateIndex
CREATE UNIQUE INDEX "HrDocument_referenceNumber_key" ON "HrDocument"("referenceNumber");

-- CreateIndex
CREATE INDEX "HrDocument_employeeId_idx" ON "HrDocument"("employeeId");

-- CreateIndex
CREATE INDEX "HrDocument_traineeId_idx" ON "HrDocument"("traineeId");

-- CreateIndex
CREATE INDEX "HrDocument_docType_idx" ON "HrDocument"("docType");

-- CreateIndex
CREATE INDEX "HrDocument_category_idx" ON "HrDocument"("category");

-- CreateIndex
CREATE INDEX "HrDocument_status_idx" ON "HrDocument"("status");

-- CreateIndex
CREATE INDEX "HrDocument_letterDate_idx" ON "HrDocument"("letterDate");

