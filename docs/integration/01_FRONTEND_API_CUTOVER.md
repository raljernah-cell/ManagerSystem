# 01 — ربط واجهة React بـ PostgreSQL: المصادقة والمهام كنموذج أول

> **خطة العمل الحيّة وما تبقّى بأولويات ومعايير إغلاق: [`02_REMAINING_PLAN.md`](./02_REMAINING_PLAN.md).** هذا المستند سجل ترحيل، وليس خطة.
>
> الحالة: **كل الوحدات تعمل على PostgreSQL عبر REST API، وأُزيل Firebase بالكامل** (لا استيرادات، ولا حزمة `firebase` في `package.json`، ولا `firebase-applet-config.json`/`firestore.rules`). هذا المستند يوثّق الترحيل وما تبقّى من عمل وظيفي.

---

## 1. ما تم ربطه فعلياً

| الطبقة | الملف | ما تغيّر |
|---|---|---|
| عميل HTTP | `src/api/client.ts` | رمز وصول في الذاكرة، كوكي تحديث HttpOnly، تجديد تلقائي مرة واحدة عند 401، `ApiError` موحّد |
| بيانات مرجعية | `src/api/reference.ts` | `useOrgEntities` / `useEmployees` من `/reference/*` مع تخزين مؤقت داخل الوحدة |
| المصادقة | `src/context/AuthContext.tsx` | تسجيل دخول/خروج/استعادة جلسة عبر API، صلاحيات ونطاق وأمن حقول من الخادم |
| المهام | `src/context/TaskContext.tsx` | قراءة من `GET /tasks`، وتحويل كل تعديل محلي إلى `POST/PATCH/DELETE` + مسارات المهام الفرعية والتعليقات |
| نموذج الإنشاء | `src/components/tasks/CreateTaskModal.tsx` | قوائم الإدارات والموظفين من قاعدة البيانات بدل Firestore |
| التمهيد | `src/App.tsx` | شاشة "جاري التحقق من الجلسة" أثناء استعادة الكوكي |
| الشبكة | `vite.config.ts` | بروكسي `/api` → `http://127.0.0.1:4000` ليبقى الكوكي من نفس الأصل، وقائمة مضيفين من `VITE_ALLOWED_HOSTS` |
| مرجعية النماذج | `server/src/reference/reference.module.ts` | `GET /reference/org-entities` و`GET /reference/employees` لأي مستخدم موثّق (بدل اشتراط صلاحية وحدة الموظفين) |
| المهام الفرعية | `server/src/tasks/tasks.module.ts` | إضافة `POST /tasks/:id/subtasks` لتثبيت المهام الفرعية المنشأة من الواجهة |
| المرجع المقروء | `src/context/TaskContext.tsx` | `TSK-XXXXXX` مشتق من المعرّف لعرضه في الجداول والتقارير بدل UUID خام |
| قوائم المهام | `server/src/reference/reference.module.ts` + `src/api/taskLookups.ts` | `GET /reference/lookups` يعيد حالات/أنواع/أولويات المهام (UUID + code + label + color) لأي مستخدم موثّق؛ واجهة المهام تقرأ منها، وتبويباتها في الإعدادات تكتب عبر `POST/PATCH/DELETE /lookups` |
| التعليقات | `server/src/tasks/tasks.module.ts` | `POST /tasks/:id/comments` يرفض النص الفارغ بـ400 (`EMPTY_COMMENT`) لأن المرفقات لا تُرفع بعد |

### ضمانات أمنية جديدة في الواجهة

1. **لا يوجد رمز في `localStorage`**: الرمز في الذاكرة فقط، والتحديث عبر كوكي `HttpOnly` لا يقرأه JavaScript.
2. **المنع بالافتراض**: `hasPermission` يعيد `false` عند غياب الوحدة — أُزيل الارتداد القديم إلى `roles[0]` وإلى `true`.
3. **الصلاحيات من الخادم**: `currentRole.permissions` تُبنى من `/auth/me`، فلا يستطيع المتصفح رفع صلاحياته.
4. **أمن الحقول** يُقرأ من `fields` القادمة من الخادم؛ والخادم يرفض كتابة الحقول المحجوبة بـ403 حتى لو تلاعب المتصفح.

---

## 2. عقود التحويل (مهم لأي وحدة لاحقة)

الواجهة تستخدم أنواع `Task` النصية القديمة، والخادم يستخدم معرفات UUID ومفاتيح مرجعية. التحويل في `TaskContext`:

| حقل الواجهة | في PostgreSQL | آلية التحويل |
|---|---|---|
| `status` (مثل `in_progress`) | `statusId` UUID | `lookup_items(domain=task_status).code` ↔ `id` |
| `type` (مثل `مشروع`) | `taskTypeId` | مطابقة `label` أو `code` |
| `assignee` (اسم) | `assigneeEmployeeId` | `employees.full_name` → `id`؛ غير المعروف يصبح `null` |
| `department` (اسم) | `orgEntityId` | `org_entities.name` → `id`؛ وعند الغياب يستخدم الخادم قسم المستخدم |
| `subTasks[].completed` | `sub_tasks.is_completed` | `POST /tasks/:id/subtasks` و`PATCH .../subtasks/:sid` |
| `comments[]` | `task_comments` | `POST /tasks/:id/comments` |
| `history[]` | — | **غير مخزّن**؛ يُقرأ من `GET /audit-logs` (خطوة لاحقة) |

**دلالة مهمة:** زر "حذف/إغلاق" في `TasksModule` لا يحذف الصف؛ يغيّر الحالة إلى `closed_non_final` — لذلك يُترجم إلى `PATCH` وليس `DELETE`. الحذف الحقيقي في الخادم حذف منطقي (`deleted_at`).

---

## 3. ما تبقّى من الوحدات

الأولوية تعتمد على المخاطر: كل وحدة تُرحّل بنفس النمط (عميل → سياق → إزالة استيراد Firestore)، مع بقاء Firestore للقراءة فقط حتى اكتمال المقارنة.

### 3.1 الهيكل التنظيمي والموظفون — **منجَز**

| البند | الحالة |
|---|---|
| `DepartmentsModule` | **منجَز** — يقرأ ويكتب عبر `/org-entities` (قسم 3.12) |
| `EmployeesModule` | **منجَز** — يقرأ `GET /employees` ويكتب `POST/PATCH`، ونطاق البيانات يطبّقه الخادم بدل ترشيح العميل |
| `CreateEmployeeModal` | **منجَز** — الإدارات من `useOrgEntities()`، ويحفظ `orgEntityId` (مفتاح أجنبي) بدل اسم نصي |
| `EmployeeDetailSlideOver` | **منجَز** — الوثائق والتقييمات تُقرأ وتُكتب عبر `/employees/:id/documents` و`/employees/:id/assessments` (قسم 3.14) |
| الناقص | `photo` تحتاج ربطاً بمخزن الملفات؛ صورة الموظف معطّلة في النموذج حالياً بدل حفظها في الذاكرة بصمت |

**ملاحظات الترحيل:**

- `employee_code` اختياري، فالجداول تعرضه إن وُجد وإلا أول 8 أحرف من الـUUID بدل رقم موظف وهمي.
- الخادم يرشّح `deletedAt: null` ويحوّل `DELETE` إلى أرشفة؛ لذلك البريد الإلكتروني لموظف مؤرشف يبقى محجوزاً — أُضيف تحويل `P2002` في `CrudService` إلى `400 DUPLICATE_VALUE` برسالة عربية تشرح ذلك بدل 500 صامت.
- فحص التكرار في الواجهة (اسم/جوال/بريد) صار يرمي خطأً يعرضه النموذج داخل النافذة، بدل `alert` ثم إغلاق صامت. الفحص يغطي الصفوف المحملة فقط (200 صف) والقيد الملزم الوحيد على الخادم هو تفرّد البريد (`400 DUPLICATE_VALUE`)، فاسم/جوال مكرران خارج تلك الصفوف يمرّان — قيد موثّق لا يُخفى.
- **مراجعة بعد الترحيل:** فلتر الأدوار تُشتق خياراته من صفوف الموظفين المحملة بدل قائمة `employeeRoles` النصية في الإعدادات (كانت لا تطابق `roleLabel` المخزّن، والدور الفارغ يظهر شريحة فارغة — صار «—»)؛ تصدير Excel يستخدم تسميات الحالات من الإعدادات بدل تصنيف «نشط / غير نشط» الذي كان يخلط إجازة بغير نشط؛ حُذف زر فلتر بلا معالج؛ ولا تُعرض بطاقة «لا يوجد موظفين» أثناء خطأ تحميل. في النموذج: الجوال صار اختياريًا ليطابق الخادم (الموظفون المزروعون بلا جوال كان تعديلهم مستحيلًا)، وحُذف الاختيار التلقائي لأول قسم (كان يسند الموظف الجديد إلى «الإدارة التنفيذية» بصمت)، وحُذف حقل `department` الذي كان يُرسل ولا يُستخدم.

### 3.2 المراسلات — **منجَز (النواة)**

- الخادم: `/correspondence` مع ترقيم تسلسلي ذرّي (`CORR-YYYY-NNNNNN`)، وربط الرد عبر `parentCorrespondenceId`.
- **منجَز:** `CorrespondenceModule` لم يبقَ فيه استدعاء Firestore؛ القراءة من `GET /correspondence` (أحدث 200، مرتّبة `correspondenceDate`)، والإنشاء `POST`، والأرشفة `PATCH {statusId}`، والحذف `DELETE` (أرشفة ناعمة). الملف الجديد `src/api/correspondence.ts` يحمل الخريطة والقوائم وتحديث الحالة.
- **القوائم من الـAPI:** أنواع/أولويات/حالات/درجات سرية المراسلات تُقرأ من `/reference/lookups` بنطاقات `corr_type,corr_priority,corr_status,corr_confidentiality` (أُضيفت إلى `FORM_DOMAINS` في `reference.module.ts`)، فلا تعتمد الشاشة على معرّفات Firestore النصية (`new`, `signed`, `normal`) التي كان الخادم سيرفضها. المقارنات في المجلدات ولوحة القيادة صارت على `code` (`registered`, `replied`, `archived`, `outgoing`, `urgent`, `very_urgent`).
- **النموذج يرسل حقول الخادم فقط:** الموضوع والنص والنوع والأولوية والسرية والجهة المستفيدة (`receiverOrgId` من شجرة الكيانات) والمستلم الاختياري (`receiverEmployeeId`) وموعد الرد، والمرسل من حساب المستخدم (`orgId`/`employeeId` أُضيفا إلى `UserAccount`)، والرقم التسلسلي يولّده الخادم. حُذفت من النموذج حقول لم تكن تُحفظ أصلًا (رقم مرجعي وهمي، مرفقات بلا معالج، قائمة توزيع، توقيع، زر «حفظ كمسودة» بلا معالج).
- **المجلدات:** لوحة القيادة، الوارد (كل غير المؤرشف)، الصادر (`type=outgoing`)، الأرشيف (`status=archived`). مجلد «سلة المهملات» حُذف لأن الـAPI لا يعيد المحذوف (الحذف أرشفة ناعمة).
- **تنظيف:** حُذفت `initialCorrespondence` من `src/data.tsx` (بيانات عرض تجريبية بلا قارئ بعد النقل) وأيقونات/استيرادات غير مستخدمة في مكونات المراسلات.
- **التوقيع والتوزيع والتوجيهات محفوظة (2026-12-05):** `PATCH /correspondence/:id/approval` يقبل `{ signatureFileId, directiveText, distributionOrgIds }` ويتحقق من وجود الملف والجهات، ثم يحفظ الثلاثة في أمر `update` واحد متداخل (ذرّي) ويسجل `APPROVE` في التدقيق ويعيد الصف كاملاً. `CORRESPONDENCE_CONFIG.include` صار يضم `signatureFile` و`distributions.orgEntity` و`directives.author`، فتُقرأ مع أي `GET` ولا تُفقد بعد إعادة التحميل. في الواجهة: زر «التوقيع والاعتماد» في `CorrespondenceDetail` يفتح `SignatureModal` (توقيع بالرسم + نص التوجيه + اختيار جهات من `/reference/org-entities`)، والصورة تُرفع إلى `/files` ثم تُربط بـ`signatureFileId`، وتُعرض عبر `fileObjectUrl` لأن الملف محجوب برمز الدخول.
- **المتبقي الوحيد في هذا القسم:** لا شيء؛ المرفقات مدعومة (قسم 3.11) وسجل التتبع الحقيقي هو `/audit-logs?module=correspondence`.
- **إصلاحان بعد الفحص بالمتصفح:** اسم المستلم في نص الخطاب يرجع إلى الجهة المستفيدة عند غياب `receiverEmployeeId` (كان يُطبع «سعادة / » فارغاً)، وحُذف زر التوقيع الوهمي من شاشة التفاصيل (كان يكتب `statusId: 'signed'` غير الموجود ويُظهر «اعتماداً» لا يُحفظ) واستُبدل بعبارة «لا يوجد توقيع رقمي محفوظ».

### 3.3 الاجتماعات — **منجَز (النواة)**

- الخادم: `/meetings` مع منع تعارض القاعات، و`POST /meetings/:id/actions/:actionId/convert-to-task`.
- **منجَز:** `MeetingModule` لم يبقَ فيه Firestore ولا بيانات `MOCK_MEETINGS` (حُذفت). القراءة `GET /meetings?pageSize=200&sort=meetingDate&order=desc`، والإنشاء `POST`، والحذف `DELETE` (أرشفة ناعمة)، وحفظ المحضر `PATCH {minutes}`. الملف الجديد `src/api/meetings.ts`.
- **تفاصيل الاجتماع تُقرأ فعلياً:** أُضيف إلى `MEETING_CONFIG.include` الحضور وأعضاء اللجنة والأجندة والتوصيات مع علاقاتها (المنفذ، المسؤول، المتابع)، وتُحوَّل في `toMeeting` إلى `Meeting.attendees/agenda/actionItems`، فلا تُفقد بطاقات العدّ ولا تبويبات التفاصيل. `statusId` هو `code` المخزّن على الصف (`scheduled`…) و`MeetingsDetail` يستقبل قوائم الأنواع/الحالات/القاعات من الـAPI لتطابق المعرّفات.
- **القوائم من الـAPI:** `meeting_type` و`meeting_status` عبر `/reference/lookups` (أُضيفا إلى `FORM_DOMAINS`)، والقاعات عبر `GET /meeting-rooms`، مع تعبئة الاختيارات الافتراضية بعد وصولها بدل معرّفات Firestore.
- **مسارات كتابة للأبناء:** أُضيفت إلى `MeetingsService` و`MeetingsController` (كلها تتحقق من رؤية الاجتماع عبر `getOne` وتكتب سجل تدقيق):
  - `POST/PATCH/DELETE /meetings/:id/attendees[/:attendeeId]` — الاسم والدور والقسم (`orgEntityId`) والحضور.
  - `POST/DELETE /meetings/:id/agenda[/:itemId]` — العنوان والمدة والمقدم، مع `sortOrder` تلقائي.
  - `POST/PATCH/DELETE /meetings/:id/actions[/:actionId]` — نص التوصية والمسؤول والجهة والمتابعة والاستحقاق والحالة والأولوية ونسبة الإنجاز.
- **الواجهة تكتب فوراً:** `MeetingDetail` يستدعي هذه المسارات عبر `src/api/meetings.ts` (إضافة/تبديل حضور/حذف) ويحدّث القائمة والتفاصيل من رد الخادم فقط؛ فشل أي كتابة يُعرض كرسالة ولا يُضاف الصف محلياً. القوائم المنسدلة للجهة/الموظف تُقرأ من `/reference/org-entities` و`/reference/employees`، وتُحفظ معرّفاتها لا أسماؤها.
- **حفظ المحضر:** زر «حفظ المحضر» يرسل `minutes` فقط وينتظر رد الخادم (لا مهلة وهمية)؛ رسالة النجاح تقول إن نص المحضر حُفظ وإن بقية التبويبات تُحفظ فور إضافتها. عند فشل `PATCH` تُعرض رسالة الخادم ولا يُقال إنه حُفظ.
- **المرفقات:** تبويب «المرفقات» في `MeetingDetail` يقرأ ويكتب عبر `/files` + `link` بمكوّن `AttachmentPanel` المشترك.
- **حُذف ما لا يُحفظ:** تبويب «الاعتمادات» ونافذة المرفقات القديمة وقسم رفع الملفات القديم أُزيلا من `MeetingDetail` (كانا يعدّلان حالة جلسة فقط). كذلك حُذف زر «أرشفة» وتبويب «الأرشيف» سابقاً لأنهما كانا يعتمدان Firestore مغلقة ويعلنان حفظاً غير حقيقي.
- **التحقق:** بالمتصفح على اجتماع حقيقي: إضافة بند محاور، ومشارك بقسمه، وتوصية بمسؤولها وجهتها، ثم تبديل الحضور، ثم إعادة تحميل الصفحة — بقيت الصفوف الأربعة كما هي؛ وبفحص API مستقل بقيت `attendees=1, agendaItems=1, actionItems=1` مع `isPresent=true` و`progress=40`.
- **تبسيطات أثناء المراجعة:** نوع `onUpdate` صار `(minutes) => Promise<void>` بدل تمرير كائن `Meeting` كامل يُهمل معظمه؛ المنظم/الجهة يُملآن من `currentUser.employeeId/orgId` عند الإنشاء (كانا `null`)؛ مسودة النموذج أصبحت دالة `emptyDraft()` بدل تكرار الكائن؛ التقويم يبدأ بالشهر الحالي (كان مايو 2024)؛ و«اليوم» صار تاريخاً محلياً (`toLocaleDateString('en-CA')`) بدل `toISOString()` الذي ينزلق يوماً بعد منتصف الليل.

### 3.4 المخاطر — **منجَز**

- الخادم: `/risks` + `/risks/:id/plans`، وأُضيف `PATCH /risks/:id/plans/:planId` لتحديث نسبة الإنجاز والحالة، وأُدرجت `treatmentPlans` (مع الاستراتيجية والمالك) في `RISK_CONFIG.include` لتُقرأ مع الخطر.
- القوائم: أُضيفت `risk_category` و`risk_status` و`risk_strategy` إلى `FORM_DOMAINS`، ويقرأ `src/api/risks.ts` معرّفاتها (UUID) من `/reference/lookups` — لا من خرائط `SettingsContext` المحلية.
- الواجهة: `RisksModule` و`RiskForm` لم يبقَ فيهما `useFirestoreCollection` ولا `initialRisks`. القراءة `GET /risks?pageSize=200`، والإنشاء `POST /risks`، و`RiskDetailModal` يحدّث نسبة إنجاز الخطة عبر الـAPI. «تاريخ الإنشاء» أُزيل من النموذج لأن الخادم يضبطه.
- **فلتر النطاق:** كان يفحص `risk.owner`/`risk.department` (غير موجودين في `Risk`) فيخفي كل الصفوف؛ صار يقارن `orgEntityId` بمقر المستخدم، والتقييد الحقيقي يطبّقه الخادم.
- **إضافة خطة من النافذة (2026-12-05):** `RiskDetailModal` صار فيه زر «خطة معالجة جديدة» ونموذج (الاستراتيجية، الوصف، تاريخا البدء والانتهاء، الموارد، نسبة الإنجاز) يستدعي `POST /risks/:id/plans` عبر `createRiskPlan` في `src/api/risks.ts`، ولا يُضاف الصف محلياً قبل رد الخادم؛ `addPlan` في الخادم يشتق الحالة من نسبة الإنجاز الابتدائية بدل `pending` الدائم (`0` معلّقة، `1–99` قيد التنفيذ، `100` مكتملة) ويعيد الخطة مع الاستراتيجية والمالك لتُعرض كما تُقرأ من `GET /risks/:id/plans`. الاشتقاق موحّد في `updatePlan` أيضًا: تغيير `completionPercentage` يضبط الحالة معه (والحالة الصريحة تُقبل فقط إن لم تُرسل نسبة، مثل «متأخرة» يدويًا)، و`updateRiskPlan` في الواجهة يعيد صف الخادم بدل تكرار حساب الحالة. ولم يبقَ في تبويب «خطط المعالجة» تنبيه «غير متاحة بعد».
- **متبقٍ:** `auditTrail` يُقرأ من `/audit-logs?module=risks`، وإسناد مالك الخطة من النافذة غير معروض بعد (الخادم يقبل `ownerEmployeeId`).

### 3.5 الجودة — **منجَز**

- الخادم: `/quality/registries` و`/quality/records` و`/quality/plans`.
- **ربط السجلات المحلية بالخادم:** `src/api/quality.ts` يطابق كل `RegistrySchema` مع صف `quality_registries` عبر `legacyId` (ثم الاسم)، وينشئ الصفوف الناقصة تلقائياً. السجلات وخطط العمل تحمل معرّف الواجهة في `legacyId` أيضاً، والسجل يُنشأ بـ`registryId` + `orgEntityId` (اسم القسم من `/reference/org-entities`) و`fieldValues`.
- **الواجهة:** `QualityModule` يقرأ ويكتب عبر `db.syncSchemas/getRecords/getActionPlans/saveRecords/saveActionPlans` (لا `localStorage`)، وقوائم الإدارات من `/reference/org-entities` بدل `initialOrgChart`.
- **تعديل وحذف:** سجلات الجودة وخطط العمل تُعدَّل عبر `PATCH /quality/records/:id` و`PATCH /quality/plans/:id` وتُحذف عبر `DELETE` بنفس المسار؛ الواجهة تُخفي الأزرار وفق `hasPermission('quality','edit'|'delete')` وتستخدم معرّف الخادم المحفوظ لكل صف.
- **المزامنة لا تحجب العرض:** إنشاء السجل المرجعي محاولة أفضل-جهد؛ فشل `POST /quality/registries` (403 لمستخدم بلا صلاحية إنشاء، أو رفض schema) يُتجاهل لذلك السجل فقط، وتُحمّل السجلات والخطط كل واحدة على حدة (`Promise.allSettled`) فلا يُخفي فشل أحدهما الآخر.
- **حقول المنشئ على الخادم (2026-12-04):** صارت تعريفات الحقول تُقرأ وتُكتب عبر `GET/PUT /quality/registries/:id/fields` من جدول `quality_registry_fields`؛ `src/api/quality.ts` يوفّر `fetchRegistrySchemas`/`saveRegistrySchema`/`deleteRegistrySchema`، و`SettingsContext` يحمّلها ويحفظها، و`RegistryBuilder` و`QualityModule` يقرآن منها. أُزيل مفتاح `schemas` من `preferences` (قراءة وحفظاً)، وحُذف `db.syncSchemas`، ويُهيّأ أي سجل قديم بلا حقول من البذرة عند أول تحميل. أُضيف عمودا `categoryLabel`/`ownerLabel` لـ`QualityRegistry` ليحفظ المنشئ التصنيف والمالك.
- **مؤشرات حيّة (2026-12-05):** حُذفت `yearlyDataDb` الثابتة، والرسم الشهري يقرأ `GET /quality/records/trend?months=6` (تجميع على الخادم حسب شهر `createdAt` مع نطاق البيانات نفسه)، ويعيد التحميل عند تغيّر فلتر القسم أو فلترَي التاريخ (`from`/`to` بنفس دلالة `applyFilters`) أو قائمة السجلات، ويُظهر مدى الفلترة في عنوانه الفرعي.
- ~~**متبقٍ:** لا يوجد مسار حذف لسجل/خطة من الشاشة~~ — **أُغلق:** أُضيفت أزرار التعديل/الحذف في `QualityModule` وأُبطل هذا البند في `85bb87b`.

### 3.6 الأرشيف — **الأولوية 3**

- الخادم: `/archive` (لقطة `snapshot` بصيغة JSONB).
- المنجَز: `ArchiveItem.pdfFileId` موجود في المخطط وعلاقة `FileObject`، و`pdfFileId` ضمن `writableFields`.
- **منجَز:** `ArchiveContext` تقرأ `GET /archive?pageSize=200` وتحذف عبر `DELETE /archive/:id` من `src/api/archive.ts`؛ حُذفت الكتابة إلى Firestore ودالة `addToArchive` غير المستخدمة. تحميل القائمة لا يعطّل الإقلاع: فشل الطلب (زائر غير مسجّل) يعطي أرشيفاً فارغاً.
- **منجَز:** بطاقة «ملف PDF المؤرشف» ترفع الملف إلى `/files` وتربطه بـ`archive` ثم تكتب `pdfFileId` عبر `PATCH /archive/:id`؛ وحذف الملف يمسح `pdfFileId` إن كان هو الملف المرتبط. `pdfBase64` لم يُعد يُنتجه العميل، والتنزيل بالبايتات من مخزن الملفات.

### 3.7 مركز القيادة — **منجَز**

- الواجهة: `CommandCenter` يستدعي `GET /dashboard/summary` وحده، وحُذفت استدعاءات `useFirestoreCollection` الخمسة. البطاقات من الرد: الموظفون النشطون، إنجاز المهام (`completed/total`)، المخاطر، المعاملات الجارية، اجتماعات الأسبوع، سجلات الجودة هذا الشهر. مخطط الحالات من `tasks.byStatus` بأسماء الحالات العربية، وأداء الأقسام محسوب من مهام `TaskContext` (الملخص لا يقدّم تفصيلاً حسب القسم). أخطاء الـAPI تظهر في بطاقة «حالة النظام».
- **متبقٍ سابق أُغلق:** `useFirestoreCollection` و`sanitizeFirestore` حُذفا، و`UsersManagementTab` يقرأ الإدارات من `/reference/org-entities`.
- **تسميات سجل التدقيق:** فلتر الموديول وعمود الجدول وتصدير CSV يستخدمون الآن معرّفات الـAPI (`auth`, `tasks`, `system_settings`, `setting_general`, `files`) مع تسميات عربية من `src/utils/auditModules.ts`؛ خيارات الفلتر تُشتق من الصفحة المحملة نفسها، فلا يبقى خيار لا يطابق أي صف.

### 3.8 الإعدادات والقوائم المرجعية — **منجَز (2026-12-05)**

- الخادم: `GET/PATCH /settings`، `/lookups`، `/meeting-rooms`.
- **منجَز:** `SettingsContext` يقرأ `GET /settings` ويكتب `PATCH /settings` (`src/api/settings.ts`). حقول الهوية صارت أعمدة، وبقية القوائم (تواقيع، حالات، `schemas`، فئات، قوائم المراسلات/الاجتماعات/المخاطر) في عمود `preferences` (JSONB) أُضيف بترحيل `20261204120000_settings_preferences`. حفظ الواجهة متوقف على وجود جلسة (`hasAccessToken`)، وشاشة الدخول تأخذ الاسم والشعار من `/reference/branding` العام.
- **منجَز:** `schemas` لم تعد تُحفظ في `preferences`؛ تعريفات الحقول في `quality_registry_fields` عبر `GET/PUT /quality/registries/:id/fields`، ومصدر الشاشات `SettingsContext` المحمّل من الـAPI (انظر 3.5).
- **منجَز:** قوائم حالات/أنواع/أولويات المهام انتقلت من `SettingsContext` إلى `GET /reference/lookups` عبر `src/api/taskLookups.ts`، وتقرأ منها الآن `TasksModule` و`TaskSlideOver` و`TaskBoard` و`TaskReportModal` و`TasksAnalytics` و`CreateTaskModal`. تخزين مؤقت واحد لكل جلسة، مع قائمة احتياطية مطابقة للـseed إن تعذّر الاتصال.
- **منجَز:** تبويبات حالات/أنواع/أولويات المهام في `SystemSettingsModule` تحرّر الآن `POST/PATCH/DELETE /lookups` مباشرة، وحُذفت القوائم الثلاثة من `SettingsContext` (الواجهة والحالة والحفظ في Firestore)، فلم يبقَ لها مصدر مزدوج. الحفظ عبر `refreshTaskLookups()` الذي يجدد التخزين المؤقت ويبلغ كل الشاشات، وتتحدث خرائط `code → UUID` في `TaskContext` عبر `subscribeTaskLookupChanges` بلا إعادة تحميل.
- **دلالة الحالات من القوائم:** صفوف `task_status` تحمل `metadata.phase` (`todo`, `in_progress`, `completed`, `delayed`, `postponed`, `closed`) في الـseed ويُعاد في `/reference/lookups`. بطاقات KPI في `TasksModule` وتجميع الحالات و`getDateStatus()` تُشتق من هذه الأطوار بدل أكواد مثل `completed` و`cancelled`. صف بلا `metadata.phase` لا يُخمَّن طوره من `code`: يظهر في الإعدادات «بلا طور» ولا يدخل أي مؤشر حتى يُختار له طور.
- **تنظيف بعد النقل:** `GET /settings` لم يعد يعيد `taskStatuses` و`taskTypes`؛ مصدرها الوحيد `/reference/lookups`، و`scripts/smoke.ts` يقرأ منها. وفلترة/ترتيب الصفوف صارت دالة واحدة `lookupRows()` تشارك فيها شاشات المهام وتبويب الإعدادات، و`refreshTaskLookups()` لا يبلّغ الشاشات إلا بعد وصول القراءة الجديدة (كان طلب سابق قيد التنفيذ قد يعيد الصفوف القديمة).
- **حقل الطور في الإعدادات:** تبويب حالات المهام يحرّر `phase` الآن: قائمة أطور في نموذج الإضافة وفي صف التعديل، تُحفظ في `metadata.phase` عبر `POST/PATCH /lookups` (و`PATCH` يدمج الطور في `metadata` الحالي بدل استبداله). الحالات المضافة من الواجهة صارت تُحتسب في KPI و`getDateStatus()`، وصف بلا طور يُظهر «بلا طور — لا تُحتسب في المؤشرات» بدل أن يختفي صامتاً.
- **مصدر واحد للأطوار يخدم الواجهة أيضاً:** `server/src/common/lookups.ts` يعرّف `TASK_STATUS_PHASES` و`TaskStatusPhase` و`TaskStatusPhaseOption`، ويعيد `GET /reference/lookups` الحقل `phases` من `TASK_STATUS_PHASE_OPTIONS`. الواجهة لم تعد تحتفظ بقائمة أطوار محلية: `statusPhaseOptions()` في `src/api/taskLookups.ts` تُملأ من رد الـAPI كما هو (وقائمة احتياطية مطابقة تُستخدم فقط حتى أول رد أو عند فشله)، و`SystemSettingsModule` يبني منها القائمتين المنسدلتين و`phaseLabel()`. إضافة طور جديد على الخادم وحده تكفي لظهوره في الواجهة، ولا يمكن أن تعرض الواجهة طوراً يرفضه فحص الكتابة.
- **رفض الأطوار والبيانات المجهولة:** الخادم يرفض أي طور غير معروف في `metadata.phase` لصفوف `task_status` (`POST/PATCH /lookups`) بـ`400 UNKNOWN_STATUS_PHASE` ورسالة عربية تسرد الأطوار المتاحة، ويرفض `metadata` غير الكائنية (نص، رقم، منطقي، مصفوفة) على صفوف `task_status` بـ`400 INVALID_STATUS_METADATA` قبل الوصول لقاعدة البيانات، فلا يمكن تخزين صف لا تستطيع كل القارئات تفسيره. `metadata: null` أو غيابه و`phase: null` كلها تعني «صف بلا طور» ولا تُرفض؛ المرفوض هو نوع غير كائن أو طور خارج القائمة.
- **ضمان وقت الترجمة في كل بناء:** `server/tsconfig.seed.json` يفحص `prisma/seed.ts` بـ`noEmit`، و`npm run build` و`npm run typecheck` يشغّلانه بعد بناء `src`، و`npm run typecheck:seed` يشغّله وحده. لذلك إضافة طور غير موجود في `TASK_STATUS_PHASES` إلى الـseed تُفشل البناء برسالة `TS2322` بدل أن تُكتشف وقت التشغيل.
- **سلوك الحذف:** `LookupsService.remove` يعيد `400 LOOKUP_IN_USE` برسالة عربية عند حذف عنصر مستخدم في سجلات، بدل خطأ مفتاح أجنبي 500، ويُعرض الخطأ في تبويب الإعدادات.
- **بقية القوائم نُقلت (2026-12-05):** `20261205130000_lookup_lists_from_preferences` نسخ ألوان/أيقونات/أوصاف/ترتيب `preferences` إلى صفوف `lookup_items` المطابقة بالكود، وأضاف نطاق `meeting_priority` الغائب، ونقل القاعات مع `facilities` إلى `meeting_rooms` (عمود JSONB جديد) باستبدال قاعات البذرة الثلاث بها — بعد تحويل اجتماعاتها إلى القاعة في الموضع نفسه — فلم تبقَ قاعات مكرّرة (3 قاعات لا 6)، ثم حذف ستة عشر مفتاحاً من `preferences`. `20261205133000_entity_type_levels` أعاد مستويات `entity_type` (1–5) بدل الصفر. `SettingsContext` يقرأ القوائم الآن من `GET /reference/lookups` و`GET /meeting-rooms` (عبر `src/api/lookups.ts`)، ويكتب تعديلات تبويبات الإعدادات إلى `POST/PATCH/DELETE /lookups` و`/meeting-rooms`، ولم يبقَ في `preferences` إلا الأسماء والتصانيف والتواقيع (`roleCriteria` خريطة معايير لا قائمة خيارات). أُضيفت نطاقات `employee_status` و`employee_role` و`kpi_category` و`meeting_action_status` و`meeting_priority` إلى قائمة `/reference/lookups` المسموحة، ويُعاد فيها `icon`/`description`/`level`.

### 3.11 تخزين الملفات — **منجَز**

- **وحدة `StorageModule`** (`server/src/storage/storage.module.ts`) فوق `FileObject` + `EntityAttachment`: لا بايتات في قاعدة البيانات، الصف يحمل البيانات الوصفية فقط والبايتات تُكتب تحت `STORAGE_DIR` (افتراضياً `server/.storage`، وهو مستثنى من Git) بمفتاح `yyyy/mm/<uuid><ext>`.
- **الـendpoints:** `POST /files` (multipart، حد `MAX_UPLOAD_BYTES` = 10MB)، `GET /files/:id` (بايتات بعد فحص الصلاحية)، `GET /files?entityType=&entityId=` (مرفقات سجل)، `POST /files/:id/link`، `DELETE /files/:id/link`، `DELETE /files/:id` (`400 FILE_IN_USE` ما دام مرفقاً).
- **الصلاحيات والنطاق:** الرفع يتطلب `canCreate` في أحد الوحدات التي تقبل مرفقات (`tasks`, `correspondence`, `meetings`, `risks`, `quality`, `archive`, `employees`, `system_settings`). القراءة مسموحة للرافع، أو لمن يملك `canView` على وحدة السجل **وكان السجل نفسه داخل نطاق بياناته**: يُترجم النطاق عبر `ScopeService` بنفس أعمدة `CrudConfig` التي تستخدمها وحدة السجل (`orgFields`/`assigneeField`/`creatorField`، و`employees` بأعمدتها)، فسجل خارج النطاق يعيد `403 OUT_OF_SCOPE` حتى مع `canView`، والملف المرتبط به يعيد `403 FILE_FORBIDDEN`. مدير النظام يتجاوز النطاق، والملف `isConfidential` يشترط `canViewConf` أيضاً. `link`/`unlink` يشترطان `canEdit` + نطاق السجل، و`link` يشترط كذلك رؤية الملف نفسه. كل رفع يُسجَّل في `audit_logs`.
- **لا ملفات بلا مراجع عند تبديل الشعار:** بعد كل `PATCH /settings` يحمل `logoFileId` مختلفاً، يُستدعى `StorageService.discardUnreferenced` للمعرّف السابق: يحذف الصف والبايتات إن لم يبقَ أي مرجع (`EntityAttachment` أو صورة/توقيع)، وإن كان لا يزال مرجعاً يتركه بلا خطأ (يمنع انتهاك مفتاح أجنبي).
- **قائمة أنواع مسموحة صريحة:** صور PNG/JPEG/WebP/GIF وPDF ونصوص/CSV وOffice/ZIP. `text/html` و`image/svg+xml` مرفوضان عمداً لأن التنزيل يخدم من أصل الـAPI؛ والملفات غير القابلة للعرض تُخدم بـ`Content-Disposition: attachment`.
- **الشعار خارج Firestore:** رفع الشعار في تبويب الهوية العامة يصبح `FileObject` ثم يُخزَّن معرّفه في `system_settings.logo_file_id` عبر `PATCH /settings`؛ `SettingsContext` يقرأ الشعار من `GET /reference/branding` (عام، ليعمل شاشة الدخول) ويعرضه من `GET /files/branding/logo` (عام)، ولم يبقَ في وثيقة Firestore حقل `logo` (يُحذف قبل الحفظ). إزالة الشعار تُفرغ `logoFileId`.
- **مرفقات المهام:** `TaskSlideOver` يعرض المرفقات من `GET /files?entityType=task&entityId=…` ويرفع عبر `POST /files` ثم `POST /files/:id/link`، والتنزيل يمر بالـAPI (بايتات + `blob:` URL) لأن الملفات ليست عامة. لا تُحفظ المرفقات داخل وثيقة المهمة.
- **الواجهة:** `src/api/storage.ts` (رفع/ربط/قائمة/تنزيل/حذف/`saveLogo`) و`apiUpload`/`apiBlob` في `src/api/client.ts` (رفع multipart وتنزيل بايتات بالـtoken).
- **منجَز:** مكوّن `AttachmentPanel` مشترك يعرض/يرفع/ينزّل/يفصل مرفقات المراسلات (في شاشة التفاصيل) والاجتماعات والمخاطر (تبويب «المرفقات») والأرشيف (بطاقة PDF). مرفقات التعليقات تُخزَّن بـ`entityType=task_comment` مع نطاق المهمة الأب، ويقبل `POST /tasks/:id/comments` الملفات في `attachmentFileIds` ويربطها بعد حفظ التعليق، ويعيدها `GET .../comments`.

### 3.9 سجل التدقيق — **منجَز**

- **الخادم هو الكاتب الوحيد:** لا يوجد أي مسار لتعديل أو حذف سجل التدقيق؛ `GET /audit-logs` وحده (بتصفية `module`/`actorUserId`/`from`/`to`) ويتطلب `canViewAuditLog` ويعيد 403 لغيره.
- **الواجهة قراءة فقط:** `AuditLogContext` يحمّل صفحة (200 صف) من `/audit-logs` ويحول صفوفها إلى `AuditLogEntry` (بما فيها `changes` كقائمة فروقات)، وحُذفت منه `logAction` و`clearAuditLogs` و`deleteAuditLog` والبيانات الوهمية `INITIAL_AUDIT_LOGS`. حُذفت أيضاً كل استدعاءات `logAction` من تبويبي المستخدمين والأدوار (الخادم يسجلها)، وزر «تفريغ السجل» وزر حذف الصف وزر «محاكاة سجل جديد». الشاشة تعرض حالة التحميل وخطأ الـAPI بدل جدول فارغ صامت.
- **قواعد Firestore مغلقة:** `firestore.rules` صارت `allow read, write: if false` — المتصفح ليس كاتباً موثوقاً بعد اليوم. الشاشات التي ما زالت تقرأ Firestore (الإعدادات العامة، الأرشيف، الجودة، مركز القيادة) ستفشل حتى تُرحَّل، وهذا مقصود كحافز لإغلاق الترحيل.
- **نظافة المستودع:** حُذفت 33 سكربتاً مؤقتاً (`patch_*.cjs`, `fix*.cjs`, `parse.js`…) و`clear_db.ts` من الجذر (بوابة AC-QA-01).

### 3.9 البحث العام في الترويسة — **منجَز**

- `Header` لم يبقَ فيه أي استدعاء Firestore: قراءاته الخمس انتقلت إلى `src/api/search.ts` الذي يجمع `/employees?pageSize=200&sort=fullName&order=asc` و`/risks` و`/meetings` و`/correspondence` و`/org-entities/tree`.
- التحميل كسول: يبدأ عند أول حرف في البحث لا عند فتح التطبيق، ويُخزَّن للجلسة. كل وحدة تُجلب وحدها، فوحدة بلا صلاحية (403) أو فاشلة تساهم بصفر صفوف ولا تُسقط القائمة؛ ويظهر «جارٍ تحميل البيانات…» في رأس القائمة أثناء الجلب.
- الحقول المعروضة من الـAPI فقط: الموظف (القسم من `orgEntity.name`)، الخطر (الدرجة بالعربية)، الاجتماع (`meetingDate` + `organizer.fullName`)، المعاملة (`serialNumber` + نوعها وحالتها — المرسل/المستلم غير مضمّنين في `/correspondence`)، والقسم (`manager.fullName`).
- قيد: البحث يقارن أول 200 صف في كل وحدة على العميل؛ السجلات الأقدم لا تظهر.

### 3.10 التنبيهات — **منجَز (2026-12-05)**

- الخادم: صندوق `/notifications` للقراءة والتحديد، و`NotificationsService.notify` يكتب التنبيه لمستخدم الموظف المستهدف.
- المولّد: إسناد/تغيير مكلّف مهمة (`tasks`)، إحالة/تغيير مستلم مراسلة (`correspondence`)، وارتفاع مستوى الخطر إلى مرتفع/حرج (`risks`)؛ مع رفض التنبيه الذاتي.
- الواجهة: `src/api/notifications.ts`، و`Header` يعرض الشارة والتصنيفات والوقت النسبي من الـAPI، والنقر يعلّم مقروءاً وينتقل للوحدة.

---

## 4. قيود معروفة في النموذج الأول

1. `Task.history` لا يُحفظ على الصف (السجل الحقيقي في `audit_logs`). تبويب "السجل" في `TaskSlideOver` يعرض مدخلات تُضاف محلياً أثناء الجلسة فقط، وتختفي عند أي إعادة تحميل — لا يُخزَّن منها شيء.
2. مرفقات المهام وتعليقاتها مدعومة عبر `EntityAttachment` + مخزن الملفات (قسم 3.11)؛ لا تُحفظ أي مرفقات في وثيقة المهمة أو في الجلسة.
3. إنشاء مستخدم من شاشة الإعدادات يمر بسياسة كلمة المرور الجديدة (10 أحرف)؛ القيمة الافتراضية القديمة `123456` سترفضها الخادم برسالة عربية واضحة.
4. حذف الأدوار غير متاح (لا يوجد Endpoint) — التعطيل يتم من شاشة المستخدمين.
5. حُذفت حزمة `firebase` من `package.json` مع `src/firebase.ts` و`firebase-applet-config.json` و`firestore.rules`، فلم يبقَ أي عميل Firestore في الواجهة.
6. سجلات/خطط الجودة في PostgreSQL عبر `/quality/records` و`/quality/plans`، وربط المعرّفات المحلية (`schema-*`, `REC-*`, `PLN-*`) بالـUUID عبر عمود `legacyId`. (الإعدادات والأرشيف أيضاً في PostgreSQL الآن.)

---

## 5. التحقق المنفذ (لاستخدامه كخط أساس)

| الفحص | النتيجة |
|---|---|
| `npx tsc --noEmit` (الواجهة) | 0 أخطاء |
| `npm run build` (الواجهة) | ناجح |
| `npm run build` + `npm run typecheck` (الخادم، يشملان فحص الـseed) | 0 أخطاء |
| `npm run typecheck:seed` مع طور مخالف في الـseed | يفشل كما هو مطلوب (`TS2322`) |
| `POST/PATCH /lookups` بـ`metadata` نص/رقم/مصفوفة/منطقي | `400 INVALID_STATUS_METADATA`، والصف يبقى دون تغيير |
| `GET /reference/lookups` | يعيد `phases` بالأزواج الستة (value + label) |
| `npm run test:smoke` | يغطي آلياً: أطوار الـAPI، `metadata` نص/رقم/منطقي/مصفوفة (400)، طور مجهول (400)، `phase: null` (201)، وكائنا صحيحاً (201) مع حذف صفوف الاختبار |
| تسجيل الدخول من المتصفح (`admin`) | ناجح وينتقل إلى مركز القيادة |
| إعادة تحميل الصفحة | الجلسة تُستعاد من كوكي `HttpOnly` بلا إعادة إدخال |
| وحدة المهام | تعرض مهام PostgreSQL مع الحالة والقسم والإسناد الصحيح |
| إنشاء مهمة من النموذج | أُنشئت وظهرت فوراً، وسُجلت في `Task` + `audit_logs` (actor + IP) |
| فلتر الإدارات داخل المهام | من `reference/org-entities` ويطابق أقسام القاعدة |
| رفع ملف ثم تنزيله عبر الـAPI | 201 ثم 200 ببايتات مطابقة (`sha256` محفوظ) واسم عربي سليم |
| تنزيل ملف بلا توكن | 401 |
| رفع `image/svg+xml` | `400 FILE_TYPE_NOT_ALLOWED` |
| حذف ملف مرفق بمهمة | `400 FILE_IN_USE`، ثم بعد `unlink` يحذف 200 |
| `entityType` غير مدعوم | `400 INVALID_ENTITY_TYPE` |
| الشعار: `PATCH /settings {logoFileId}` ثم `GET /reference/branding` | `logoPath` يعود، و`GET /files/branding/logo` عام يعيد الصورة؛ وبعد الإفراغ 404 |
| مستخدم بنطاق `own` لملف داخل نطاقه | تنزيل 200 وقائمة مرفقات 200 |
| نفس المستخدم لملف/سجل خارج نطاقه | تنزيل `403 FILE_FORBIDDEN`، والقائمة و`unlink` `403 OUT_OF_SCOPE`، و`link` 403 |
| تبديل الشعار ثم طلب الملف القديم | 404 وصف `FileObject` محذوف |
| إفراغ الشعار ثم طلب الملف | 404 وصف `FileObject` محذوف |
| `GET /audit-logs` بمستخدم بلا `canViewAuditLog` | 403، ولا وجود لمسار حذف/تعديل للسجل |
| `src/` بعد إزالة الكتابة من العميل | صفر مراجع لـ`logAction`/`clearAuditLogs`/`deleteAuditLog` |
| `firestore.rules` + `firebase-applet-config.json` + `src/firebase.ts` | حُذفت من المستودع |
| استيرادات `firebase` في `src/` | 0 (تحقق `grep`) |
| إقلاع الواجهة في المتصفح | 0 طلبات إلى `*.googleapis.com` (Firestore)، وكل الشبكة على `/api/v1` |
| `GET /settings` بعد تسجيل الدخول | 200 مع `preferences` (26 مفتاحاً) |
| `PATCH /settings {preferences}` ثم `GET` | القيم تعود كما كُتبت |
| `GET /archive?pageSize=200` | 200 (قائمة فارغة) بعد استعادة الجلسة |
| إقلاع بعد استعادة الجلسة | طلب `POST /auth/refresh` واحد ثم كل طلبات `/api/v1` = 200، بلا أي 401 |
| فتح شاشة الجودة | ينشئ 3 سجلات `quality_registries` بـ`legacyId` الصحيح، ثم `GET /quality/records` = 200 |
| حفظ سجل جودة من الواجهة | `POST /quality/records` 201 بـ`legacyId`، وظهر بعد إعادة تحميل الصفحة بقسمه وحقوله |
| خطة عمل عبر الـAPI ثم قراءتها | `POST /quality/plans` 201 بـ`legacyId` و`dueDate`، ثم تُقرأ في الشاشة |
| سكربتات الجذر المؤقتة + `clear_db.ts` | 0 ملف |
| `GET /dashboard/summary` (مدير) | 200: `tasks.total/completed/byStatus` بأسماء عربية، وبقية الوحدات |
| أنواع الكيان | `GET /reference/lookups?domain=entity_type` = 200 (5 أنواع، معرّفات UUID) |
| `GET /org-entities/tree` | 200: 5 كيانات، كل صف يحمل `entityType.label` و`_count.employees` |
| إنشاء/تعديل/حذف كيان | POST 201، PATCH 200 (`extensionNumber`, `isActive`), إعادة ربط الابن 200، DELETE 200، ثم GET 404 |
| تدقيق العمليات | 5 صفوف جديدة في `/audit-logs` بـ`module=departments` |
| إنشاء/تعديل موظف | POST 201، ثم بحث 200 يعيد القسم والدور، وPATCH 200 (`jobTitle`, `phone`, `status`) |
| حذف موظف | DELETE 200 `{soft:true}`، ثم البحث 0 و`GET /employees/:id` 404، و3 صفوف في سجل التدقيق |
| بريد موظف مؤرشف | إعادة استخدامه = `400 DUPLICATE_VALUE` برسالة عربية (كان 500) |
| مسارات بحث الترويسة الخمسة (بالاستعلامات نفسها) | 200: `employees` 4 صفوف، `org-entities/tree` 5، و`risks`/`meetings`/`correspondence` 0 (قاعدة التطوير بلا سجلات لها) |
| `Header` | صفر استيراد لـ`useFirestoreCollection`/`firebase` |
| `GET /reference/lookups?domain=corr_*` | 200: 15 صفاً (`corr_type` 3، `corr_priority` 3، `corr_status` 5، `corr_confidentiality` 4) |
| إنشاء مراسلة عبر `POST /correspondence` | 201 `CORR-2026-000002`، والقراءة 200 تعيد النوع/الحالة/الأولوية بأسمائها والجهتين |
| أرشفة مراسلة | PATCH 200 ثم `status.code=archived` في القراءة التالية |
| حذف مراسلة | DELETE 200 `{soft:true}`، ثم GET 404، وPATCH 404، و3 صفوف في `/audit-logs?module=correspondence` |
| `GET /correspondence` بلا توكن | 401 |
| إنشاء/أرشفة مراسلة **من المتصفح** | نموذج كامل: 201 `CORR-2026-000003`، وظهرت في الوارد والصادر، وفتح شاشة التفاصيل وأرشفتها أعادها إلى مجلد الأرشيف (الحالة `archived` في القاعدة) |
| شاشة تفاصيل المراسلة بعد الإصلاح | «سعادة / الإدارة التنفيذية» بدل اسم فارغ، ولا زر توقيع وهمي، وبلا أخطاء في الطرفية |
| `GET /reference/lookups?domain=meeting_type,meeting_status` | 200: 7 صفوف (`meeting_type` 3، `meeting_status` 4) |
| `GET /meeting-rooms` | 200: 3 قاعات بمعرّفات UUID |
| إنشاء/تعديل/حذف اجتماع (API) | POST 201، وصف يحمل النوع/القاعة/التاريخ وأعداد الحضور، PATCH `minutes` و`status` 200، ونطاق وقت معكوس = `400 INVALID_RANGE`، ثم DELETE 200 وGET 404 |
| جدولة اجتماع **من المتصفح** | 201، وظهرت البطاقة بالنوع «اجتماع إدارة» والحالة «مجدول» والقاعة الصحيحة، وحُذفت بعد الاختبار |
| شاشة تفاصيل الاجتماع | تُظهر القاعة والحالة من قوائم الـAPI بلا أخطاء، وبلا تبويب أرشيف أو زر أرشفة |
| حفظ محضر من المتصفح ثم إعادة تحميل | رسالة صريحة أن المحضر فقط حُفظ، والشريط التحذيري ظاهر، ونص المحضر موجود بعد `F5` |
| فلتر الموديول في سجل التدقيق | قيمه معرّفات الـAPI، وتسمياته عربية، وكل خيار يطابق صفوفاً محملة |
| `AuthService.refresh` | يدوّر الجلسة ويُبطل الرمز السابق (401 متوقع للرمز القديم) |

> ملاحظة تحقق: متصفح السحابة محجوب عن نطاق `*.style.dev` (يتطلب دخول المالك)، لذا تم تنفيذ فحص الواجهة على نطاق المعاينة `*.freebuff.site` بعد السماح به في إعداد Vite.

### 3.12 الهيكل التنظيمي — **منجَز**

- `DepartmentsModule` يقرأ `GET /org-entities/tree` (رد واحد يحمل نوع الكيان ومديره وعدد موظفيه) و`GET /reference/lookups?domain=entity_type` لتسميات الأنواع، ويكتب عبر `POST/PATCH/DELETE /org-entities` ويعيد تحميل الشجرة بعد كل كتابة.
- نوع الكيان صار `entityTypeId` من `lookup_items` بدل معرّفات Firestore النصية (`'4'`) التي كان الخادم سيرفضها؛ والمدير صار اختيار موظف (`managerEmployeeId`) بدل نص حر لا يخزّنه الخادم، وعدّاد الموظفين من `_count.employees`.
- الحذف يحترم قيد `onDelete: Restrict` على `parent_id`: تُنقل الأبناء إلى مستوى الأب أولاً كما يَعِد حوار التأكيد، ثم يُحذف الكيان؛ وأي رفض من الخادم (مثل موظفين مرتبطين) يظهر في شريط خطأ مع «إعادة المحاولة».
- `reference.module.ts` أصبح يقبل `domain=entity_type` في `/reference/lookups`، و`/org-entities/tree` يضمّن `entityType`.

### 3.13 إزالة Firebase — **منجَز**

- **ما كان يفتح اتصال Firestore عند الإقلاع:** `SettingsProvider` (`getDoc` على `settings/global`) و`ArchiveProvider` (`getDocs` على `archive`) — كلاهما مثبت في جذر `App`، فكانا يفتحان قناة Firestore قبل أي تفاعل. إضافةً إلى `src/db/quality.ts` الذي يُستورد مع `QualityModule`.
- **الربط:** `SettingsContext` → `GET/PATCH /settings` مع عمود `preferences` الجديد؛ `ArchiveContext` → `GET /archive` و`DELETE /archive/:id`.
- **المحذوف:** `src/firebase.ts`، `firebase-applet-config.json`، `firestore.rules`، `src/hooks/useFirestoreCollection.ts`، `src/utils/sanitizeFirestore.ts`، وحزمة `firebase` من الاعتماديات.
- **التحقق:** `npx tsc --noEmit` و`npm run build` ناجحان، وبالمتصفح عند الإقلاع لا يُطلَق أي طلب إلى `firestore.googleapis.com`.

## 6. التشغيل والتحقق

```bash
# الخادم + قاعدة البيانات
cd server && npx tsx scripts/dev-db.ts        # أو: docker compose up -d
npx prisma migrate deploy && npm run db:seed
npm run dev                                    # تطوير: tsc --watch + node --watch، على 0.0.0.0:4000
npm start                                      # إنتاج: يشغّل dist المبنية مسبقاً

# الواجهة
npm install
npm run dev                                    # 0.0.0.0:3000، و/api يُمرَّر إلى 4000

# دخول
admin / ChangeMe#2026                          # يتطلب تغيير كلمة المرور
```

> **لا تشغّل الخادم عبر `tsx`/`ts-node`:** حقن التبعيات في Nest يعتمد على `design:paramtypes` التي يولّدها مترجم TypeScript عند `emitDecoratorMetadata`، و`tsx`/esbuild لا يولّدها؛ فيقلع التطبيق بتبعيات `undefined` (مثل `Reflector` في `JwtAuthGuard`) وتفشل كل الطلبات المحمية. لهذا يشغّل `npm run dev` الأمر `tsc --watch` مع `node --watch dist/main.js` (السكربت `server/scripts/dev.mjs`)، و`npm start` يشغّل `dist` المبنية بـ `tsc`.

للتحقق من سلامة التشغيل بعد أي تغيير في البنية: `npm run typecheck:seed` ثم `npm start`، ودخول ناجح عبر `POST /api/v1/auth/login`.

تحقق آلي:

```bash
cd server && npx tsx scripts/smoke.ts          # 20 فحصاً على الـAPI
npx tsc --noEmit && npm run build               # من جذر المشروع للواجهة
cd server && npm run typecheck:seed             # ضمان TaskStatusPhase في prisma/seed.ts
```

## 7. الخطوة التالية الموصى بها

> **أُبطل هذا القسم:** بنوده الخمسة كلها منفّذة. ما تبقّى فعلاً مرتّب بالأولوية في [`02_REMAINING_PLAN.md`](./02_REMAINING_PLAN.md).

1. ~~`DepartmentsModule` + `EmployeesModule`~~ **منجَز**.
2. ~~خدمة التخزين (`StorageModule`)~~ **منجَز**.
3. ~~`CorrespondenceModule` ثم `Meetings`~~ **منجَز**.
4. ~~`CommandCenter` على `/dashboard/summary`~~ **منجَز**.
5. ~~عرض حذف/تعديل السجلات والخطط في شاشة الجودة~~ **منجَز** (`85bb87b`).

### 3.14 وثائق الموظف وتقييمات أدائه — **منجَز**

- **مسارات الخادم:** `GET/POST/DELETE /employees/:id/documents` و`GET/POST/PATCH/DELETE /employees/:id/assessments` في `server/src/employees/employees.module.ts`، بعد التحقق من نطاق الموظف عبر `getOne` نفسه الذي يحمي `GET /employees/:id`.
- **الوثائق:** تُرفع البايتات إلى `POST /files` ثم يُنشأ صف `employee_documents` مع ربط `EntityAttachment` بنوع `employee`، فيمرّ تنزيلها من `GET /files/:id` بصلاحية عرض الموظف ونطاقه. حذف الوثيقة يحذف الصف والربط ثم ينظّف الملف غير المرجعي (`discardUnreferenced`).
- **التقييمات:** الخادم يحسب المتوسط والتقدير من المعايير (0–5) ويرفض قائمة فارغة أو درجة خارج النطاق بـ`400 INVALID_CRITERIA`، ويسجّل صاحب التقييم من الجلسة.
- **الواجهة:** `src/api/employees.ts` و`EmployeeDetailSlideOver` تعرض حالة التحميل وأخطاء الخادم، وتستبدل الحفظ في الجلسة بحفظ فعلي؛ `EmployeeReportModal` يقرأ الصفوف المحدّثة من نفس الحالة.
- **التحقق:** `tsc --noEmit` (الواجهة والخادم) و`npm run build` بلا أخطاء. فحص المتصفح مؤجّل ومُدرج كمعيار إغلاق في الخطة.
