# 13 — خارطة طريق التنفيذ المرحلية (Implementation Roadmap)

تحدد هذه الخارطة التسلسل الهندسي الموصى به لإعادة تأهيل المنظومة والانتقال بها إلى الجاهزية الإنتاجية دون المخاطرة ببيانات أو تعطل متسلسل، وتبدأ بعد اعتماد مالك المشروع لهذا التدقيق.

---

## المرحلة 0: نظافة المستودع والاحتواء الأمني الفوري (Repo Hygiene & Immediate Containment)
**الهدف**: إزالة المخاطر الفورية وتنظيف بيئة الكود قبل أي تعديل معماري.

1. **تنظيف الجذر والحزم**:
   - أرشفة أو إزالة السكربتات المؤقتة الـ 34 (`*.cjs`, `*.js`) و`clear_db.ts` من جذر المستودع لمنع تشغيلها العرضي على قاعدة البيانات.
   - معالجة ثغرات `bun audit` الـ 22: إزالة أو استبدال `xlsx@0.18.5` (ثغرتان High بلا إصلاح) وتحديث الحزم أو تفعيل `server.ts` مع ترقية حزم `express`/`proxy-addr`.
2. **إغلاق الثغرات القاتلة في الوصول (Emergency Hardening)**:
   - إغلاق قاعدة `firestore.rules:4-6` المفتوحة (`allow read, write: if true;`) تمهيداً لربطها بالمصادقة.
   - إزالة ارتداد `roles[0]` (`AuthContext.tsx:291`) وارتداد `true` (`AuthContext.tsx:333`) واستبدالهما برفض الوصول الافتراضي.
   - إزالة حقل كلمة المرور النصية وكلمة المرور الافتراضية `'123456'` (`UsersManagementTab.tsx:166`) من كود العميل.

---

## المرحلة 1: بناء المصادقة الحقيقية وطبقة البيانات الذرية (Identity & Atomic Data Layer)
**الهدف**: تأسيس العمود الفقري الأمني والبياني للنظام.

1. **تشغيل Express BFF (`server.ts`) وتفعيل Firebase Auth**:
   - تفعيل `Firebase Authentication` في الواجهة (`src/firebase.ts`) والربط مع `firebase-admin` على الخادم للتحقق من الرموز وإدارة المستخدمين والأدوار.
   - إلغاء تخزين الجلسة الحساسة في `localStorage` (`shifa_auth_user`) والاعتماد على حالة Firebase Auth + رموز الجلسة.
2. **إعادة كتابة `firestore.rules`**:
   - فرض التحقق من الهوية (`request.auth != null`) ومنع الكتابة/الحذف المباشر في المجموعات الحساسة (`app_users`, `roles`, `audit_logs`) لغير المخولين أو حصرها في الخادم.
3. **استبدال آلية الحفظ الكاملة لـ `writeBatch`**:
   - إعادة بناء `useFirestoreCollection.ts` و`TaskContext.tsx` و`src/db/quality.ts` للعمل على مستوى الوثيقة المفردة (`addDoc`/`updateDoc`/`deleteDoc`) مع `onSnapshot` مقيد بـ `query/limit`، وإزالة التوليد التلقائي للبيانات الوهمية في الإنتاج (`useFirestoreCollection.ts:20-33`).

---

## المرحلة 2: التكامل المرجعي، إصلاح الأعطال الصامتة، وتفعيل RBAC الكامل
**الهدف**: جعل الوحدات العشر الحالية مترابطة وموثوقة فعلياً.

1. **إصلاح الأعطال الموثقة في الوحدات الحالية**:
   - إصلاح `CommandCenter.tsx:19-20,45-46` ليقرأ `statusId` ومعرفات الحالات الفعلية (`'in_progress'`).
   - إصلاح فلترة `DataScope` في `RisksModule.tsx:229-230` لمطابقة حقول نموذج `Risk` الفعلية.
   - استبدال `yearlyDataDb` الثابتة (`src/db/quality.ts:110-119`) بحسابات حية من `records`.
   - تفعيل أزرار الرد والتحويل في `CorrespondenceDetail.tsx:127-132` وإصلاح اسم المرسل الثابت في `CorrespondenceForm.tsx:143-144`.
2. **توحيد الهيكل التنظيمي الحي (Live Org Chart)**:
   - ربط الوحدات الست التي ما زالت تقرأ `initialOrgChart` الثابت (`TasksModule`, `TaskSlideOver`, `EmployeesModule`, `QualityModule`, `MeetingDetail`, `MeetingActions`) بمجموعة `departments` الحية عبر معرفات ثابتة (`departmentId`, `branchId`, `sectionId`).
3. **التنفيذ الكامل لـ RBAC و`DataScope` وسجل التدقيق**:
   - تفعيل النطاقين `branch` و`section` و`scopeTargetIds` في كافة الوحدات وفي بحث `Header.tsx`.
   - تعميم `getFieldPermission` على بقية الوحدات والتبويبات وتفعيل صلاحيات `setting_*` الـ 15 في `SystemSettingsModule.tsx`.
   - ربط `AuditLogContext` بكافة عمليات الإضافة/التعديل/الحذف في كل الوحدات ومنع مسح السجل (`clearAuditLogs`).
4. **نقل الملفات إلى Cloud Storage**:
   - ترحيل `pdfBase64` (`ArchiveContext`, `MeetingDetail`) ومرفقات وصور الموظفين (`EmployeeDetailSlideOver`) إلى `Firebase Storage` مع إزالة القطع الصامت من `sanitizeFirestore.ts`.

---

## المرحلة 3: محرك سير العمل، الإشعارات، وإكمال الوحدات والتصدير
**الهدف**: استكمال القدرات التشغيلية للمستشفى وسد الفجوات الوظيفية المعلنة.

1. **تفعيل محرك سير العمل والربط بين الوحدات**:
   - ربط توصيات `MeetingActions` بإنشاء مهام حقيقية في `TaskContext` مع تتبع ثنائي الاتجاه، وربط أرشفة المحاضر والمراسلات بـ `ArchiveContext` بشكل موحد.
2. **تطوير الإشعارات وتقارير التصدير الآمنة**:
   - استبدال الإشعارات الثابتة في `Header.tsx:203-264` بإشعارات حية مرتبطة بالأحداث.
   - استبدال `xlsx` بـ `exceljs` وتوحيد تصدير PDF الداعم للعربية في `ArchiveModule` و`MeetingModule`.
3. **إكمال تبويبات الإعدادات والوحدات الـ 8 المعلقة حسب الأولوية التشغيلية**:
   - الأولوية 1 (الحوكمة والجودة والسلامة): `safety` (OVR)، `documents`، `committees`.
   - الأولوية 2 (العمليات والموارد): `hr`، `clinical`، `projects`.
   - الأولوية 3 (الذكاء والتحليل): `reports`، `ai` (عبر `server.ts` و`@google/genai`) وتبويبي `notifications` و`integrations` في الإعدادات.

---

## المرحلة 4: تحسين الأداء، الاختبارات الآلية، والإطلاق الإنتاجي
**الهدف**: التحقق المنهجي من الجاهزية قبل التشغيل الفعلي.

1. **تحسين الأداء**:
   - تطبيق `React.lazy` لتقسيم حزمة البناء (`~3,781 kB`) وتجزئة `SystemSettingsModule.tsx` (~2,190 سطراً)، واستبدال `alert`/`confirm`/`window.open` بمكونات واجهة متسقة.
2. **الاختبارات والاعتماد**:
   - كتابة اختبارات قواعد Firestore (Rules Unit Tests) واختبارات التكامل للـ RBAC والـ Workflow واختبارات تحمل لـ >1,000 وثيقة.
   - تنفيذ خطة النسخ الاحتياطي والاسترداد (Backup & DR) ومراجعة معايير القبول في المستند `15_ACCEPTANCE_CRITERIA.md`.
