# 06 — التدقيق المعماري (Architecture Audit)

## 1. النمط المعماري الحالي (Current Architecture Pattern)

- **البنية المعتمدة**: تطبيق واجهة أمامية أحادي الطبقة (Client-Heavy SPA) بدون خادم وسيط (BFF / API Layer). تتحدث مكونات React مباشرة مع Cloud Firestore عبر Contexts وHooks (`src/App.tsx:114-128`, `src/firebase.ts:1-10`).
- **شجرة المزودين (Provider Hierarchy)** في `src/App.tsx:116-126`:
  ```
  AuthProvider -> SettingsProvider -> TaskProvider -> ArchiveProvider -> AuditLogProvider -> AppContent
  ```
  - **ملاحظة حرجة**: يتم استدعاء جميع هذه المزودين عند بدء التطبيق فوراً **حتى قبل تسجيل الدخول**؛ إذ أن `AuthProvider`, `SettingsProvider`, `TaskProvider`, `ArchiveProvider`, `AuditLogProvider` تنفذ استعلامات `getDocs`/`getDoc` فور التحميل قبل عرض `LoginPage` (`App.tsx:30-32`).

---

## 2. تحليل التبعيات والاقتران (Coupling & Dependencies)

### أ. الاقتران الضار ببيانات المبدئية الثابتة (`initialOrgChart` Split-Brain)
بينما تقرأ بعض المكونات الهيكل التنظيمي الحي من Firestore (`departments`)، لا تزال **6 وحدات رئيسية** تستورد وتستخدم المصفوفة الثابتة `initialOrgChart` من `src/data.tsx`:
- `src/components/TasksModule.tsx:11,564` (قائمة فلتر الإدارات)
- `src/components/tasks/TaskSlideOver.tsx:3,42,407,417` (حساب مدير القسم وإسناد المهام الفرعية)
- `src/components/EmployeesModule.tsx:4,234` (فلتر الإدارات)
- `src/components/QualityModule.tsx:4,51,691,812` (جميع قوائم الأقسام وتقارير المؤشرات)
- `src/components/meetings/MeetingDetail.tsx:35,984,998` (تعيين الجهة المنفذة وأعضائها)
- `src/components/meetings/tabs/MeetingActions.tsx:4,57,71` (تعيين الجهة المنفذة في قرارات الاجتماع)

**الاستنتاج**: أي تعديل يجريه مدير النظام في شاشة "الهيكل التنظيمي" (`DepartmentsModule`) لا ينعكس في الشاشات الست السابقة، مما يخلق انقساماً في البيانات (Split-Brain Data Model).

### ب. تشتت إدارة الحالة ومضاعفة القراءات
- تدار المهام والأرشيف والإعدادات والتدقيق والمصادقة عبر Contexts مركزية، بينما تُدار مجموعات `employees`, `risks`, `meetings`, `correspondence`, `departments` بشكل محلي داخل كل مكون عبر `useFirestoreCollection`، كما يعاد استدعاؤها بشكل مكرر داخل `Header.tsx:274-278` و`CommandCenter.tsx:10-14` و`CreateTaskModal.tsx:17-18` و`RiskForm.tsx:22` و`CreateEmployeeModal.tsx:17`.
- **الاستنتاج**: لا توجد طبقة Store/Query Caching موحدة (مثل TanStack Query أو Subscriptions مركزية)، مما يؤدي لتنفيذ `getDocs` متعددة لنفس المجموعة عند التنقل بين الشاشات.

### ج. التضخم المعماري داخل المكونات (God Components)
تتجمع الواجهة ومنطق الأعمال وقوالب الطباعة وتصدير PDF/Excel وحالة النماذج داخل ملفات ضخمة يصعب صيانتها واختبارها:
- `SystemSettingsModule.tsx`: **2,166 سطراً** (يدير 14 تبويباً بالكامل داخل ملف واحد مع ~70 متغير `useState`).
- `MeetingDetail.tsx`: **1,361 سطراً**.
- `RolesManagementTab.tsx`: **1,333 سطراً**.
- `MeetingModule.tsx`: **1,291 سطراً**.
- `TasksModule.tsx`: **1,269 سطراً**.

### د. غياب طبقة توجيه حقيقية (Routing)
- يعتمد التنقل على `useState<ModuleId>('command_center')` في `src/App.tsx:26`؛ لا توجد عناوين URL لكل وحدة أو سجل معين (Deep Linking غير مدعوم، وزر الرجوع في المتصفح يخرج من التطبيق).

---

## 3. قابلية التوسع والأداء (Scalability & Build)

- **حجم الحزمة (Build Bundle)**: سجل البناء السابق (`vite build`) أظهر حزمة رئيسية بحجم **3,781 kB** (~905 kB مضغوطة) بسبب غياب التقسيم الديناميكي (`React.lazy` / Code Splitting) واستيراد مكتبات ثقيلة مثل `jspdf`, `html-to-image`, `xlsx`, `recharts` في الحزمة الأولية.
- **عنق زجاجة البيانات**: مع نمو عدد السجلات (مثلاً > 500 سجل تدقيق أو مهمة أو سجل سريري)، ستفشل عمليات `writeBatch` (`useFirestoreCollection.ts:64`, `TaskContext.tsx:47`) عند تجاوز حد Firestore البالغ **500 عملية كتابة في الدفعة الواحدة**!
- **غياب الاختبارات الآلية**: لا توجد أي ملفات اختبار (`*.test.ts`, `*.spec.ts`) أو إطار اختبار في `package.json`.
