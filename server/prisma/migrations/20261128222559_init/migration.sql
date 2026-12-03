-- CreateEnum
CREATE TYPE "DataScope" AS ENUM ('all', 'branch', 'department', 'section', 'own');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('active', 'inactive', 'locked');

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('active', 'on_leave', 'inactive');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "TreatmentStatus" AS ENUM ('pending', 'in_progress', 'completed', 'delayed');

-- CreateEnum
CREATE TYPE "QualityPlanStatus" AS ENUM ('pending', 'in_progress', 'completed');

-- CreateEnum
CREATE TYPE "ArchiveType" AS ENUM ('meeting', 'report', 'correspondence');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'EXPORT', 'LOGIN', 'LOGOUT', 'SECURITY');

-- CreateEnum
CREATE TYPE "AuditSeverity" AS ENUM ('info', 'warning', 'critical');

-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('success', 'failed');

-- CreateEnum
CREATE TYPE "FieldAccess" AS ENUM ('hidden', 'read_only', 'write');

-- CreateTable
CREATE TABLE "SystemSettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "facilityName" VARCHAR(200) NOT NULL,
    "facilityNameEn" VARCHAR(200),
    "affiliatedEntity" VARCHAR(200),
    "countryName" VARCHAR(100),
    "primaryColor" VARCHAR(32),
    "secondaryColor" VARCHAR(32),
    "language" VARCHAR(8) NOT NULL DEFAULT 'ar',
    "isAnnouncementOn" BOOLEAN NOT NULL DEFAULT false,
    "announcementText" TEXT,
    "logoFileId" UUID,
    "reportHrManagerName" VARCHAR(200),
    "reportExecDirector" VARCHAR(200),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LookupItem" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "domain" VARCHAR(64) NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "color" VARCHAR(32),
    "icon" VARCHAR(64),
    "level" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,

    CONSTRAINT "LookupItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingRoom" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "name" VARCHAR(150) NOT NULL,
    "capacity" INTEGER,
    "location" VARCHAR(200),
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "MeetingRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FileObject" (
    "id" UUID NOT NULL,
    "storageBucket" VARCHAR(128) NOT NULL,
    "storageKey" VARCHAR(512) NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "mimeType" VARCHAR(128) NOT NULL,
    "sizeBytes" BIGINT NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "uploadedByUserId" UUID,
    "isConfidential" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FileObject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrgEntity" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "name" VARCHAR(200) NOT NULL,
    "entityTypeId" UUID,
    "parentId" UUID,
    "branchId" UUID,
    "managerEmployeeId" UUID,
    "managerPhone" VARCHAR(32),
    "extensionNumber" VARCHAR(32),
    "headcountTarget" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrgEntity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "isSystemAdmin" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleModulePermission" (
    "id" UUID NOT NULL,
    "roleId" UUID NOT NULL,
    "moduleId" VARCHAR(64) NOT NULL,
    "canView" BOOLEAN NOT NULL DEFAULT false,
    "canCreate" BOOLEAN NOT NULL DEFAULT false,
    "canEdit" BOOLEAN NOT NULL DEFAULT false,
    "canDelete" BOOLEAN NOT NULL DEFAULT false,
    "canApprove" BOOLEAN NOT NULL DEFAULT false,
    "canExport" BOOLEAN NOT NULL DEFAULT false,
    "canViewConf" BOOLEAN NOT NULL DEFAULT false,
    "canAssign" BOOLEAN NOT NULL DEFAULT false,
    "canReopen" BOOLEAN NOT NULL DEFAULT false,
    "canViewAuditLog" BOOLEAN NOT NULL DEFAULT false,
    "dataScope" "DataScope" NOT NULL DEFAULT 'department',

    CONSTRAINT "RoleModulePermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RolePermissionTarget" (
    "id" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "orgEntityId" UUID NOT NULL,

    CONSTRAINT "RolePermissionTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleFieldPermission" (
    "id" UUID NOT NULL,
    "permissionId" UUID NOT NULL,
    "fieldKey" VARCHAR(128) NOT NULL,
    "accessLevel" "FieldAccess" NOT NULL,

    CONSTRAINT "RoleFieldPermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "username" VARCHAR(80) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "mustResetPassword" BOOLEAN NOT NULL DEFAULT false,
    "fullName" VARCHAR(200) NOT NULL,
    "jobTitle" VARCHAR(150),
    "phone" VARCHAR(32),
    "employeeId" UUID,
    "roleId" UUID NOT NULL,
    "primaryOrgId" UUID,
    "avatarFileId" UUID,
    "status" "UserStatus" NOT NULL DEFAULT 'active',
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "refreshTokenHash" CHAR(64) NOT NULL,
    "ipAddress" VARCHAR(64),
    "userAgent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "employeeCode" VARCHAR(64),
    "fullName" VARCHAR(200) NOT NULL,
    "jobTitle" VARCHAR(150) NOT NULL,
    "roleLabel" VARCHAR(150),
    "orgEntityId" UUID NOT NULL,
    "email" VARCHAR(255),
    "phone" VARCHAR(32),
    "address" TEXT,
    "photoFileId" UUID,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'active',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeOrgMembership" (
    "employeeId" UUID NOT NULL,
    "orgEntityId" UUID NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "EmployeeOrgMembership_pkey" PRIMARY KEY ("employeeId","orgEntityId")
);

-- CreateTable
CREATE TABLE "EmployeeDocument" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "employeeId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "documentName" VARCHAR(255) NOT NULL,
    "documentType" VARCHAR(64),
    "issuedDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeAssessment" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "employeeId" UUID NOT NULL,
    "assessedByUserId" UUID,
    "assessmentDate" DATE NOT NULL,
    "score" DECIMAL(5,2) NOT NULL,
    "grade" VARCHAR(32) NOT NULL,
    "criteria" JSONB NOT NULL,
    "comments" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployeeAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "title" VARCHAR(300) NOT NULL,
    "description" TEXT,
    "taskTypeId" UUID,
    "priority" "Priority" NOT NULL DEFAULT 'medium',
    "statusId" UUID NOT NULL,
    "assigneeEmployeeId" UUID,
    "orgEntityId" UUID NOT NULL,
    "createdByUserId" UUID,
    "startDate" DATE,
    "dueDate" DATE NOT NULL,
    "actualCompletionDate" DATE,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubTask" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "assigneeEmployeeId" UUID,
    "orgEntityId" UUID,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SubTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskComment" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "authorUserId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EntityAttachment" (
    "id" UUID NOT NULL,
    "entityType" VARCHAR(32) NOT NULL,
    "entityId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EntityAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Correspondence" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "serialNumber" VARCHAR(64) NOT NULL,
    "referenceNumber" VARCHAR(64),
    "title" VARCHAR(300) NOT NULL,
    "content" TEXT NOT NULL,
    "senderEmployeeId" UUID,
    "senderOrgId" UUID NOT NULL,
    "receiverEmployeeId" UUID,
    "receiverOrgId" UUID NOT NULL,
    "parentCorrespondenceId" UUID,
    "typeId" UUID NOT NULL,
    "priorityId" UUID NOT NULL,
    "statusId" UUID NOT NULL,
    "confidentialityId" UUID,
    "templateId" VARCHAR(32),
    "correspondenceDate" DATE NOT NULL,
    "dueDate" DATE,
    "qrCode" TEXT,
    "signatureFileId" UUID,
    "tags" TEXT[],
    "isStarred" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Correspondence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CorrespondenceDistribution" (
    "correspondenceId" UUID NOT NULL,
    "orgEntityId" UUID NOT NULL,

    CONSTRAINT "CorrespondenceDistribution_pkey" PRIMARY KEY ("correspondenceId","orgEntityId")
);

-- CreateTable
CREATE TABLE "CorrespondenceDirective" (
    "id" UUID NOT NULL,
    "correspondenceId" UUID NOT NULL,
    "authorUserId" UUID NOT NULL,
    "directiveText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorrespondenceDirective_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meeting" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "title" VARCHAR(300) NOT NULL,
    "typeId" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'scheduled',
    "roomId" UUID NOT NULL,
    "meetingDate" DATE NOT NULL,
    "startTime" VARCHAR(5) NOT NULL,
    "endTime" VARCHAR(5) NOT NULL,
    "organizerEmployeeId" UUID,
    "orgEntityId" UUID,
    "parentMeetingId" UUID,
    "minutes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Meeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingAttendee" (
    "id" UUID NOT NULL,
    "meetingId" UUID NOT NULL,
    "employeeId" UUID,
    "attendeeName" VARCHAR(200) NOT NULL,
    "roleLabel" VARCHAR(150),
    "orgEntityId" UUID,
    "isPresent" BOOLEAN NOT NULL DEFAULT false,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "approvedAt" TIMESTAMP(3),

    CONSTRAINT "MeetingAttendee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingAgendaItem" (
    "id" UUID NOT NULL,
    "meetingId" UUID NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "durationMinutes" INTEGER,
    "presenterName" VARCHAR(200),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MeetingAgendaItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingActionItem" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "meetingId" UUID NOT NULL,
    "taskTitle" VARCHAR(300) NOT NULL,
    "assigneeEmployeeId" UUID,
    "executingOrgEntityId" UUID,
    "followUpEmployeeId" UUID,
    "dueDate" DATE NOT NULL,
    "actualCompletionDate" DATE,
    "status" VARCHAR(64) NOT NULL DEFAULT 'pending',
    "priority" VARCHAR(32),
    "progress" INTEGER NOT NULL DEFAULT 0,
    "taskId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeetingActionItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Risk" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "title" VARCHAR(300) NOT NULL,
    "description" TEXT NOT NULL,
    "categoryId" UUID NOT NULL,
    "statusId" UUID NOT NULL,
    "orgEntityId" UUID NOT NULL,
    "ownerEmployeeId" UUID,
    "rootCause" TEXT,
    "linkedAsset" VARCHAR(255),
    "inherentProbability" INTEGER NOT NULL,
    "inherentImpact" INTEGER NOT NULL,
    "inherentLevel" "RiskLevel" NOT NULL,
    "residualProbability" INTEGER NOT NULL,
    "residualImpact" INTEGER NOT NULL,
    "residualLevel" "RiskLevel" NOT NULL,
    "treatmentStrategyId" UUID,
    "mitigation" TEXT,
    "dueDate" DATE,
    "kri" TEXT,
    "notes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Risk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiskTreatmentPlan" (
    "id" UUID NOT NULL,
    "riskId" UUID NOT NULL,
    "strategyId" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "ownerEmployeeId" UUID,
    "startDate" DATE,
    "endDate" DATE,
    "resources" TEXT,
    "completionPercentage" INTEGER NOT NULL DEFAULT 0,
    "status" "TreatmentStatus" NOT NULL DEFAULT 'pending',

    CONSTRAINT "RiskTreatmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityRegistry" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "name" VARCHAR(200) NOT NULL,
    "iconName" VARCHAR(64),
    "includePatientInfo" BOOLEAN NOT NULL DEFAULT false,
    "kpiName" VARCHAR(255) NOT NULL,
    "targetValue" VARCHAR(64) NOT NULL,
    "categoryId" UUID,
    "ownerOrgEntityId" UUID,
    "numeratorLabel" TEXT,
    "denominatorLabel" TEXT,
    "factor" VARCHAR(32),
    "bestDirection" VARCHAR(16) NOT NULL DEFAULT 'higher',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualityRegistry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityRegistryField" (
    "id" UUID NOT NULL,
    "registryId" UUID NOT NULL,
    "fieldKey" VARCHAR(64) NOT NULL,
    "label" VARCHAR(200) NOT NULL,
    "fieldType" VARCHAR(24) NOT NULL,
    "optionsCsv" TEXT,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "QualityRegistryField_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityRecord" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "registryId" UUID NOT NULL,
    "orgEntityId" UUID NOT NULL,
    "patientName" VARCHAR(200),
    "mrn" VARCHAR(64),
    "gender" VARCHAR(16),
    "age" VARCHAR(16),
    "ageUnit" VARCHAR(16),
    "diagnosis" TEXT,
    "fieldValues" JSONB NOT NULL,
    "createdByUserId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualityRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityActionPlan" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "registryId" UUID NOT NULL,
    "orgEntityId" UUID NOT NULL,
    "identifiedGap" TEXT NOT NULL,
    "actionSteps" TEXT NOT NULL,
    "assignedEmployeeId" UUID,
    "dueDate" DATE NOT NULL,
    "status" "QualityPlanStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualityActionPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArchiveItem" (
    "id" UUID NOT NULL,
    "legacyId" VARCHAR(128),
    "title" VARCHAR(300) NOT NULL,
    "itemType" "ArchiveType" NOT NULL,
    "sourceEntityId" UUID,
    "orgEntityId" UUID,
    "itemDate" DATE NOT NULL,
    "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedByUserId" UUID,
    "snapshot" JSONB NOT NULL,
    "pdfFileId" UUID,

    CONSTRAINT "ArchiveItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorUserId" UUID,
    "actorName" VARCHAR(200),
    "actorRole" VARCHAR(150),
    "orgEntityId" UUID,
    "module" VARCHAR(64) NOT NULL,
    "action" "AuditAction" NOT NULL,
    "entityType" VARCHAR(64) NOT NULL,
    "entityId" VARCHAR(128) NOT NULL,
    "entityName" VARCHAR(300),
    "description" TEXT,
    "ipAddress" VARCHAR(64),
    "deviceInfo" TEXT,
    "severity" "AuditSeverity" NOT NULL DEFAULT 'info',
    "status" "AuditStatus" NOT NULL DEFAULT 'success',
    "changes" JSONB,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "recipientUserId" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT,
    "module" VARCHAR(64),
    "entityId" UUID,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LookupItem_legacyId_key" ON "LookupItem"("legacyId");

-- CreateIndex
CREATE INDEX "LookupItem_domain_isActive_sortOrder_idx" ON "LookupItem"("domain", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "LookupItem_domain_code_key" ON "LookupItem"("domain", "code");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingRoom_legacyId_key" ON "MeetingRoom"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "FileObject_storageKey_key" ON "FileObject"("storageKey");

-- CreateIndex
CREATE INDEX "FileObject_sha256_idx" ON "FileObject"("sha256");

-- CreateIndex
CREATE UNIQUE INDEX "OrgEntity_legacyId_key" ON "OrgEntity"("legacyId");

-- CreateIndex
CREATE INDEX "OrgEntity_parentId_idx" ON "OrgEntity"("parentId");

-- CreateIndex
CREATE INDEX "OrgEntity_branchId_idx" ON "OrgEntity"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "Role_legacyId_key" ON "Role"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");

-- CreateIndex
CREATE INDEX "RoleModulePermission_roleId_idx" ON "RoleModulePermission"("roleId");

-- CreateIndex
CREATE UNIQUE INDEX "RoleModulePermission_roleId_moduleId_key" ON "RoleModulePermission"("roleId", "moduleId");

-- CreateIndex
CREATE UNIQUE INDEX "RolePermissionTarget_permissionId_orgEntityId_key" ON "RolePermissionTarget"("permissionId", "orgEntityId");

-- CreateIndex
CREATE UNIQUE INDEX "RoleFieldPermission_permissionId_fieldKey_key" ON "RoleFieldPermission"("permissionId", "fieldKey");

-- CreateIndex
CREATE UNIQUE INDEX "User_legacyId_key" ON "User"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_employeeId_key" ON "User"("employeeId");

-- CreateIndex
CREATE INDEX "User_roleId_idx" ON "User"("roleId");

-- CreateIndex
CREATE INDEX "User_status_idx" ON "User"("status");

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_refreshTokenHash_key" ON "UserSession"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "UserSession_userId_revokedAt_idx" ON "UserSession"("userId", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_legacyId_key" ON "Employee"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_employeeCode_key" ON "Employee"("employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_email_key" ON "Employee"("email");

-- CreateIndex
CREATE INDEX "Employee_orgEntityId_status_idx" ON "Employee"("orgEntityId", "status");

-- CreateIndex
CREATE INDEX "Employee_fullName_idx" ON "Employee"("fullName");

-- CreateIndex
CREATE INDEX "EmployeeOrgMembership_orgEntityId_idx" ON "EmployeeOrgMembership"("orgEntityId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeDocument_legacyId_key" ON "EmployeeDocument"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeAssessment_legacyId_key" ON "EmployeeAssessment"("legacyId");

-- CreateIndex
CREATE INDEX "EmployeeAssessment_employeeId_assessmentDate_idx" ON "EmployeeAssessment"("employeeId", "assessmentDate");

-- CreateIndex
CREATE UNIQUE INDEX "Task_legacyId_key" ON "Task"("legacyId");

-- CreateIndex
CREATE INDEX "Task_orgEntityId_statusId_dueDate_idx" ON "Task"("orgEntityId", "statusId", "dueDate");

-- CreateIndex
CREATE INDEX "Task_orgEntityId_deletedAt_idx" ON "Task"("orgEntityId", "deletedAt");

-- CreateIndex
CREATE INDEX "Task_assigneeEmployeeId_idx" ON "Task"("assigneeEmployeeId");

-- CreateIndex
CREATE INDEX "TaskComment_taskId_createdAt_idx" ON "TaskComment"("taskId", "createdAt");

-- CreateIndex
CREATE INDEX "EntityAttachment_entityType_entityId_idx" ON "EntityAttachment"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "Correspondence_legacyId_key" ON "Correspondence"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "Correspondence_serialNumber_key" ON "Correspondence"("serialNumber");

-- CreateIndex
CREATE INDEX "Correspondence_senderOrgId_statusId_correspondenceDate_idx" ON "Correspondence"("senderOrgId", "statusId", "correspondenceDate");

-- CreateIndex
CREATE INDEX "Correspondence_receiverOrgId_statusId_correspondenceDate_idx" ON "Correspondence"("receiverOrgId", "statusId", "correspondenceDate");

-- CreateIndex
CREATE INDEX "Correspondence_receiverOrgId_deletedAt_idx" ON "Correspondence"("receiverOrgId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Meeting_legacyId_key" ON "Meeting"("legacyId");

-- CreateIndex
CREATE INDEX "Meeting_roomId_meetingDate_startTime_idx" ON "Meeting"("roomId", "meetingDate", "startTime");

-- CreateIndex
CREATE INDEX "Meeting_orgEntityId_meetingDate_idx" ON "Meeting"("orgEntityId", "meetingDate");

-- CreateIndex
CREATE UNIQUE INDEX "MeetingActionItem_legacyId_key" ON "MeetingActionItem"("legacyId");

-- CreateIndex
CREATE UNIQUE INDEX "Risk_legacyId_key" ON "Risk"("legacyId");

-- CreateIndex
CREATE INDEX "Risk_orgEntityId_statusId_idx" ON "Risk"("orgEntityId", "statusId");

-- CreateIndex
CREATE INDEX "Risk_orgEntityId_deletedAt_idx" ON "Risk"("orgEntityId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "QualityRegistry_legacyId_key" ON "QualityRegistry"("legacyId");

-- CreateIndex
CREATE INDEX "QualityRegistry_ownerOrgEntityId_idx" ON "QualityRegistry"("ownerOrgEntityId");

-- CreateIndex
CREATE UNIQUE INDEX "QualityRegistryField_registryId_fieldKey_key" ON "QualityRegistryField"("registryId", "fieldKey");

-- CreateIndex
CREATE UNIQUE INDEX "QualityRecord_legacyId_key" ON "QualityRecord"("legacyId");

-- CreateIndex
CREATE INDEX "QualityRecord_registryId_createdAt_idx" ON "QualityRecord"("registryId", "createdAt");

-- CreateIndex
CREATE INDEX "QualityRecord_orgEntityId_createdAt_idx" ON "QualityRecord"("orgEntityId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "QualityActionPlan_legacyId_key" ON "QualityActionPlan"("legacyId");

-- CreateIndex
CREATE INDEX "QualityActionPlan_registryId_status_idx" ON "QualityActionPlan"("registryId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ArchiveItem_legacyId_key" ON "ArchiveItem"("legacyId");

-- CreateIndex
CREATE INDEX "ArchiveItem_itemType_itemDate_idx" ON "ArchiveItem"("itemType", "itemDate");

-- CreateIndex
CREATE INDEX "ArchiveItem_orgEntityId_archivedAt_idx" ON "ArchiveItem"("orgEntityId", "archivedAt");

-- CreateIndex
CREATE INDEX "AuditLog_occurredAt_idx" ON "AuditLog"("occurredAt" DESC);

-- CreateIndex
CREATE INDEX "AuditLog_module_action_idx" ON "AuditLog"("module", "action");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_idx" ON "AuditLog"("actorUserId");

-- CreateIndex
CREATE INDEX "Notification_recipientUserId_isRead_createdAt_idx" ON "Notification"("recipientUserId", "isRead", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "SystemSettings" ADD CONSTRAINT "SystemSettings_logoFileId_fkey" FOREIGN KEY ("logoFileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FileObject" ADD CONSTRAINT "FileObject_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgEntity" ADD CONSTRAINT "OrgEntity_entityTypeId_fkey" FOREIGN KEY ("entityTypeId") REFERENCES "LookupItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgEntity" ADD CONSTRAINT "OrgEntity_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgEntity" ADD CONSTRAINT "OrgEntity_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrgEntity" ADD CONSTRAINT "OrgEntity_managerEmployeeId_fkey" FOREIGN KEY ("managerEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleModulePermission" ADD CONSTRAINT "RoleModulePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermissionTarget" ADD CONSTRAINT "RolePermissionTarget_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "RoleModulePermission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermissionTarget" ADD CONSTRAINT "RolePermissionTarget_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleFieldPermission" ADD CONSTRAINT "RoleFieldPermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "RoleModulePermission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_primaryOrgId_fkey" FOREIGN KEY ("primaryOrgId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_avatarFileId_fkey" FOREIGN KEY ("avatarFileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSession" ADD CONSTRAINT "UserSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_photoFileId_fkey" FOREIGN KEY ("photoFileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeOrgMembership" ADD CONSTRAINT "EmployeeOrgMembership_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeOrgMembership" ADD CONSTRAINT "EmployeeOrgMembership_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeDocument" ADD CONSTRAINT "EmployeeDocument_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAssessment" ADD CONSTRAINT "EmployeeAssessment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeAssessment" ADD CONSTRAINT "EmployeeAssessment_assessedByUserId_fkey" FOREIGN KEY ("assessedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_taskTypeId_fkey" FOREIGN KEY ("taskTypeId") REFERENCES "LookupItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_statusId_fkey" FOREIGN KEY ("statusId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_assigneeEmployeeId_fkey" FOREIGN KEY ("assigneeEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubTask" ADD CONSTRAINT "SubTask_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubTask" ADD CONSTRAINT "SubTask_assigneeEmployeeId_fkey" FOREIGN KEY ("assigneeEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubTask" ADD CONSTRAINT "SubTask_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskComment" ADD CONSTRAINT "TaskComment_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskComment" ADD CONSTRAINT "TaskComment_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EntityAttachment" ADD CONSTRAINT "EntityAttachment_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_senderEmployeeId_fkey" FOREIGN KEY ("senderEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_senderOrgId_fkey" FOREIGN KEY ("senderOrgId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_receiverEmployeeId_fkey" FOREIGN KEY ("receiverEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_receiverOrgId_fkey" FOREIGN KEY ("receiverOrgId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_parentCorrespondenceId_fkey" FOREIGN KEY ("parentCorrespondenceId") REFERENCES "Correspondence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_priorityId_fkey" FOREIGN KEY ("priorityId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_statusId_fkey" FOREIGN KEY ("statusId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_confidentialityId_fkey" FOREIGN KEY ("confidentialityId") REFERENCES "LookupItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_signatureFileId_fkey" FOREIGN KEY ("signatureFileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Correspondence" ADD CONSTRAINT "Correspondence_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrespondenceDistribution" ADD CONSTRAINT "CorrespondenceDistribution_correspondenceId_fkey" FOREIGN KEY ("correspondenceId") REFERENCES "Correspondence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrespondenceDistribution" ADD CONSTRAINT "CorrespondenceDistribution_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrespondenceDirective" ADD CONSTRAINT "CorrespondenceDirective_correspondenceId_fkey" FOREIGN KEY ("correspondenceId") REFERENCES "Correspondence"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CorrespondenceDirective" ADD CONSTRAINT "CorrespondenceDirective_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "MeetingRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_organizerEmployeeId_fkey" FOREIGN KEY ("organizerEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_parentMeetingId_fkey" FOREIGN KEY ("parentMeetingId") REFERENCES "Meeting"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingAttendee" ADD CONSTRAINT "MeetingAttendee_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingAttendee" ADD CONSTRAINT "MeetingAttendee_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingAttendee" ADD CONSTRAINT "MeetingAttendee_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingAgendaItem" ADD CONSTRAINT "MeetingAgendaItem_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingActionItem" ADD CONSTRAINT "MeetingActionItem_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingActionItem" ADD CONSTRAINT "MeetingActionItem_assigneeEmployeeId_fkey" FOREIGN KEY ("assigneeEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingActionItem" ADD CONSTRAINT "MeetingActionItem_executingOrgEntityId_fkey" FOREIGN KEY ("executingOrgEntityId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingActionItem" ADD CONSTRAINT "MeetingActionItem_followUpEmployeeId_fkey" FOREIGN KEY ("followUpEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingActionItem" ADD CONSTRAINT "MeetingActionItem_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_statusId_fkey" FOREIGN KEY ("statusId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_ownerEmployeeId_fkey" FOREIGN KEY ("ownerEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Risk" ADD CONSTRAINT "Risk_treatmentStrategyId_fkey" FOREIGN KEY ("treatmentStrategyId") REFERENCES "LookupItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskTreatmentPlan" ADD CONSTRAINT "RiskTreatmentPlan_riskId_fkey" FOREIGN KEY ("riskId") REFERENCES "Risk"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskTreatmentPlan" ADD CONSTRAINT "RiskTreatmentPlan_strategyId_fkey" FOREIGN KEY ("strategyId") REFERENCES "LookupItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiskTreatmentPlan" ADD CONSTRAINT "RiskTreatmentPlan_ownerEmployeeId_fkey" FOREIGN KEY ("ownerEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityRegistry" ADD CONSTRAINT "QualityRegistry_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "LookupItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityRegistry" ADD CONSTRAINT "QualityRegistry_ownerOrgEntityId_fkey" FOREIGN KEY ("ownerOrgEntityId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityRegistryField" ADD CONSTRAINT "QualityRegistryField_registryId_fkey" FOREIGN KEY ("registryId") REFERENCES "QualityRegistry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityRecord" ADD CONSTRAINT "QualityRecord_registryId_fkey" FOREIGN KEY ("registryId") REFERENCES "QualityRegistry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityRecord" ADD CONSTRAINT "QualityRecord_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityRecord" ADD CONSTRAINT "QualityRecord_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityActionPlan" ADD CONSTRAINT "QualityActionPlan_registryId_fkey" FOREIGN KEY ("registryId") REFERENCES "QualityRegistry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityActionPlan" ADD CONSTRAINT "QualityActionPlan_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityActionPlan" ADD CONSTRAINT "QualityActionPlan_assignedEmployeeId_fkey" FOREIGN KEY ("assignedEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchiveItem" ADD CONSTRAINT "ArchiveItem_orgEntityId_fkey" FOREIGN KEY ("orgEntityId") REFERENCES "OrgEntity"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchiveItem" ADD CONSTRAINT "ArchiveItem_archivedByUserId_fkey" FOREIGN KEY ("archivedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArchiveItem" ADD CONSTRAINT "ArchiveItem_pdfFileId_fkey" FOREIGN KEY ("pdfFileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
