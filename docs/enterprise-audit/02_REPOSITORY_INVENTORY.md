# 02 — جرد المستودع الشامل (Repository Inventory)

## 1. ملخص إحصائي مثبت (Verified Facts)

- **إجمالي ملفات الكود تحت `src/`**: **48 ملفاً** بإجمالي **20,959 سطراً برمجياً** (تم قياسها عبر `wc -l`).
- **ملفات الإعداد والبيئة في الجذر**: 8 ملفات رئيسية (`package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `metadata.json`, `firestore.rules`, `firebase-applet-config.json`, `.env.example`, `bun.lock`).
- **ملفات السكربت والترقيع المتروكة في الجذر**: **34 ملفاً** (`clear_db.ts` + 31 ملف `*.cjs` + 2 ملف `*.js`).
- **نتيجة فحص TypeScript (`npm run lint` -> `tsc --noEmit`)**: نجح الفحص (Exit Code 0) بدون أخطاء ترجمة (مع ملاحظة أن `tsconfig` لا يمنع بعض الخصائص الديناميكية أو عدم تطابق حالات النصوص المنطقية).

---

## 2. جرد ملفات الجذر والإعدادات (Root & Config Files)

| المسار | النوع / الغرض | الملاحظة الهندسية المثبتة |
|---|---|---|
| `package.json` | توصيف الحزم والسكربتات | 17 حزمة `dependencies` و8 `devDependencies`. السكربتات: `dev`, `build`, `preview`, `clean`, `lint`. |
| `bun.lock` | قفل الاعتماديات | يدل على استخدام Bun في التثبيت. |
| `tsconfig.json` | إعدادات TypeScript | إعدادات المترجم للواجهة الأمامية. |
| `vite.config.ts` | إعدادات Vite | يستخدم `@vitejs/plugin-react` و`@tailwindcss/vite`، مع دعم `DISABLE_HMR` (السطور 17–19). |
| `index.html` | نقطة الدخول HTML | `lang="ar" dir="rtl"`، العنوان `"نظام إدارة الحوكمة السريرية | ERP"`، يجلب خطي Cairo وAmiri من Google Fonts. |
| `metadata.json` | بيانات وصفية للمنصة | الاسم `"نظام إدارة المهام وقياس الأداء"`، يحتوي `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` رغم عدم وجود خادم أو استدعاء Gemini. |
| `.env.example` | قالب متغيرات البيئة | يحتوي `GEMINI_API_KEY` و`APP_URL` (غير مستخدمين في `src/`). |
| `firebase-applet-config.json` | إعدادات مشروع Firebase | يربط الواجهة بمشروع `massive-abacus-s5xj8` وقاعدة `ai-studio-3b06e0c0-52b1-4f96-bddb-b504f19a02a6`. |
| `firestore.rules` | قواعد أمان Firestore | قاعدة واحدة تسمح بـ `read, write: if true;` على جميع الوثائق (`/{document=**}`). |
| `clear_db.ts` | أداة مسح قاعدة البيانات | سكربت يمسح 9 مجموعات + `settings/global`؛ يمثل خطراً تشغيلياً في حال تشغيله بالخطأ. |
| `*.cjs` / `parse.js` / `filter_patch.js` | 33 سكربت ترقيع مؤقت | ناتجة عن تعديلات آلية سابقة (`patch_auth_context.cjs`, `fix_risks.cjs`, إلخ) غير مرتبطة بالبناء ويجب تنظيفها من المستودع. |

---

## 3. جرد الحزم البرمجية (Dependencies Inventory — `package.json`)

| الحزمة | الإصدار | الاستخدام الفعلي المثبت في `src/` | الحالة |
|---|---|---|---|
| `react` / `react-dom` | `^19.0.1` | نواة واجهة المستخدم | مستخدمة |
| `firebase` | `^12.18.0` | `firebase/app`, `firebase/firestore`, `firebase/auth` (تُستورد `getAuth` في `src/firebase.ts:3` ولا يُستدعى أي تابع مصادقة منها) | مستخدم جزئياً |
| `lucide-react` | `^0.546.0` | الأيقونات عبر جميع المكونات | مستخدمة |
| `recharts` | `^3.10.1` | الرسوم البيانية في `CommandCenter`, `QualityModule`, `MeetingModule`, `TasksAnalytics`, `CorrespondenceDashboard` | مستخدمة |
| `jspdf` / `jspdf-autotable` / `html-to-image` | `^4.2.1` / `^5.0.8` / `^1.11.13` | تصدير PDF للخطابات والاجتماعات والمهام والموظفين | مستخدمة |
| `xlsx` | `^0.18.5` | تصدير Excel في `TasksModule`, `RisksModule`, `EmployeesModule` (تحتوي ثغرتين High) | مستخدمة (ثغرات أمنية) |
| `motion` | `^12.23.24` | الحركات الانتقالية (`AnimatePresence`) في الموظفين والاجتماعات | مستخدمة |
| `react-signature-canvas` | `^1.1.0-alpha.2` | التوقيع اليدوي الرقمي في `SignatureModal.tsx` | مستخدمة |
| `@google/genai` | `^2.4.0` | **غير مستوردة في أي ملف تحت `src/`** (تم التحقق عبر `grep`) | غير مستخدمة (Dead Dependency) |
| `express` / `@types/express` | `^4.21.2` / `^4.17.21` | **غير مستوردة في أي ملف؛ لا يوجد `server.ts`** | غير مستخدمة (Dead Dependency + ثغرات عبر `proxy-addr`/`qs`) |
| `dotenv` | `^17.2.3` | **غير مستوردة في أي ملف تحت `src/`** | غير مستخدمة |

---

## 4. جرد ملفات المصدر (`src/`) مصنفة حسب الطبقة

### أ. النواة والبيانات والخدمات الأساسية
| المسار | الأسطر | الدور الفعلي |
|---|---|---|
| `src/main.tsx` | 11 | نقطة التشغيل (`createRoot`) |
| `src/App.tsx` | 129 | تجميع مزودي السياق، بوابة الدخول، وتوجيه الشاشات (`switch (currentModule)`) |
| `src/types.ts` | 459 | تعريفات TypeScript لجميع الكيانات والموديولات |
| `src/data.tsx` | 292 | تعريف `MODULES` (18 وحدة)، `initialArchive`، `initialOrgChart`، `initialTasks`، ودالة `hasPermission` القديمة المهملة |
| `src/firebase.ts` | 11 | تهيئة `initializeApp`, `getFirestore`, `getAuth` |
| `src/index.css` | 161 | استيراد Tailwind v4 + خطوط Google + قواعد الطباعة `@media print` + ثوابت `@theme` |
| `src/db/quality.ts` | 206 | بيانات أولية للسجلات السريرية + كلاس `QualityDatabase` لقراءة وحفظ `actionPlans` و`records` |
| `src/hooks/useFirestoreCollection.ts` | 87 | خطاف عام لجلب/تهيئة/حفظ مجموعات Firestore عبر `getDocs` + `writeBatch` |

### ب. مزودو السياق (Contexts — 5 ملفات)
| المسار | الأسطر | المجموعات المرتبطة في Firestore | الوظيفة |
|---|---|---|---|
| `src/context/AuthContext.tsx` | 448 | `app_users`, `app_roles` (+ `localStorage`) | المصادقة المحلية، RBAC، `DataScope`، أمن الحقول `getFieldPermission` |
| `src/context/SettingsContext.tsx` | 417 | `settings/global` | إعدادات المنشأة، الهوية البصرية، التصنيفات، أنواع الكيانات، مخططات السجلات `schemas` |
| `src/context/TaskContext.tsx` | 85 | `tasks` | جلب وحفظ المهام عبر `writeBatch` |
| `src/context/ArchiveContext.tsx` | 74 | `archive` | جلب وإضافة وحذف الوثائق المؤرشفة |
| `src/context/AuditLogContext.tsx` | 321 | `audit_logs` | جلب وحفظ سجلات التدقيق |

### ج. الأدوات المساعدة (Utils — 4 ملفات)
| المسار | الأسطر | الوظيفة |
|---|---|---|
| `src/utils/sanitizeFirestore.ts` | 53 | تقليم الحقول التي تتجاوز 750KB لحماية حد 1MB في Firestore |
| `src/utils/imageCompressor.ts` | 55 | ضغط الصور عبر Canvas إلى Base64 |
| `src/utils/meetingExport.ts` | 341 | توليد محضر الاجتماع كـ PDF عبر `html-to-image` + `jsPDF` |
| `src/utils/taskUtils.ts` | 65 | ألوان وتسميات حالات/أولويات المهام وحساب التأخير الزمني |

### د. المكونات والوحدات الوظيفية (`src/components/` — 30 ملفاً)
| الوحدة | الملفات | إجمالي الأسطر |
|---|---|---|
| **الهيكل العام والتنقل** | `Sidebar.tsx` (100), `Header.tsx` (726), `CommandCenter.tsx` (147), `auth/LoginPage.tsx` (151) | 1,124 |
| **الهيكل التنظيمي** | `DepartmentsModule.tsx` (502) | 502 |
| **إدارة المهام** | `TasksModule.tsx` (1,269), `tasks/TaskBoard.tsx` (124), `tasks/TaskSlideOver.tsx` (694), `tasks/CreateTaskModal.tsx` (205), `tasks/TasksAnalytics.tsx` (215), `tasks/TaskReportModal.tsx` (341) | 2,848 |
| **إدارة المراسلات** | `CorrespondenceModule.tsx` (201), `correspondence/CorrespondenceSidebar.tsx` (86), `CorrespondenceList.tsx` (227), `CorrespondenceDetail.tsx` (485), `CorrespondenceForm.tsx` (446), `CorrespondenceDashboard.tsx` (235), `SignatureModal.tsx` (157) | 1,837 |
| **إدارة الاجتماعات** | `meetings/MeetingModule.tsx` (1,291), `meetings/MeetingDetail.tsx` (1,361), `meetings/tabs/MeetingAgenda.tsx`, `MeetingAttendees.tsx`, `MeetingActions.tsx` (272), `FollowUpModal.tsx` | ~3,200+ |
| **إدارة الموظفين** | `EmployeesModule.tsx` (408), `employees/CreateEmployeeModal.tsx` (256), `EmployeeDetailSlideOver.tsx` (665), `EmployeeReportModal.tsx` (305), `EmployeesFullReportModal.tsx` (284) | 1,918 |
| **الجودة والمؤشرات** | `QualityModule.tsx` (848), `RegistryBuilder.tsx` (258) | 1,106 |
| **إدارة المخاطر** | `RisksModule.tsx` (638), `RiskForm.tsx` (365), `RiskDetailModal.tsx` (335), `RiskPrintView.tsx` (132) | 1,470 |
| **الأرشيف الرقمي** | `archive/ArchiveModule.tsx` (602) | 602 |
| **إعدادات النظام والحوكمة** | `SystemSettingsModule.tsx` (2,166), `settings/UsersManagementTab.tsx` (621), `settings/RolesManagementTab.tsx` (1,333), `settings/AuditLogsManagementTab.tsx` (675) | 4,795 |
