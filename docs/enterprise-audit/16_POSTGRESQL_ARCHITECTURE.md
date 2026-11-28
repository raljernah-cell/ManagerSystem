# 16 — معمارية PostgreSQL + NestJS + Prisma (HIMS-DB-001)

تحدد هذه الوثيقة التصميم المعماري المستهدف لمنظومة `HIMS / SHIFA ERP` استناداً إلى القرار المعماري **`ARCHITECTURAL DECISION — HIMS-DB-001`** القاضي باعتماد:
- **Frontend**: React 19 + TypeScript (الواجهات الحالية محفوظة دون تعديل في هذه المرحلة).
- **Backend**: NestJS (بنمط **Modular Monolith**).
- **Database**: PostgreSQL.
- **ORM**: Prisma.
- **Communication**: REST API (يُمنع منعاً باتاً أي اتصال مباشر من React إلى PostgreSQL).

---

## 1. تحليل البنية الحالية لـ Firebase Firestore (As-Is Analysis)

استناداً إلى الفحص الفعلي للشيفرة في `src/firebase.ts`, `src/hooks/useFirestoreCollection.ts`, `src/context/*`, `src/db/quality.ts`, و`firestore.rules`:

### أ. توصيف البنية القائمة
1. **الوصول المباشر من المتصفح (Direct Client-to-DB)**: تتصل شيفرة React مباشرة بـ Firestore (`ai-studio-3b06e0c0-52b1-4f96-bddb-b504f19a02a6`) مع قاعدة مفتوحة بالكامل (`firestore.rules:4-6`: `allow read, write: if true;`).
2. **نموذج المستندات غير المطبع (Denormalized / String-Coupled Documents)**:
   - المجموعات الـ 12 + وثيقة الإعدادات المفردة (`settings/global`) لا تستخدم مفاتيح خارجية حقيقية، بل تخزن أسماء نصية مكررة (مثل `department: "العناية المركزة"`, `assignee: "د. خالد العمري"`).
   - المصفوفات الفرعية مخزنة ككائنات متداخلة (Embedded Arrays) داخل الوثيقة الأم (`Task.subTasks`, `Task.comments`, `Meeting.attendees`, `Meeting.actionItems`, `Risk.treatmentPlans`, `Employee.documents`, `Employee.assessments`).
3. **آلية القراءة والكتابة الجماعية**:
   - تعتمد `useFirestoreCollection.ts:57-82` و`TaskContext.tsx:44-64` و`src/db/quality.ts:143-201` على إعادة قراءة المجموعة كاملة وكتابتها/حذفها دفعة واحدة (`writeBatch`)، مما يكسر حد الـ 500 عملية ويدمر التعديلات المتزامنة.
4. **تخزين الثنائيات والنصوص الضخمة داخل الوثائق**:
   - تخزن ملفات PDF (`ArchiveItem.pdfBase64`) والصور (`Employee.photo`, `Settings.logo`, `Correspondence.signatureImage`) والوثائق داخل المستندات، مع حذف صامت عند تجاوز 750KB في `sanitizeFirestore.ts:16-45`.

### ب. دوافع التحول إلى PostgreSQL + NestJS Modular Monolith
- **السلامة المرجعية (Referential Integrity)**: فرض `FOREIGN KEY` و`CHECK` و`UNIQUE` على مستوى المحرك بحيث لا يتكسر أي ربط بين الأقسام والموظفين والمهام والمراسلات عند إعادة التسمية.
- **عزل الأمن ومنطق الأعمال**: نقل المصادقة، فرض `RBAC` و`DataScope`، فحص صلاحيات الحقول (`Field-Level Security`)، وكتابة `audit_logs` إلى خادم NestJS بعيداً عن متناول المتصفح.
- **الاستعلامات التحليلية والترابطية**: دعم التجميعات (`JOIN`, `GROUP BY`, `Window Functions`) اللازمة للوحة القيادة ومؤشرات الجودة والوحدات السريرية الثماني المعلقة، دون قيود NoSQL.
- **المعاملات الذرية (ACID Transactions)**: تنفيذ العمليات المركبة (مثل: اعتماد محضر اجتماع -> توليد مهام متابعة -> إنشاء إشعارات -> أرشفة المحضر -> تسجيل التدقيق) ضمن معاملة ذرية واحدة (`prisma.$transaction`).

---

## 2. البنية المعمارية المستهدفة (Modular Monolith over REST API)

```text
+-----------------------------------------------------------------------------+
| 1. Frontend Layer — React 19 + TypeScript (Vite SPA)                        |
|  - استبدال useFirestoreCollection و Contexts بطبقة API Client (REST/JSON)   |
|  - إزالة استيرادات firebase/firestore من العميل بعد اكتمال الترحيل          |
|  - لا يوجد أي اتصال مباشر بـ PostgreSQL أو أسرار قاعدة البيانات في المتصفح  |
+--------------------------------------+--------------------------------------+
                                       | HTTPS / REST API (/api/v1/*)
                                       | Authorization: Bearer <JWT> + HttpOnly Refresh Cookie
                                       v
+-----------------------------------------------------------------------------+
| 2. Backend Layer — NestJS Modular Monolith                                  |
|                                                                             |
|  [Cross-Cutting Pipeline]                                                   |
|   JwtAuthGuard -> PermissionsGuard -> DataScopeInterceptor ->               |
|   FieldSecurityInterceptor -> ValidationPipe -> AuditLogInterceptor         |
|                                                                             |
|  [Domain Modules - Boundaries Isolated via Module Exports]                  |
|   +------------------+  +------------------+  +------------------+          |
|   | Auth & Sessions  |  | IAM & RBAC       |  | Org Structure    |          |
|   +------------------+  +------------------+  +------------------+          |
|   +------------------+  +------------------+  +------------------+          |
|   | HR & Employees   |  | Tasks & Workflow |  | Correspondence   |          |
|   +------------------+  +------------------+  +------------------+          |
|   +------------------+  +------------------+  +------------------+          |
|   | Meetings         |  | Risks & KRI      |  | Quality & OVR    |          |
|   +------------------+  +------------------+  +------------------+          |
|   +------------------+  +------------------+  +------------------+          |
|   | Archive & Files  |  | System Settings  |  | Audit & Notify   |          |
|   +------------------+  +------------------+  +------------------+          |
|   +------------------+  +------------------+                                |
|   | Reports & Export |  | AI Gateway       |                                |
|   +------------------+  +------------------+                                |
+-------------------+------------------------------------+--------------------+
                    | Prisma ORM (Connection Pool)       | S3 / MinIO / GCS SDK
                    v                                    v
+-----------------------------------+    +------------------------------------+
| 3. Data Layer — PostgreSQL 16+    |    | 4. Object Storage (Files/PDF/Img)  |
|  - Multi-schema logical grouping  |    |  - عقود، مرفقات، صور، PDF الأرشيف  |
|  - ACID, FK, Indexes, Audit Immut.|    |  - وصول عبر Signed URLs من NestJS  |
+-----------------------------------+    +------------------------------------+
```

### قواعد الاتصال وحدود الوحدات (Module Boundaries)
1. **اتصال REST API فقط**: جميع العمليات تمر عبر مسارات موحدة تحت `/api/v1/...` بصيغة JSON، وللمرفقات عبر `multipart/form-data` (رفع لـ Object Storage عبر NestJS أو Pre-signed URLs مصرح بها).
2. **Modular Monolith Discipline**:
   - لا يصل أي NestJS Module مباشرة إلى جداول وحدة أخرى إلا عبر **الخدمة المصدّرة (Public Service Interface)** أو **أحداث النطاق الداخلية (NestJS EventEmitter2)** مثل حدث `meeting.approved` أو `task.assigned`.
   - مثال: عند إنشاء سجل تدقيق، تُرسل الوحدات حدثاً أو تستدعي `AuditService.record(...)` دون تعديل جدول `audit_logs` مباشرة.

---

## 3. تصميم نظام المصادقة والصلاحيات (Authentication & Authorization)

### أ. المصادقة وإدارة الجلسات (Authentication)
1. **إلغاء كلمات المرور النصية وجلسة `localStorage`**:
   - تخزين `password_hash` باستخدام خوارزمية **`argon2id`** (أو `bcrypt` بتكلفة `>= 12`).
   - عند تسجيل الدخول (`POST /api/v1/auth/login`) عبر اسم المستخدم أو البريد وكلمة المرور:
     - يتحقق الخادم من `status === 'active'`، ثم يتحقق من `password_hash`، ويفحص قفل الحساب بعد محاولات فاشلة متكررة (`failed_login_attempts`, `locked_until`).
     - يصدر **Access Token (JWT)** قصير العمر (15 دقيقة) يحمل `sub` (User UUID)، و`sessionId`، و`roleId`.
     - يصدر **Refresh Token** عشوائياً طويل العمر (7 أيام) يُحفظ الـ Hash الخاص به في جدول `user_sessions` بالقاعدة ويُرسل للمتصفح داخل **`HttpOnly; Secure; SameSite=Lax` Cookie** (غير قابل للقراءة عبر JavaScript).
2. **تدوير الجلسات والإبطال الفوري (Revocation)**:
   - عند `POST /api/v1/auth/refresh` يتم تدوير الـ Refresh Token وإبطال القديم؛ وعند تعطيل مستخدم أو تغيير دوره في لوحة الإدارة تُبطل جميع جلساته النشطة في `user_sessions` فوراً.
3. **إجبار تغيير كلمة المرور بعد الترحيل**:
   - المستخدمون المرحلون من Firestore يُوسمون بـ `must_reset_password = true` لمنع استخدام كلمات المرور الضعيفة السابقة (`123`, `123456`).

### ب. نظام الصلاحيات متعدد الأبعاد (Multi-Dimensional RBAC)
يعكس المصفوفة الحالية في `AuthContext.tsx:5-46` ولكن بفرض صارم من الخادم (**Fail-Closed** — لا ارتداد إلى `Super Admin` ولا إرجاع `true` عند غياب الدور):

1. **المستوى 1 — صلاحية الوحدة والإجراء (`PermissionsGuard`)**:
   - ديكوريتر `@RequirePermission(moduleId, action)` على كل Endpoint في NestJS، يطابق `role_module_permissions` لـ 33 معرف وحدة/بطاقة إعدادات (`ModuleId`) وللإجراءات العشرة:
     `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`, `can_export`, `can_view_confidential`, `can_assign`, `can_reopen`, `can_view_audit_log`.
2. **المستوى 2 — نطاق البيانات (`DataScope` Enforcement in SQL/Prisma)**:
   - يُحقن `ScopeContext` من الموظف/المستخدم الحالي (`user.id`, `employee.id`, `department.id`, `branch_id`, `section_id`, `scopeTargetIds`) داخل `DataScopeService.buildWhereClause(...)` في كل استعلام:
     - `all`: بدون تصفية نطاق (باستثناء السجلات السرية إن لم يملك `can_view_confidential`).
     - `branch`: تقييد الاستعلام بـ `branch_id` التابع للفرع أو قائمة `role_permission_targets`.
     - `department`: تقييد بـ `department_id` للمستخدم (والأقسام الفرعية عند الحاجة حسب الشجرة أو `scope_targets`).
     - `section`: تقييد بـ `section_id` / الوحدة التنظيمية الدقيقة.
     - `own`: تقييد بالسجلات التي يكون المستخدم منشئها (`created_by_user_id`) أو المكلف بها (`assignee_employee_id`).
3. **المستوى 3 — أمان مستوى الحقول (`Field-Level Security`)**:
   - قراءة قواعد جدول `role_field_permissions` (`hidden`, `read_only`, `write`):
     - عند الإدخال (`CREATE`/`UPDATE`): رفض أي حقل مصنف `hidden` أو `read_only` في الحمولة برمز `403 Forbidden`.
     - عند الإخراج (`Serialization Interceptor`): إزالة الحقول المصنفة `hidden` تماماً من كائن الاستجابة قبل إرساله إلى المتصفح.

---

## 4. جرد خدمات الخلفية المطلوبة في NestJS (Backend Services Catalog)

بناءً على الوحدات الـ 18 المعلنة في `App.tsx:51-83` وتبويبات الإعدادات الـ 14 في `SystemSettingsModule.tsx:235-250`:

| الخدمة / الوحدة في NestJS | النطاق الوظيفي المسؤول عنه | الأولوية في البناء |
|---|---|---|
| `AuthModule` | تسجيل الدخول، إصدار وتدوير JWT/Refresh، قفل المحاولات، تغيير كلمة المرور | **P0 (تأسيسي)** |
| `IamModule` | إدارة المستخدمين، الأدوار، مصفوفة الصلاحيات، النطاقات، وصلاحيات الحقول + إبطال الجلسات | **P0 (تأسيسي)** |
| `AuditModule` | مستمع/Interceptor مركزي يسجل كافة التغييرات (`FieldChange`) وIP/UserAgent الحقيقي بشكل Append-Only | **P0 (تأسيسي)** |
| `StorageModule` | رفع وتنزيل الملفات (S3/MinIO/GCS)، التحقق من النوع والحجم، توليد Signed URLs | **P0 (تأسيسي)** |
| `OrgModule` | إدارة الشجرة الهرمية الحية للكيانات (`org_entities`) والربط بالمدراء والفروع والانتماء | **P1 (جوهري)** |
| `EmployeesModule` | ملفات الموظفين، التوثيق المربوط بـ Storage، تقييمات الأداء، والحالات | **P1 (جوهري)** |
| `SettingsModule` | إدارة الهوية المؤسسية والقوائم المرجعية (`Lookups`) مع صلاحيات `setting_*` الـ 15 | **P1 (جوهري)** |
| `TasksModule` | دورة حياة المهام، المهام الفرعية، التعليقات، سجل التغيير، والتكامل مع الاجتماعات | **P1 (جوهري)** |
| `CorrespondenceModule` | الترقيم التسلسلي الذري (`SELECT ... FOR UPDATE` / Sequence)، التوجيهات، الرد/التحويل، السرية | **P1 (جوهري)** |
| `MeetingsModule` | حجز القاعات ومنع التعارض، الحضور، جدول الأعمال، الاعتمادات، وتحويل التوصيات لمهام | **P1 (جوهري)** |
| `RisksModule` | مصفوفة المخاطر الكامنة والمتبقية، خطط المعالجة، مؤشرات KRI، وسجل تدقيق المخاطرة | **P1 (جوهري)** |
| `QualityModule` | منشئ السجلات (`registry_schemas`)، السجلات الديناميكية، خطط العمل، وحساب الاتجاهات الحية | **P1 (جوهري)** |
| `ArchiveModule` | الأرشفة الموحدة مع لقطات JSONB وروابط PDF في Object Storage | **P1 (جوهري)** |
| `SearchAndDashboardModule` | لوحة القيادة المجمعة (`CommandCenter` KPIs) والبحث الشامل المقيد بـ `DataScope` | **P1 (جوهري)** |
| `NotificationsModule` | محرك تنبيهات حقيقي مرتبط بالأحداث (مهام، مراسلات، مخاطر، اجتماعات) | **P2 (تشغيلي)** |
| `ReportsExportModule` | تصدير آمن عبر `exceljs` وPDF عربي من الخادم بدلاً من `xlsx@0.18.5` | **P2 (تشغيلي)** |
| `ClinicalGovernanceModules` | الوحدات الثماني قيد التطوير لاحقاً: `safety` (OVR), `documents`, `committees`, `hr`, `clinical`, `projects`, `reports` | **P3 (بعد الاعتماد)** |
| `AiGatewayModule` | بوابة آمنة لاستدعاء `@google/genai` مع Rate Limiting وحجب تسرب المفاتيح | **P3 (بعد الاعتماد)** |
