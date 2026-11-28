# 04 — تدقيق قاعدة البيانات (Database Audit)

## 1. توصيف الاتصال والبنية (Verified Facts)

- **المحرك المستخدم**: Cloud Firestore Enterprise/Standard عبر SDK العميل (`firebase@12.18.0`).
- **ملف الإعداد**: `firebase-applet-config.json` (مشروع `massive-abacus-s5xj8`، قاعدة `ai-studio-3b06e0c0-52b1-4f96-bddb-b504f19a02a6`).
- **التهيئة**: `src/firebase.ts` (السطور 6–10) تستخدم `getFirestore(app, firebaseConfig.firestoreDatabaseId)`.

---

## 2. جرد المجموعات الفعلية في Firestore (Collections Inventory)

| اسم المجموعة / المسار | مصدر البيانات المبدئية (Seed) | أسلوب القراءة | أسلوب الكتابة / التحديث / الحذف | المستهلكون في الكود |
|---|---|---|---|---|
| `settings/global` (وثيقة مفردة) | قيم افتراضية في `SettingsContext.tsx:97-256` | `getDoc` مرة واحدة عند التحميل (`SettingsContext.tsx:270-271`) | `setDoc` لكامل الكائن بعد تأخير 1000ms عند أي تغيير (`SettingsContext.tsx:331-336`) | `SettingsContext` (يغذي معظم الشاشات) |
| `app_users` | `DEFAULT_USERS` (`AuthContext.tsx:182-239`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`AuthContext.tsx:264`) | `AuthContext`, `UsersManagementTab` |
| `app_roles` | `DEFAULT_ROLES` (`AuthContext.tsx:127-180`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`AuthContext.tsx:265`) | `AuthContext`, `RolesManagementTab` |
| `audit_logs` | `INITIAL_AUDIT_LOGS` (`AuditLogContext.tsx:38-254`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`AuditLogContext.tsx:266`) | `AuditLogContext`, `AuditLogsManagementTab` |
| `departments` | `initialOrgChart` (`data.tsx:94-105`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`DepartmentsModule.tsx:96`) | `DepartmentsModule`, `CommandCenter`, `Header`, `RiskForm`, `CreateTaskModal`, `CreateEmployeeModal`, `UsersManagementTab` |
| `tasks` | لا يقوم بالتهيئة التلقائية عند الفراغ (`TaskContext.tsx:23-24`) | `getDocs` عند التحميل (`TaskContext.tsx:22`) | Full-Collection Batch Overwrite **بدون `sanitizeForFirestore`** (`TaskContext.tsx:44-64`) | `TaskContext`, `TasksModule`, `CommandCenter`, `Header`, `MeetingDetail`, `EmployeeDetailSlideOver` |
| `employees` | `initialEmployees` (`EmployeesModule.tsx:16-57`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`EmployeesModule.tsx:61`) | `EmployeesModule`, `CommandCenter`, `Header`, `CreateTaskModal` |
| `risks` | `initialRisks` (`RisksModule.tsx:12-126`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`RisksModule.tsx:146`) | `RisksModule`, `CommandCenter`, `Header` |
| `meetings` | `MOCK_MEETINGS` (`MeetingModule.tsx:53-106`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`MeetingModule.tsx:122`) | `MeetingModule`, `CommandCenter`, `Header` |
| `correspondence` | `initialCorrespondence` (`data.tsx:215+`) | `useFirestoreCollection` (`getDocs`) | Full-Collection Batch Overwrite (`CorrespondenceModule.tsx:34`) | `CorrespondenceModule`, `CommandCenter`, `Header` |
| `archive` | لا يقوم بالتهيئة عند الفراغ (`ArchiveContext.tsx:23-24`) | `getDocs` عند التحميل (`ArchiveContext.tsx:22`) | عمليات ذرية مفردة: `setDoc` و`deleteDoc` (`ArchiveContext.tsx:46,55`) **بدون `sanitizeForFirestore`** | `ArchiveContext`, `ArchiveModule`, `MeetingDetail`, `Header` |
| `records` | `initialRecordsDb` (كـ Fallback عند الخطأ فقط `quality.ts:176`) | `getDocs` (`src/db/quality.ts:169`) | Full-Collection Batch Overwrite (`src/db/quality.ts:180-201`) **بدون `sanitizeForFirestore`** | `QualityModule` |
| `actionPlans` | لا يوجد | `getDocs` (`src/db/quality.ts:133`) | Full-Collection Batch Overwrite (`src/db/quality.ts:143-164`) **بدون `sanitizeForFirestore`** | `QualityModule` |

---

## 3. المخاطر والأعطال البنيوية في طبقة البيانات (Findings & Conclusions)

1. **مشكلة Full-Collection Batch Overwrite (حرجة للأداء وسلامة البيانات)**:
   - في `useFirestoreCollection.ts:57-82` و`TaskContext.tsx:44-64` و`src/db/quality.ts:143-201`، يؤدي تعديل وثيقة واحدة (مثل تسجيل دخول يحدث `lastLogin` في `AuthContext.tsx:321` أو إضافة سجل تدقيق في `AuditLogContext.tsx:296`) إلى:
     1) قراءة **كامل** المجموعة عبر `getDocs`.
     2) حذف أي وثيقة في السحابة غير موجودة في الذاكرة المحلية للعميل!
     3) إعادة كتابة **كل** الوثائق في `writeBatch`.
   - **الاستنتاج**: عند عمل مستخدمين اثنين بالتوازي، سيمسح المستخدم الثاني التعديلات التي أضافها المستخدم الأول لأن مصفوفة React المحلية لديه قديمة (Last-Write-Wins على مستوى المجموعة بأكملها، بالإضافة إلى تجاوز حد 500 عملية في `writeBatch` إذا تجاوزت الوثائق 500 سجل).
2. **غياب المزامنة اللحظية (`onSnapshot`)**: جميع المجموعات تقرأ البيانات مرة واحدة فقط عند تحميل المكون (`useEffect(..., [collectionName])`)؛ كما أن بعض المكونات (مثل `Header.tsx` و`CommandCenter.tsx` و`CreateTaskModal.tsx`) تستدعي `useFirestoreCollection('employees')` و`useFirestoreCollection('departments')` بشكل متكرر ومنفصل، مما يولد قراءات متكررة ولا يحدّث الشاشات عند تغير البيانات في تبويب آخر أو مكون شقيق.
3. **تخزين الملفات والصور وملفات PDF كـ Base64 داخل Firestore**:
   - `ArchiveItem.pdfBase64` (`MeetingDetail.tsx:277`, `ArchiveContext.tsx:46`)، صور الموظفين ووثائقهم (`EmployeeDetailSlideOver.tsx:96-114`)، شعار المنشأة (`SettingsContext.tsx:284`)، والتواقيع (`CorrespondenceForm.tsx:146`).
   - الحد الأقصى للوثيقة في Firestore هو **1MB**، و`ArchiveContext` و`TaskContext` و`QualityDatabase` لا تمر حتى عبر `sanitizeForFirestore`، بينما `sanitizeForFirestore.ts:16-45` نفسها تحذف حقل `photo` أو `url` بالكامل بصمت (`''`) عند تجاوز 750KB، مما يسبب فقداناً صامتاً للمرفقات.
4. **ازدواجية وتضارب أسماء الحقول (Schema Drift)**:
   - نموذج البيانات يستخدم أسماء أقسام ومستخدمين نصية (`department: "الإدارة العامة..."`, `assignee: "د. سارة أحمد"`) بدلاً من المعرفات (`departmentId`, `employeeId`)؛ أي تغيير في اسم قسم أو موظف يكسر الربط التاريخي في المهام، المخاطر، المراسلات، والمؤشرات.
   - `Risk` يستخدم `statusId` (`types.ts:315`)، بينما `CommandCenter.tsx:19` يفحص `r.status`.
   - `SettingsContext.tsx:331` يحفظ كامل كائن الإعدادات (بما فيه `schemas` الديناميكية التي تزداد حجماً مع الوقت) في وثيقة واحدة `settings/global`؛ كما أن `SettingsContext` لا يفرض تحميل القيم الجديدة إذا لم تُحدَّث في نفس الجلسة.
5. **تهيئة بيانات تجريبية خطيرة عند الفراغ**:
   - `useFirestoreCollection.ts:20-33` يكتب `initialData` (بيانات وهمية ومستخدمين افتراضيين بكلمات مرور `'123'`) تلقائياً إلى قاعدة البيانات إذا كانت المجموعة فارغة.
