# 18 — خطة الترحيل من Firestore إلى PostgreSQL (Firestore Migration Plan)

تصف هذه الوثيقة الخطة الهندسية لنقل البيانات من قاعدة Firestore الحالية (`ai-studio-3b06e0c0-52b1-4f96-bddb-b504f19a02a6`) إلى PostgreSQL دون فقدان أي سجل، ودون حذف Firestore حالياً، مع ضمان استمرارية عمل المستشفى أثناء الانتقال.

> **قيد تنفيذي**: هذه الوثيقة خطة تصميمية معتمدة للمراجعة؛ يُمنع تنفيذ أي ترحيل فعلي أو حذف لأي بيانات قبل موافقة مالك المشروع واعتماد المخطط.

---

## 1. معمارية خط أنابيب الترحيل (Idempotent ETL Pipeline)

يعمل محرك الترحيل كأمر سطر أوامر معزول في NestJS CLI (`migration:run`) بنمط **Extract → Normalize & Resolve → Load → Reconcile**، ويعتمد على عمود `legacy_id` الفريد في كل جدول لضمان قابلية إعادة التشغيل بأمان (Idempotency) دون تكرار الصفوف.

### أ. الترتيب الطوبولوجي للتحميل (Topological Load Order)
لاحترام قيود `FOREIGN KEY` في PostgreSQL، يتم الترحيل وفق الترتيب الحتمي الآتي:

1. **المرحلة 1 — التهيئة والقوائم المرجعية**:
   - تفكيك وثيقة `settings/global` إلى: `file_objects` (الشعار إن وُجد)، `system_settings`، `lookup_items` (جميع التصنيفات والحالات والأولويات والتواقيع)، `meeting_rooms`، و`quality_registries` + `quality_registry_fields` (من `schemas`).
2. **المرحلة 2 — الهيكل التنظيمي الحي**:
   - تحميل `departments` على دفعتين: أولاً إنشاء كافة صفوف `org_entities` بدون `parent_id` و`manager_employee_id`، ثم تحديث `parent_id` و`branch_id` لكل كيان بعد التأكد من عدم وجود حلقات دائرية (Cycle Detection).
3. **المرحلة 3 — الأدوار والمصفوفات**:
   - تفكيك `app_roles` إلى `roles`, `role_module_permissions`, `role_permission_targets`, و`role_field_permissions`.
4. **المرحلة 4 — الموظفون وملفاتهم**:
   - تحويل `employees` مع ربط `org_entity_id`، وتفكيك `photo` و`documents` إلى `file_objects` + `employee_documents`، وتفكيك `assessments` إلى `employee_assessments`.
   - تحديث `org_entities.manager_employee_id` وملء `employee_org_memberships` من `OrgEntity.members`.
5. **المرحلة 5 — المستخدمون**:
   - تحويل `app_users` إلى `users` مع الربط بـ `role_id` و`employee_id` (بالمطابقة على البريد الإلكتروني أو الاسم الموثق).
6. **المرحلة 6 — الكيانات التشغيلية**:
   - `tasks` (+ `sub_tasks`, `task_comments`, `entity_attachments`)
   - `correspondence` (+ `correspondence_distributions`, `correspondence_directives`)
   - `meetings` (+ `meeting_attendees`, `meeting_agenda_items`, `meeting_action_items`)
   - `risks` (+ `risk_treatment_plans`, وربط `auditTrail` بجدول التدقيق أو سجل المخاطرة)
   - `records` → `quality_records` و`actionPlans` → `quality_action_plans`
7. **المرحلة 7 — الأرشيف وسجلات التدقيق**:
   - `archive` → `archive_items` (بعد استخراج `pdfBase64` إلى Object Storage)
   - `audit_logs` → `audit_logs`

---

## 2. آلية حل المراجع النصية والبيانات اليتيمة (Reference Resolution)

نظراً لأن Firestore يخزن أسماءً نصية بدلاً من معرفات (`department: "العناية المركزة"`, `assignee: "د. سارة أحمد"`):
1. **قاموس التطابق المسبق (Pre-Migration Lookup Map)**:
   - بناء خريطة تطبيع للنصوص العربية (توحيد الهمزات `أ/إ/آ -> ا`، التاء المربوطة، إزالة المسافات الزائدة) لمطابقة أسماء الأقسام في `org_entities` وأسماء الموظفين في `employees`.
2. **معالجة المراجع اليتيمة (Zero Data Loss Policy)**:
   - إذا ورد اسم قسم أو موظف في مهمة/مراسلة/مخاطرة قديمة ولم يعد موجوداً في `departments`/`employees`:
     - **يُحفظ السجل كاملاً** ولا يُرفض الترحيل.
     - يُربط بكيان افتراضي مؤرشف (`ORG-LEGACY-UNMAPPED`) أو حقل نصي احتياطي `legacy_assignee_name` / `metadata JSONB` ويُسجل في تقرير **استثناءات الترحيل (`migration_exceptions`)** لمراجعته وتصحيحه يدوياً من الإدارة.

---

## 3. استراتيجية نقل المستخدمين والمرفقات (Users & Attachments Migration)

### أ. استراتيجية نقل المستخدمين (`app_users` → `users`)
1. **عدم نقل كلمات المرور النصية الافتراضية أو المكشوفة ككلمات مرور دائمة**:
   - الحسابات التي تحتوي كلمات مرور نصية من النموذج الأولي (مثل `123` أو `123456`) لا تُفعّل بكلمات المرور تلك في الإنتاج.
   - أثناء الترحيل، يُولَّد لكل مستخدم `password_hash` عشوائي آمن بـ `argon2id` ويُضبط `must_reset_password = true` (أو يُرسل له رابط تفعيل/تعيين كلمة مرور جديدة عند أول دخول عبر مدير النظام أو البريد المؤسسي).
2. **الحفاظ على حالة الحساب والهوية**: نقل `username`, `email`, `status`, `last_login_at`, `role_id`, وتطبيع الارتباط الوظيفي بجدول `employees`.
3. **استبعاد البيانات الوهمية (Seed Filtering)**: فرز السجلات التجريبية (`DEFAULT_USERS` أو السجلات التجريبية التي ولدها `useFirestoreCollection` تلقائياً) بمراجعة قائمة معتمدة من مالك المشروع قبل الإدخال الإنتاجي.

### ب. استراتيجية نقل المرفقات والملفات (`Base64` → Object Storage)
تشمل 5 مصادر مثبتة في الكود:
- `ArchiveItem.pdfBase64` (`MeetingDetail.tsx:277`)
- `Employee.photo` و`EmployeeDocument.url` (`EmployeeDetailSlideOver.tsx:96-114`)
- `Correspondence.signatureImage` (`CorrespondenceForm.tsx:146`)
- `Settings.logo` (`SettingsContext.tsx:284`)
- أي مرفق مستقبلي في `Task.attachments` و`Meeting.attachments` و`Correspondence.attachments`

**خطوات التحويل**:
1. فك ترميز الـ Base64 Data URI (`data:<mime>;base64,<payload>`) والتحقق من تطابق الـ Magic Bytes مع الـ MIME Type.
2. حساب بصمة `SHA-256` لمنع التكرار (Deduplication) وللتحقق من سلامة النقل.
3. رفع الملف إلى **Object Storage** (مثل MinIO / S3 / GCS) تحت مسار منظم: `hims/{tenant|hospital}/{entity_type}/{uuid}.{ext}`.
4. إنشاء صف في جدول `file_objects` وربط `file_id` بالجدول المعني، ثم حذف سلسلة Base64 من الحمولة المهيكلة.
5. أما المرفقات الوهمية القديمة التي تحوي بيانات وصفية فقط (`id, name, size` بدون رابط/محتوى فعلي في Firestore) فتُسجل في `entity_attachments` بحالة `metadata_only` وتُدرج في تقرير الجرد.

---

## 4. استراتيجية استمرارية العمل أثناء الانتقال (Business Continuity & Cutover)

لضمان عدم توقف المستشفى وعدم فقدان أي معاملة أثناء الانتقال:

```text
[Phase 1: Parallel Staging & Shadow Load]
  Firestore (Live Production - Read/Write)
       |
       +---> Nightly/Hourly Snapshot ETL ---> PostgreSQL + NestJS (Staging Verification)
                                                (تشغيل اختبارات المطابقة والـ API دون تأثير على المستخدمين)

[Phase 2: Pre-Cutover Freeze & Delta Sync]
  إعلان نافذة صيانة قصيرة مجدولة (مثلاً ساعتان في وقت الذروة المنخفضة ليلاً)
  -> وضع الواجهة مؤقتاً في حالة Read-Only Banner (أو صيانة مجدولة)
  -> تنفيذ آخر ترحيل تفاضلي (Delta Sync) لكل السجلات المعدلة بعد آخر Snapshot
  -> تشغيل التحقق الآلي (Count + Checksum + FK Audit)

[Phase 3: Controlled Cutover & Safety Net]
  تحويل Frontend للاتصال بـ NestJS REST API (PostgreSQL) بدلاً من Firestore SDK
  -> إبقاء Firestore مجمداً كمرجع للقراءة فقط (Read-Only Standby) لمدة 14–30 يوماً
  -> عدم حذف بيانات Firestore إلا بعد اعتماد مالك المشروع وتجاوز فترة الاستقرار
```

### خطة التراجع (Rollback Plan)
- في حال اكتشاف خلل تشغيلي حرج خلال أول ساعات بعد التحويل (قبل بدء تعديلات واسعة لا يمكن التراجع عنها)، يمكن إعادة توجيه الواجهة لنسخة Firestore المتاحة أو استرجاع نقطة التوقف المحددة، بينما تظل بيانات PostgreSQL محفوظة للتشخيص.
- بعد بدء الكتابة الكثيفة في PostgreSQL، يكون التراجع عبر **معالجة الخلل للأمام (Roll-Forward Fix)** مع الاستفادة من النسخ الاحتياطي اللحظي لـ PostgreSQL.
