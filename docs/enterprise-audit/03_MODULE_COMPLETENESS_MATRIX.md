# 03 — مصفوفة اكتمال الوحدات الوظيفية (Module Completeness Matrix)

تعتمد هذه المصفوفة على القاعدة الإلزامية رقم 7: **وجود شاشة أو عنصر قائمة لا يُعد دليلاً على اكتمال الوظيفة**.

---

## 1. ملخص التصنيف
- **وحدات متقدمة (عملية مع فجوات تكامل/أمان):** 9 وحدات (`departments`, `tasks`, `correspondence`, `meetings`, `employees`, `quality`, `risks`, `archive`, `system_settings`).
- **وحدات جزئية / متضررة منطقياً:** 1 وحدة (`command_center`).
- **وحدات هيكلية غير مبنية (Placeholder Only):** 8 وحدات (`committees`, `projects`, `safety`, `documents`, `hr`, `clinical`, `reports`, `ai`).

---

## 2. مصفوفة التقييم التفصيلية (18 وحدة رئيسية)

| المعرف (`ModuleId`) | الاسم الظاهر | الحالة الفعلية | قراءة/حفظ Firestore | RBAC & DataScope | الأدلة البرمجية والفجوات المثبتة |
|---|---|---|---|---|---|
| `command_center` | مركز القيادة | **جزئي / أخطاء منطقية** | قراءة 6 مجموعات | لا يطبق `DataScope` | `CommandCenter.tsx:19-20` تفحص `r.status` و`c.status` بينما النموذج الفعلي يستخدم `statusId` (`types.ts:216,315`)؛ السطور 45–46 تفحص `'in-progress'` و`'under-review'` خلافاً لـ `'in_progress'` في `SettingsContext.tsx:128`. |
| `departments` | الهيكل التنظيمي | **مفعل (مستقل)** | `departments` (`useFirestoreCollection`) | `view` فقط؛ لا يربط بـ `employees` | `DepartmentsModule.tsx:96-178`. يدعم إضافة/تعديل/حذف/تعطيل، لكن المدير نصي حر و`count` ثابت، ولا يمنع الحلقات المغلقة `parentId`. |
| `tasks` | إدارة المهام | **مفعل (الأكثر نضجاً)** | `tasks` (`TaskContext`) | `view`, `create`, `edit`, `delete`, `own`/`department` + `FLS` جزئي | `TasksModule.tsx:71-77`، `TaskSlideOver.tsx:41-58`، `CreateTaskModal.tsx:16`. الفجوة: يحذف بتغيير الحالة إلى `closed_non_final` (`TasksModule.tsx:289`), يقرأ القوائم المنسدلة من `initialOrgChart` (`TasksModule.tsx:564`, `TaskSlideOver.tsx:407`), FLS مطبق على 3 حقول فقط في الإنشاء. |
| `correspondence` | المراسلات | **مفعل (بفجوات ربط وهوية)** | `correspondence` (`useFirestoreCollection`) | `view`, `create`, `own`/`department` | `CorrespondenceModule.tsx:55-71`. الفجوات: `CorrespondenceForm.tsx:143-144` يكتب المرسل ثابتاً `'مدير النظام'` و`'إدارة النظام'` بدلاً من `currentUser`؛ أزرار "رد" و"تحويل" في `CorrespondenceDetail.tsx:127-132` بلا `onClick`؛ لا يوجد تكامل مع `ArchiveContext`. |
| `meetings` | الاجتماعات | **مفعل (متقدم)** | `meetings` (`useFirestoreCollection`) | `view`, `create`, `own`/`department` | `MeetingModule.tsx:122-368`، `MeetingDetail.tsx`. يدعم جدول الأعمال، الحضور، القرارات، تصدير PDF، والأرشفة (`addToArchive`). الفجوات: يعتمد `initialOrgChart` في `MeetingActions.tsx:57,71` و`MeetingDetail.tsx:984,998`، ويحفظ `pdfBase64` في وثيقة الأرشيف. |
| `employees` | إدارة الموظفين | **مفعل** | `employees` (`useFirestoreCollection`) | `view`, `create`, `own`/`department` | `EmployeesModule.tsx:61-171`. يدعم CRUD، التقييمات، الوثائق، تقارير Excel/PDF. الفجوات: لا يوجد حذف موظف، يعتمد `initialOrgChart` في فلتر الإدارات (`EmployeesModule.tsx:234`), يعتمد `window.alert` للتحقق من التكرار. |
| `quality` | الجودة والمؤشرات | **مفعل (مع بيانات رسم بياني ثابتة)** | `records`, `actionPlans` (`db/quality.ts`), `schemas` (`settings/global`) | لا يطبق `DataScope` ولا `hasPermission` داخلياً | `QualityModule.tsx:24-38,51,110,138`. يدعم بناء السجلات السريرية (`RegistryBuilder`)، الإدخال، خطط التحسين، وحساب KPI. الفجوة: الرسم البياني يعتمد `yearlyDataDb` الثابت (`quality.ts:110-119`), والأقسام من `initialOrgChart` (`QualityModule.tsx:51`). |
| `risks` | إدارة المخاطر | **مفعل (بخلل في `DataScope`)** | `risks` (`useFirestoreCollection`) | `view`, `create`؛ فلتر النطاق مكسور | `RisksModule.tsx:146-240`، `RiskForm.tsx`. يدعم مصفوفة 5x5 وخطط المعالجة والطباعة وExcel. الخلل المثبت: `RisksModule.tsx:229-230` يفحص `risk.owner` و`risk.department` وهي غير موجودة في `Risk` (`types.ts:310-343`)! |
| `archive` | الأرشيف العام | **مفعل** | `archive` (`ArchiveContext`) | `view` فقط على مستوى الشاشة | `ArchiveModule.tsx:34-142`، `ArchiveContext.tsx:22-59`. يستعرض ويحمل ويحذف الوثائق. الفجوة: يعتمد `pdfBase64` في Firestore ويعرض الوثائق بلا تصفية صلاحيات/نطاق أو سرية. |
| `system_settings` | إعدادات النظام | **مفعل جزئياً (12 من 14 تبويباً)** | `settings/global`, `app_users`, `app_roles`, `audit_logs` | غير مفعل على مستوى البطاقات الفرعية | `SystemSettingsModule.tsx:235-250,2140-2160`. تبويبا `notifications` و`integrations` يعرضان `"قريباً..."`، وتبويب `security` يكرر عرض `AuditLogsManagementTab` دون سياسات كلمات مرور أو 2FA. |
| `committees` | اللجان | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83` يوجهه إلى `"الوحدة قيد التطوير"`. |
| `projects` | المشاريع | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83`. |
| `safety` | سلامة المرضى | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83`. |
| `documents` | الوثائق والسياسات | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83`. |
| `hr` | الموارد البشرية السريرية | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83`. |
| `clinical` | الإدارة السريرية | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83`. |
| `reports` | التقارير الذكية | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83`. |
| `ai` | المساعد الذكي | **غير مبني (Stub)** | لا يوجد | غير مطبق | `src/App.tsx:72-83` (ولا يوجد أي استدعاء لـ `@google/genai`). |

---

## 3. تقييم مكونات العرض والبحث العام (`Header.tsx` & `Sidebar.tsx`)

- **البحث الشامل (`Header.tsx:295-440`)**: يعمل فعلياً على البحث في الشاشات و7 مجموعات بيانات، **لكنه يتجاوز قيود `hasPermission` و`DataScope`**؛ فيمكن لموظف محدود الصلاحية رؤية نتائج من المخاطر أو الموظفين أو الأرشيف عبر شريط البحث!
- **الإشعارات (`Header.tsx:203-264`)**: 5 إشعارات ثابتة (Hardcoded Mock) مخزنة في `useState` محلي ولا ترتبط بقاعدة البيانات أو بأحداث المهام/المراسلات الفعلية.
