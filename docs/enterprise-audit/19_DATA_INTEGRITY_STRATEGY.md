# 19 — استراتيجية نزاهة البيانات والتحقق (Data Integrity Strategy)

تحدد هذه الوثيقة الضوابط الهندسية والاختبارية لضمان سلامة البيانات ودقتها وعدم فقدانها في مرحلتين: **(أ) أثناء الترحيل من Firestore إلى PostgreSQL**، و**(ب) أثناء التشغيل اليومي المستمر على NestJS + Prisma + PostgreSQL**.

---

## 1. ضوابط نزاهة البيانات أثناء الترحيل (Migration Integrity Controls)

### أ. التطابق الكمي والنوعي (Reconciliation Gates)
قبل السماح بـ Cutover، يجب أن يصدر محرك الترحيل تقرير مصالحة آلياً يثبت تحقق جميع الشروط التالية بنسبة **100%**:
1. **تطابق الأعداد (Row Count Parity)**:
   - عدد السجلات المصدرة من كل Collection في Firestore = عدد السجلات المدخلة في الجدول المقابل في PostgreSQL + عدد السجلات المستبعدة الموثقة (مثل السجلات التجريبية المستثناة بقرار إداري موثق فقط).
2. **تطابق المصفوفات الفرعية المفككة**:
   - مجموع `subTasks` و`comments` و`attendees` و`actionItems` و`treatmentPlans` و`documents` و`assessments` في Firestore = مجموع صفوف الجداول الفرعية في PostgreSQL.
3. **التحقق من البصمة الرقمية للملفات (Binary Checksum Integrity)**:
   - لكل ملف Base64 مستخرج إلى Object Storage، يتم حساب `SHA-256` قبل الرفع وبعد التحميل الاختباري للتأكد من عدم تلف أي ملف PDF أو صورة موظف أو توقيع رسمي.
4. **اختبار البقعة العشوائية والمطابقة الحقلية (Field-by-Field Diff Audit)**:
   - مقارنة عينة شاملة من السجلات المهيكلة بين الوثيقة الأصلية في Firestore ومخرج استعلام NestJS REST API للتأكد من عدم ضياع أي حقل أو تشوه الترميز العربي (`UTF-8`).

### ب. التعامل مع التناقضات الحالية المكتشفة في التدقيق
- **تصحيح أسماء الحقول أثناء التحويل**:
  - توحيد حقل الحالة في `risks` و`correspondence` إلى `status_id` مع مطابقة القيم الفاسدة أو القديمة إلى رموز `lookup_items` المعتمدة.
  - استخراج `owner_employee_id` و`org_entity_id` في `risks` من `actionOwner` و`linkedAsset` الحاليين لمعالجة الخلل المثبت في `RisksModule.tsx:229-230`.
- **حجر المراجع غير المطابقة (Quarantine Table)**:
  - عدم إسقاط أي سجل لغياب قسمه أو موظفه، بل تسجيله في جدول `migration_exceptions` ليتم ربطه بالمعرف الصحيح دون فقدان أصل السجل.

---

## 2. ضوابط نزاهة البيانات في التشغيل الإنتاجي (Runtime Integrity in PostgreSQL)

### أ. القضاء التام على مخاطر التزامن السابقة (`writeBatch` Loss)
1. **العمليات الذرية على مستوى الصف (`ACID Transactions`)**:
   - كل تعديل في NestJS يستهدف سجلاً واحداً أو عملية أعمال واحدة داخل `prisma.$transaction(async (tx) => { ... })`.
2. **القفل المتفائل (Optimistic Concurrency Control)**:
   - إضافة عمود `version INT NOT NULL DEFAULT 1` في الكيانات التشاركية (`tasks`, `correspondences`, `meetings`, `risks`, `org_entities`).
   - عند أي `PATCH / UPDATE`: يُشترط مطابقة `WHERE id = :id AND version = :clientVersion` مع زيادة `version + 1`؛ وإذا سبق مستخدم آخر بالتعديل يُرجع الخادم `409 Conflict` لتنبيه المستخدم ومنع الكتابة العمياء فوق عمل غيره.
3. **الترقيم التسلسلي الذري للمراسلات (Atomic Serial Numbering)**:
   - استخدام PostgreSQL `SEQUENCE` أو عداد محمي بقفل `SELECT ... FOR UPDATE` داخل معاملة إنشاء المراسلة لضمان عدم تكرار `serial_number` تحت الضغط المتزامن.

### ب. فرض السلامة المرجعية والقيود على مستوى المحرك
1. **منع الحذف الهدام (`ON DELETE RESTRICT` + Soft Delete)**:
   - منع حذف قسم أو موظف أو تصنيف مرجعي مرتبط بمهام أو مراسلات أو سجلات جودة قائمة على مستوى PostgreSQL (`RESTRICT`).
   - اعتماد الحذف المنطقي (`deleted_at TIMESTAMPTZ`) في الكيانات التشغيلية مع تصفية افتراضية (`WHERE deleted_at IS NULL`) في طبقة Prisma Middleware/Extension.
2. **التحقق من المدخلات في طبقتين**:
   - طبقة DTOs في NestJS (`class-validator` / `Zod`) لرفض القيم غير الصالحة برمز `400 Bad Request`.
   - طبقة PostgreSQL `CHECK` Constraints كخط دفاع أخير (مثل نطاق الاحتمالية والأثر `1..5`، نسبة الإنجاز `0..100`، و`end_time > start_time`).

### ج. حصانة سجل التدقيق والخصوصية السريرية (Audit & PII Integrity)
1. **جدول `audit_logs` غير قابل للتعديل أو الحذف (Immutable Append-Only)**:
   - إلغاء ميزة `clearAuditLogs` نهائياً من النظام.
   - سحب صلاحيتي `UPDATE` و`DELETE` عن مستخدم قاعدة البيانات الذي يستخدمه تطبيق NestJS على جدول `audit_logs` (السماح بـ `INSERT` و`SELECT` فقط).
   - تسجيل الفوارق الدقيقة (`changes JSONB`: القيمة القديمة والجديدة) تلقائياً عبر NestJS Interceptor مع `actor_user_id` و`ip_address` الحقيقي المستخرج من الخادم.
2. **حماية بيانات المرضى والسجلات السريرية (PII Isolation)**:
   - عزل حقول المريض في `quality_records` (`patient_name`, `mrn`) خلف صلاحية `can_view_confidential` ونطاق البيانات (`DataScope`)، وتطبيق التشفير أثناء السكون (Encryption at Rest) على PostgreSQL وObject Storage.

---

## 3. استراتيجية النسخ الاحتياطي والاسترداد (Backup & Recovery)

| الآلية | الغرض | المعيار التشغيلي المستهدف |
|---|---|---|
| **النسخ الاحتياطي الآلي اليومي + PITR** | استرداد قاعدة PostgreSQL إلى أي ثانية محددة عبر WAL Archiving | حفظ WAL مستمر مع اختبار استرداد دوري في بيئة معزولة |
| **توثيق لقطة ما قبل الترحيل (Pre-Migration Freeze Snapshot)** | نسخة مرجعية ثابتة لقاعدة Firestore + Object Storage قبل التحويل | بقاء Firestore للقراءة الاحتياطية لمدة لا تقل عن 14–30 يوماً بعد الإطلاق |
| **مراقبة فشل المهام والاختناقات** | كشف أخطاء القيود أو تعارض `409 Conflict` أو فشل رفع Object Storage | تنبيهات تشغيلية فورية وتوثيق في `audit_logs` |
