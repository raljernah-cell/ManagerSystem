# 17 — تصميم مخطط قاعدة البيانات العلائقية (Database Schema Design)

يوثق هذا التقرير: (1) الجرد الكامل لجميع Collections وحقولها في Firestore حالياً، و(2) تصميم المخطط العلائقي المستهدف لـ **PostgreSQL + Prisma** بالجداول والمفاتيح الأساسية والخارجية والقيود والفهارس.

> **تنويه تنظيمي**: نماذج Prisma الواردة هنا هي **مستند تصميم مرجعي فقط** وليست ملفات كود إنتاجية، ولن يتم إنشاء أي جداول في قاعدة البيانات قبل اعتماد التصميم من مالك المشروع.

---

## 1. جرد Firestore Collections والحقول والعلاقات الحالية

| # | المسار الحالي في Firestore | المصدر في الشيفرة | الحقول والمصفوفات المتداخلة الفعلية | العلاقات الحالية (المكسورة نصياً) |
|---|---|---|---|---|
| 1 | `settings/global` | `SettingsContext.tsx:258-265` | 41 حقلاً في وثيقة واحدة: هوية المنشأة (`facilityName`, `logo` Base64، ألوان، لغة)، `entityTypes`, `employeeSignatures`, `taskSignatures`, `taskStatuses`, `taskTypes`, `taskPriorities`, `employeeStatuses`, `employeeRoles`, `roleCriteria`, `reportSignatures`, `correspondenceTypes/Priorities/Statuses/Confidentialities`, `meetingRooms/Types/Statuses/ActionStatuses/PriorityStatuses/Signatures`, `riskCategories/Statuses/TreatmentStrategies`, `kpiCategories`, `schemas` (`RegistrySchema[]`). | تضخم مستمر في وثيقة واحدة + تخزين القوائم المرجعية وتعريفات جودة (`schemas`) في نفس سجل الإعدادات. |
| 2 | `departments` | `types.ts:90-101` (`OrgEntity`) | `id`, `name`, `type`, `manager`, `managerPhone`, `extensionNumber`, `count`, `parentId`, `isActive`, `members[]`. | شجرة ذاتية via `parentId`؛ `manager` و`members` أسماء نصية غير مربوطة بـ `employees.id`؛ 6 وحدات لا تقرأها وتقرأ `initialOrgChart`. |
| 3 | `app_roles` | `AuthContext.tsx:23-29` (`AppRole`) | `id`, `name`, `description`, `isSystemAdmin`, `permissions` (`Record<ModuleId, ModulePermission>` يحتوي 10 أعلام + `dataScope` + `scopeTargetIds[]` + `fields` map). | خرائط متداخلة لا تسمح بالاستعلام العلائقي؛ `scopeTargetIds` غير موثق المرجع. |
| 4 | `app_users` | `AuthContext.tsx:31-46` (`UserAccount`) | `id`, `username`, `name`, `email`, `password` (نص صريح), `roleId`, `roleName`, `department`, `jobTitle`, `phone`, `avatar`, `status`, `lastLogin`, `createdAt`. | `roleName` و`department` مكرران نصياً؛ غير مربوط بـ `employees.id`؛ يحتوي كلمة مرور نصية. |
| 5 | `employees` | `types.ts:169-182` (`Employee`) | `id`, `name`, `role`, `jobTitle`, `department`, `email`, `phone`, `address`, `photo` (Base64), `status`, `documents[]` (`EmployeeDocument` + `url` Base64), `assessments[]` (`EmployeeAssessment` + `criteria[]`). | `department` نصي لا يشير لـ `departments.id`؛ الوثائق والصور محملة داخل الوثيقة. |
| 6 | `tasks` | `types.ts:184-202` (`Task`) | `id`, `title`, `description`, `type`, `priority`, `assignee`, `department`, `dueDate`, `startDate`, `actualCompletionDate`, `delayDays`, `progress`, `status`, `comments[]`, `history[]`, `subTasks[]`, `attachments[]`. | `assignee` و`department` أسماء نصية؛ `type` و`status` غير مربوطين بقيد مرجعي؛ المرفقات بلا تخزين ملفات فعلي. |
| 7 | `correspondence` | `types.ts:204-238` (`Correspondence`) | `id`, `serialNumber`, `title`, `content`, `sender`, `senderDepartment`, `receiver`, `receiverDepartment`, `date`, `typeId`, `priorityId`, `statusId`, `confidentialityId`, `attachments[]`, `tags[]`, `isStarred`, `templateId`, `dueDate`, `referenceNumber`, `qrCode`, `signatureImage` (Base64), `distributionList[]`, `directives[]`, `history[]`. | المرسل والمستقبل والأقسام وقائمة التوزيع كلها نصوص؛ `CommandCenter.tsx:20` يقرأ `status` خطأً بدل `statusId`. |
| 8 | `meetings` | `types.ts:405-424` (`Meeting`) | `id`, `title`, `typeId`, `statusId`, `roomId`, `date`, `startTime`, `endTime`, `organizer`, `attendees[]`, `agenda[]`, `minutes`, `actionItems[]`, `attachments[]`, `approvals` (Record), `parentMeetingId`, `changeLog[]`, `archivedVersions[]`. | `attendees` و`actionItems.assignee` و`executingEntity` نصوص؛ `actionItems` غير مربوطة فعلياً بجدول `tasks`. |
| 9 | `risks` | `types.ts:310-343` (`Risk`) | `id`, `title`, `description`, `categoryId`, `statusId`, `rootCause`, `linkedAsset`, `creationDate`, `notes`, `inherentProbability`, `inherentImpact`, `inherentLevel`, `treatmentStrategyId`, `mitigation`, `actionOwner`, `dueDate`, `treatmentPlans[]`, `auditTrail[]`, `residualProbability`, `residualImpact`, `residualLevel`, `kri`. | `RisksModule.tsx:229-230` يبحث عن `owner` و`department` غير الموجودين؛ `CommandCenter.tsx:19` يقرأ `status` بدل `statusId`. |
| 10 | `records` | `db/quality.ts:15-27` (`DynamicRecord`) | `id`, `schemaId`, `department`, `patientName`, `mrn`, `gender`, `age`, `ageUnit`, `diagnosis`, `data` (`Record<string, any>`), `createdAt`. | `schemaId` بلا FK صارم؛ `department` اسم نصي؛ حقول المريض حساسة وتحتاج عزل PII. |
| 11 | `actionPlans` | `db/quality.ts:3-13` (`ActionPlan`) | `id`, `schemaId`, `department`, `identifiedGap`, `actionSteps`, `assignedTo`, `dueDate`, `status`, `createdAt`. | `schemaId` و`department` و`assignedTo` نصوص بلا مفاتيح خارجية. |
| 12 | `archive` | `types.ts:42-50` (`ArchiveItem`) | `id`, `title`, `type`, `date`, `archivedAt`, `snapshot` (`any`), `pdfBase64`. | `pdfBase64` قد يتجاوز حد 1MB؛ لا يوجد ربط بمصدر الكيان المؤرشف (`source_entity_id`). |
| 13 | `audit_logs` | `AuditLogContext.tsx:15-36` (`AuditLogEntry`) | `id`, `timestamp`, `formattedDate`, `formattedTime`, `userId`, `userName`, `userEmail`, `userRole`, `department`, `module`, `action`, `entityType`, `entityId`, `entityName`, `description`, `ipAddress`, `deviceInfo`, `severity`, `status`, `changes[]`. | قابل للمسح من الواجهة (`clearAuditLogs`)؛ يخزن IP ثابتاً ومحدود الاستخدام بـ 3 تبويبات فقط. |

---

## 2. المخطط العلائقي المستهدف في PostgreSQL (Normalized Relational Schema)

يُوصى بتقسيم قاعدة البيانات إلى **32 جدولاً** مصنفة في نطاقات منطقية (Schemas أو بادئات منظمة)، مع اعتماد مفاتيح أساسية من نوع `UUID` (`gen_random_uuid()`) والاحتفاظ بعمود `legacy_firestore_id VARCHAR(128) UNIQUE NULL` في كل كيان مرحّل لضمان التتبع وعدم التكرار (Idempotent Migration).

### أ. النواة التنظيمية والإعدادات (Organization, Lookups & Storage)
1. **`system_settings`**: وثيقة/صف مفرد (`id INT PK DEFAULT 1 CHECK (id = 1)`) لخصائص المنشأة (`facility_name`, `facility_name_en`, `affiliated_entity`, `country_name`, `primary_color`, `secondary_color`, `language`, `is_announcement_enabled`, `announcement_text`, `logo_file_id FK -> file_objects`, `report_hr_manager_name`, `report_exec_director_name`, `updated_at`).
2. **`lookup_items`**: جدول موحد للقوائم المرجعية المصنفة بـ `domain` (`entity_type`, `task_status`, `task_type`, `task_priority`, `employee_status`, `employee_role`, `corr_type`, `corr_priority`, `corr_status`, `corr_confidentiality`, `meeting_type`, `meeting_status`, `meeting_action_status`, `meeting_priority`, `risk_category`, `risk_status`, `risk_strategy`, `kpi_category`, `signature`):
   - الأعمدة: `id UUID PK`, `legacy_id VARCHAR(128)`, `domain VARCHAR(64) NOT NULL`, `code VARCHAR(64) NOT NULL`, `label VARCHAR(200) NOT NULL`, `description TEXT`, `color VARCHAR(32)`, `icon VARCHAR(64)`, `level INT`, `sort_order INT DEFAULT 0`, `is_active BOOLEAN DEFAULT TRUE`, `metadata JSONB`.
   - القيد: `UNIQUE (domain, code)`.
3. **`meeting_rooms`**: `id UUID PK`, `legacy_id`, `name VARCHAR(150) NOT NULL`, `capacity INT CHECK (capacity > 0)`, `location VARCHAR(200)`, `is_active BOOLEAN DEFAULT TRUE`.
4. **`file_objects`**: السجل المركزي لجميع الملفات في Object Storage بديلاً عن Base64:
   - الأعمدة: `id UUID PK`, `storage_bucket VARCHAR(128) NOT NULL`, `storage_key VARCHAR(512) NOT NULL UNIQUE`, `original_name VARCHAR(255) NOT NULL`, `mime_type VARCHAR(128) NOT NULL`, `size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0)`, `sha256 CHAR(64) NOT NULL`, `uploaded_by_user_id UUID FK -> users(id)`, `is_confidential BOOLEAN DEFAULT FALSE`, `created_at TIMESTAMPTZ DEFAULT NOW()`.
5. **`org_entities`**: الهيكل التنظيمي الهرمي الحي:
   - الأعمدة: `id UUID PK`, `legacy_id VARCHAR(128) UNIQUE`, `name VARCHAR(200) NOT NULL`, `entity_type_id UUID FK -> lookup_items(id)`, `parent_id UUID NULL FK -> org_entities(id) ON DELETE RESTRICT`, `branch_id UUID NULL FK -> org_entities(id)`, `manager_employee_id UUID NULL FK -> employees(id) ON DELETE SET NULL`, `manager_phone VARCHAR(32)`, `extension_number VARCHAR(32)`, `headcount_target INT DEFAULT 0`, `is_active BOOLEAN DEFAULT TRUE`, `created_at`, `updated_at`.
   - فائدة `branch_id` + جدول الإغلاق/المسار `path_ltree` أو Recursive CTE: تمكين فحص نطاق `branch` / `department` / `section` في استعلام واحد سريع.

### ب. الهوية والصلاحيات والجلسات (IAM, RBAC & Sessions)
6. **`roles`**: `id UUID PK`, `legacy_id UNIQUE`, `code VARCHAR(64) UNIQUE NOT NULL`, `name VARCHAR(150) NOT NULL`, `description TEXT`, `is_system_admin BOOLEAN DEFAULT FALSE`, `created_at`, `updated_at`.
7. **`role_module_permissions`**:
   - الأعمدة: `id UUID PK`, `role_id UUID NOT NULL FK -> roles(id) ON DELETE CASCADE`, `module_id VARCHAR(64) NOT NULL`, `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`, `can_export`, `can_view_confidential`, `can_assign`, `can_reopen`, `can_view_audit_log` (كلها `BOOLEAN NOT NULL DEFAULT FALSE`), `data_scope VARCHAR(16) NOT NULL CHECK (data_scope IN ('all','branch','department','section','own'))`.
   - القيد: `UNIQUE (role_id, module_id)`.
8. **`role_permission_targets`** (تفكيك `scopeTargetIds`): `id UUID PK`, `role_permission_id UUID FK -> role_module_permissions(id) ON DELETE CASCADE`, `org_entity_id UUID FK -> org_entities(id) ON DELETE CASCADE`, `UNIQUE (role_permission_id, org_entity_id)`.
9. **`role_field_permissions`** (تفكيك `fields`): `id UUID PK`, `role_permission_id UUID FK -> role_module_permissions(id) ON DELETE CASCADE`, `field_key VARCHAR(128) NOT NULL`, `access_level VARCHAR(16) NOT NULL CHECK (access_level IN ('hidden','read_only','write'))`, `UNIQUE (role_permission_id, field_key)`.
10. **`users`**:
    - الأعمدة: `id UUID PK`, `legacy_id UNIQUE`, `username VARCHAR(80) UNIQUE NOT NULL`, `email VARCHAR(255) UNIQUE NOT NULL`, `password_hash TEXT NOT NULL`, `must_reset_password BOOLEAN NOT NULL DEFAULT FALSE`, `employee_id UUID NULL UNIQUE FK -> employees(id) ON DELETE SET NULL`, `role_id UUID NOT NULL FK -> roles(id) ON DELETE RESTRICT`, `primary_org_entity_id UUID NULL FK -> org_entities(id)`, `avatar_file_id UUID NULL FK -> file_objects(id)`, `status VARCHAR(16) NOT NULL CHECK (status IN ('active','inactive','locked'))`, `failed_login_attempts INT DEFAULT 0`, `locked_until TIMESTAMPTZ`, `last_login_at TIMESTAMPTZ`, `created_at`, `updated_at`.
11. **`user_sessions`**: `id UUID PK`, `user_id UUID NOT NULL FK -> users(id) ON DELETE CASCADE`, `refresh_token_hash CHAR(64) UNIQUE NOT NULL`, `ip_address INET`, `user_agent TEXT`, `expires_at TIMESTAMPTZ NOT NULL`, `revoked_at TIMESTAMPTZ`, `created_at`.

### ج. الموظفون والموارد البشرية الأساسية (Employees)
12. **`employees`**: `id UUID PK`, `legacy_id UNIQUE`, `employee_code VARCHAR(64) UNIQUE`, `full_name VARCHAR(200) NOT NULL`, `job_title VARCHAR(150) NOT NULL`, `role_label VARCHAR(150)`, `org_entity_id UUID NOT NULL FK -> org_entities(id) ON DELETE RESTRICT`, `email VARCHAR(255) UNIQUE`, `phone VARCHAR(32)`, `address TEXT`, `photo_file_id UUID NULL FK -> file_objects(id)`, `status VARCHAR(16) NOT NULL CHECK (status IN ('active','on_leave','inactive'))`, `deleted_at TIMESTAMPTZ`, `created_at`, `updated_at`.
13. **`employee_org_memberships`** (تفكيك `OrgEntity.members` ودعم انتماء الموظف لأكثر من لجنة/وحدة): `employee_id UUID FK -> employees(id) ON DELETE CASCADE`, `org_entity_id UUID FK -> org_entities(id) ON DELETE CASCADE`, `is_primary BOOLEAN DEFAULT FALSE`, `PRIMARY KEY (employee_id, org_entity_id)`.
14. **`employee_documents`**: `id UUID PK`, `legacy_id`, `employee_id UUID NOT NULL FK -> employees(id) ON DELETE CASCADE`, `file_id UUID NOT NULL FK -> file_objects(id)`, `document_name VARCHAR(255) NOT NULL`, `document_type VARCHAR(64)`, `issued_date DATE`, `created_at`.
15. **`employee_assessments`**: `id UUID PK`, `legacy_id`, `employee_id UUID NOT NULL FK -> employees(id) ON DELETE CASCADE`, `assessed_by_user_id UUID FK -> users(id)`, `assessment_date DATE NOT NULL`, `score NUMERIC(5,2) NOT NULL CHECK (score >= 0 AND score <= 100)`, `grade VARCHAR(32) NOT NULL`, `criteria JSONB NOT NULL`, `comments TEXT`, `created_at`.

### د. المهام والتكليفات (Tasks & Workflow)
16. **`tasks`**: `id UUID PK`, `legacy_id UNIQUE`, `title VARCHAR(300) NOT NULL`, `description TEXT`, `task_type_id UUID FK -> lookup_items(id)`, `priority VARCHAR(16) NOT NULL CHECK (priority IN ('low','medium','high','critical'))`, `status_id UUID NOT NULL FK -> lookup_items(id)`, `assignee_employee_id UUID NULL FK -> employees(id) ON DELETE SET NULL`, `org_entity_id UUID NOT NULL FK -> org_entities(id) ON DELETE RESTRICT`, `created_by_user_id UUID FK -> users(id)`, `source_meeting_action_id UUID NULL FK -> meeting_action_items(id) ON DELETE SET NULL`, `start_date DATE`, `due_date DATE NOT NULL`, `actual_completion_date DATE`, `progress SMALLINT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100)`, `version INT NOT NULL DEFAULT 1`, `deleted_at TIMESTAMPTZ`, `created_at`, `updated_at`.
17. **`sub_tasks`**: `id UUID PK`, `task_id UUID NOT NULL FK -> tasks(id) ON DELETE CASCADE`, `title VARCHAR(300) NOT NULL`, `is_completed BOOLEAN DEFAULT FALSE`, `assignee_employee_id UUID NULL FK -> employees(id)`, `org_entity_id UUID NULL FK -> org_entities(id)`, `sort_order INT DEFAULT 0`.
18. **`task_comments`**: `id UUID PK`, `task_id UUID NOT NULL FK -> tasks(id) ON DELETE CASCADE`, `author_user_id UUID NOT NULL FK -> users(id)`, `body TEXT NOT NULL`, `created_at TIMESTAMPTZ DEFAULT NOW()`.
19. **`entity_attachments`** (جدول ربط موحد للمرفقات بدلاً من تكرار `Attachment[]` في المهام والمراسلات والاجتماعات والتعليقات): `id UUID PK`, `entity_type VARCHAR(32) NOT NULL`, `entity_id UUID NOT NULL`, `file_id UUID NOT NULL FK -> file_objects(id) ON DELETE CASCADE`, `created_at`.

### هـ. المراسلات والمعاملات (Correspondence)
20. **`correspondences`**: `id UUID PK`, `legacy_id UNIQUE`, `serial_number VARCHAR(64) UNIQUE NOT NULL`, `reference_number VARCHAR(64)`, `title VARCHAR(300) NOT NULL`, `content TEXT NOT NULL`, `sender_employee_id UUID NULL FK -> employees(id)`, `sender_org_entity_id UUID NOT NULL FK -> org_entities(id)`, `receiver_employee_id UUID NULL FK -> employees(id)`, `receiver_org_entity_id UUID NOT NULL FK -> org_entities(id)`, `parent_correspondence_id UUID NULL FK -> correspondences(id)` (لدعم الرد والتحويل المتسلسل), `type_id UUID NOT NULL FK -> lookup_items(id)`, `priority_id UUID NOT NULL FK -> lookup_items(id)`, `status_id UUID NOT NULL FK -> lookup_items(id)`, `confidentiality_id UUID NULL FK -> lookup_items(id)`, `template_id VARCHAR(32)`, `correspondence_date DATE NOT NULL`, `due_date DATE`, `qr_code TEXT`, `signature_file_id UUID NULL FK -> file_objects(id)`, `tags TEXT[]`, `is_starred BOOLEAN DEFAULT FALSE`, `version INT NOT NULL DEFAULT 1`, `deleted_at TIMESTAMPTZ`, `created_by_user_id UUID FK -> users(id)`, `created_at`, `updated_at`.
21. **`correspondence_distributions`**: `correspondence_id UUID FK -> correspondences(id) ON DELETE CASCADE`, `org_entity_id UUID FK -> org_entities(id) ON DELETE CASCADE`, `PRIMARY KEY (correspondence_id, org_entity_id)`.
22. **`correspondence_directives`**: `id UUID PK`, `correspondence_id UUID NOT NULL FK -> correspondences(id) ON DELETE CASCADE`, `author_user_id UUID NOT NULL FK -> users(id)`, `directive_text TEXT NOT NULL`, `created_at TIMESTAMPTZ DEFAULT NOW()`.

### و. الاجتماعات والمحاضر (Meetings)
23. **`meetings`**: `id UUID PK`, `legacy_id UNIQUE`, `title VARCHAR(300) NOT NULL`, `type_id UUID NOT NULL FK -> lookup_items(id)`, `status_id VARCHAR(24) NOT NULL CHECK (status_id IN ('scheduled','ongoing','completed','cancelled'))`, `room_id UUID NOT NULL FK -> meeting_rooms(id) ON DELETE RESTRICT`, `meeting_date DATE NOT NULL`, `start_time TIME NOT NULL`, `end_time TIME NOT NULL`, `CHECK (end_time > start_time)`, `organizer_employee_id UUID NULL FK -> employees(id)`, `org_entity_id UUID NULL FK -> org_entities(id)`, `parent_meeting_id UUID NULL FK -> meetings(id)`, `minutes TEXT`, `version INT NOT NULL DEFAULT 1`, `deleted_at TIMESTAMPTZ`, `created_at`, `updated_at`.
24. **`meeting_attendees`**: `id UUID PK`, `meeting_id UUID NOT NULL FK -> meetings(id) ON DELETE CASCADE`, `employee_id UUID NULL FK -> employees(id)`, `attendee_name VARCHAR(200) NOT NULL`, `role_label VARCHAR(150)`, `org_entity_id UUID NULL FK -> org_entities(id)`, `is_present BOOLEAN DEFAULT FALSE`, `is_required BOOLEAN DEFAULT TRUE`, `approved_at TIMESTAMPTZ NULL`.
25. **`meeting_agenda_items`**: `id UUID PK`, `meeting_id UUID NOT NULL FK -> meetings(id) ON DELETE CASCADE`, `title VARCHAR(300) NOT NULL`, `duration_minutes INT CHECK (duration_minutes > 0)`, `presenter_name VARCHAR(200)`, `sort_order INT DEFAULT 0`.
26. **`meeting_action_items`**: `id UUID PK`, `legacy_id`, `meeting_id UUID NOT NULL FK -> meetings(id) ON DELETE CASCADE`, `task_title VARCHAR(300) NOT NULL`, `assignee_employee_id UUID NULL FK -> employees(id)`, `executing_org_entity_id UUID NULL FK -> org_entities(id)`, `follow_up_employee_id UUID NULL FK -> employees(id)`, `due_date DATE NOT NULL`, `actual_completion_date DATE`, `status_id VARCHAR(64) NOT NULL`, `priority VARCHAR(32)`, `progress SMALLINT DEFAULT 0 CHECK (progress BETWEEN 0 AND 100)`, `created_at`.

### ز. المخاطر والجودة والأرشيف والتدقيق والإشعارات
27. **`risks`**: `id UUID PK`, `legacy_id UNIQUE`, `title VARCHAR(300) NOT NULL`, `description TEXT NOT NULL`, `category_id UUID NOT NULL FK -> lookup_items(id)`, `status_id UUID NOT NULL FK -> lookup_items(id)`, `org_entity_id UUID NOT NULL FK -> org_entities(id)` (يصلح خلل `RisksModule.tsx:230`), `owner_employee_id UUID NULL FK -> employees(id)` (يصلح خلل `RisksModule.tsx:229`), `root_cause TEXT`, `linked_asset VARCHAR(255)`, `inherent_probability SMALLINT NOT NULL CHECK (inherent_probability BETWEEN 1 AND 5)`, `inherent_impact SMALLINT NOT NULL CHECK (inherent_impact BETWEEN 1 AND 5)`, `inherent_level VARCHAR(16) NOT NULL CHECK (inherent_level IN ('low','medium','high','critical'))`, `residual_probability SMALLINT NOT NULL CHECK (residual_probability BETWEEN 1 AND 5)`, `residual_impact SMALLINT NOT NULL CHECK (residual_impact BETWEEN 1 AND 5)`, `residual_level VARCHAR(16) NOT NULL CHECK (residual_level IN ('low','medium','high','critical'))`, `treatment_strategy_id UUID NULL FK -> lookup_items(id)`, `mitigation TEXT`, `due_date DATE`, `kri TEXT`, `notes TEXT`, `version INT NOT NULL DEFAULT 1`, `deleted_at TIMESTAMPTZ`, `created_at`, `updated_at`.
28. **`risk_treatment_plans`**: `id UUID PK`, `risk_id UUID NOT NULL FK -> risks(id) ON DELETE CASCADE`, `strategy_id UUID NOT NULL FK -> lookup_items(id)`, `description TEXT NOT NULL`, `owner_employee_id UUID NULL FK -> employees(id)`, `start_date DATE`, `end_date DATE`, `resources TEXT`, `completion_percentage SMALLINT DEFAULT 0 CHECK (completion_percentage BETWEEN 0 AND 100)`, `status VARCHAR(24) NOT NULL CHECK (status IN ('pending','in_progress','completed','delayed'))`.
29. **`quality_registries`** و**`quality_registry_fields`** (فصل `RegistrySchema` عن `settings/global`):
    - `quality_registries`: `id UUID PK`, `legacy_id UNIQUE`, `name VARCHAR(200) NOT NULL`, `icon_name VARCHAR(64)`, `include_patient_info BOOLEAN DEFAULT FALSE`, `kpi_name VARCHAR(255) NOT NULL`, `target_value VARCHAR(64) NOT NULL`, `category_id UUID FK -> lookup_items(id)`, `owner_org_entity_id UUID FK -> org_entities(id)`, `numerator_label TEXT`, `denominator_label TEXT`, `factor VARCHAR(32)`, `best_direction VARCHAR(16) CHECK (best_direction IN ('higher','lower'))`.
    - `quality_registry_fields`: `id UUID PK`, `registry_id UUID NOT NULL FK -> quality_registries(id) ON DELETE CASCADE`, `field_key VARCHAR(64) NOT NULL`, `label VARCHAR(200) NOT NULL`, `field_type VARCHAR(24) NOT NULL`, `options_csv TEXT`, `is_required BOOLEAN DEFAULT FALSE`, `sort_order INT DEFAULT 0`.
30. **`quality_records`** و**`quality_action_plans`**:
    - `quality_records`: `id UUID PK`, `legacy_id UNIQUE`, `registry_id UUID NOT NULL FK -> quality_registries(id) ON DELETE RESTRICT`, `org_entity_id UUID NOT NULL FK -> org_entities(id)`, `patient_name VARCHAR(200)`, `mrn VARCHAR(64)` (مشفر/محمي بصلاحية سرية PII), `gender VARCHAR(16)`, `age VARCHAR(16)`, `age_unit VARCHAR(16)`, `diagnosis TEXT`, `field_values JSONB NOT NULL`, `created_by_user_id UUID FK -> users(id)`, `created_at`.
    - `quality_action_plans`: `id UUID PK`, `legacy_id UNIQUE`, `registry_id UUID NOT NULL FK -> quality_registries(id) ON DELETE CASCADE`, `org_entity_id UUID NOT NULL FK -> org_entities(id)`, `identified_gap TEXT NOT NULL`, `action_steps TEXT NOT NULL`, `assigned_employee_id UUID NULL FK -> employees(id)`, `due_date DATE NOT NULL`, `status VARCHAR(24) NOT NULL CHECK (status IN ('pending','in_progress','completed'))`, `created_at`.
31. **`archive_items`**: `id UUID PK`, `legacy_id UNIQUE`, `title VARCHAR(300) NOT NULL`, `item_type VARCHAR(32) NOT NULL CHECK (item_type IN ('meeting','report','correspondence'))`, `source_entity_id UUID NULL`, `org_entity_id UUID NULL FK -> org_entities(id)`, `item_date DATE NOT NULL`, `archived_at TIMESTAMPTZ DEFAULT NOW()`, `archived_by_user_id UUID FK -> users(id)`, `snapshot JSONB NOT NULL`, `pdf_file_id UUID NULL FK -> file_objects(id)`.
32. **`audit_logs`** (جدول Append-Only) + **`notifications`**:
    - `audit_logs`: `id UUID PK`, `occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `actor_user_id UUID NULL FK -> users(id)`, `actor_name VARCHAR(200)`, `actor_role VARCHAR(150)`, `org_entity_id UUID NULL`, `module VARCHAR(64) NOT NULL`, `action VARCHAR(24) NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE','APPROVE','EXPORT','LOGIN','LOGOUT','SECURITY'))`, `entity_type VARCHAR(64) NOT NULL`, `entity_id VARCHAR(128) NOT NULL`, `entity_name VARCHAR(300)`, `description TEXT`, `ip_address INET`, `device_info TEXT`, `severity VARCHAR(16) NOT NULL CHECK (severity IN ('info','warning','critical'))`, `status VARCHAR(16) NOT NULL CHECK (status IN ('success','failed'))`, `changes JSONB`.
    - `notifications`: `id UUID PK`, `recipient_user_id UUID NOT NULL FK -> users(id) ON DELETE CASCADE`, `title VARCHAR(255) NOT NULL`, `body TEXT`, `module VARCHAR(64)`, `entity_id UUID`, `is_read BOOLEAN DEFAULT FALSE`, `read_at TIMESTAMPTZ`, `created_at TIMESTAMPTZ DEFAULT NOW()`.

---

## 3. استراتيجية الفهارس (Indexing Strategy)

1. **فهارس المفاتيح الخارجية ونطاقات الوصول (`DataScope`)**:
   - فهارس مركبة `(org_entity_id, status_id, due_date)` على `tasks` و`correspondences` و`risks`.
   - فهارس `(org_entity_id, deleted_at)` على جميع الجداول التي تدعم الحذف المنطقي (`Partial Index: WHERE deleted_at IS NULL`) لتسريع القوائم بنسبة عالية.
2. **فهارس منع التعارض والترقيم**:
   - فهرس فريد على `correspondences(serial_number)`.
   - فهرس مركب `(room_id, meeting_date, start_time, end_time)` على `meetings` مع قيد استبعاد (`EXCLUDE USING gist` أو فحص معاملة) لمنع حجز قاعة مرتين في نفس الوقت.
3. **فهارس `JSONB` والبحث العربي**:
   - فهرس `GIN` على `quality_records(field_values)` للاستعلام داخل الحقول الديناميكية.
   - فهرس `B-Tree` على `audit_logs(occurred_at DESC)`, `audit_logs(module, action)`, و`audit_logs(actor_user_id)`.
   - فهرس `notifications(recipient_user_id, is_read, created_at DESC)` لتحميل عداد الإشعارات لحظياً.

---

## 4. مقتطف Prisma Schema المرجعي (Reference Only — غير منشور ككود)

```prisma
// Reference Architecture Artifact ONLY (HIMS-DB-001)
enum DataScope {
  all
  branch
  department
  section
  own
}

model OrgEntity {
  id               String      @id @default(uuid()) @db.Uuid
  legacyId         String?     @unique @db.VarChar(128)
  name             String      @db.VarChar(200)
  entityTypeId     String?     @db.Uuid
  parentId         String?     @db.Uuid
  parent           OrgEntity?  @relation("OrgTree", fields: [parentId], references: [id], onDelete: Restrict)
  children         OrgEntity[] @relation("OrgTree")
  branchId         String?     @db.Uuid
  managerEmployeeId String?    @db.Uuid
  isActive         Boolean     @default(true)
  employees        Employee[]
  tasks            Task[]
  risks            Risk[]
  @@index([parentId])
  @@index([branchId])
}

model Role {
  id            String                 @id @default(uuid()) @db.Uuid
  legacyId      String?                @unique @db.VarChar(128)
  code          String                 @unique @db.VarChar(64)
  name          String                 @db.VarChar(150)
  isSystemAdmin Boolean                @default(false)
  permissions   RoleModulePermission[]
  users         User[]
}

model RoleModulePermission {
  id               String                 @id @default(uuid()) @db.Uuid
  roleId           String                 @db.Uuid
  role             Role                   @relation(fields: [roleId], references: [id], onDelete: Cascade)
  moduleId         String                 @db.VarChar(64)
  canView          Boolean                @default(false)
  canCreate        Boolean                @default(false)
  canEdit          Boolean                @default(false)
  canDelete        Boolean                @default(false)
  canApprove       Boolean                @default(false)
  canExport        Boolean                @default(false)
  canViewConf      Boolean                @default(false)
  canAssign        Boolean                @default(false)
  canReopen        Boolean                @default(false)
  canViewAuditLog  Boolean                @default(false)
  dataScope        DataScope              @default(department)
  targets          RolePermissionTarget[]
  fieldRules       RoleFieldPermission[]
  @@unique([roleId, moduleId])
}
```
