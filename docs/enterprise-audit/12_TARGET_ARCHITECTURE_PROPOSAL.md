# 12 — المقترح المعماري المستهدف (Target Architecture Proposal)

يقدم هذا المستند التصور المعماري المستهدف لتحويل `SHIFA ERP / HIMS` من تطبيق متصفح مباشر (Client-Only Prototype) إلى منصة مؤسسية متعددة الطبقات تدعم الأمان، وعزل الصلاحيات، وقابلية التوسع، والتكامل بين الوحدات.

---

## 1. المبادئ المعمارية الحاكمة (Architectural Principles)

1. **Zero Trust على المتصفح**: لا يُعتمد على المتصفح في فرض الأمان أو حفظ الجلسات أو تخزين الصلاحيات في `localStorage`. كل تحقق أمني يُفرض على مستوى الخادم وقواعد البيانات (Fail-Closed).
2. **مصدر حقيقة واحد (Single Source of Truth)**: إلغاء القوائم الثابتة (`initialOrgChart`, `yearlyDataDb`, إشعارات `Header.tsx` الثابتة)، واعتماد معرفات مرجعية (`departmentId`, `branchId`, `employeeId`, `userId`) بدلاً من الأسماء النصية.
3. **العمليات الذرية والتجزئة (Atomic Ops & Pagination)**: منع القراءة/الكتابة الشاملة للمجموعات (`writeBatch` على كامل المجموعة)، واستخدام عمليات الوثيقة الواحدة واستعلامات محددة النطاق.
4. **فصل الثنائيات عن البيانات المهيكلة**: حفظ الملفات والصور وملفات PDF في `Cloud Storage` وليس كـ Base64 داخل وثائق قاعدة البيانات.
5. **محرك تدقيق وسير عمل مركزي**: كل إجراء حساس يُنتج حدث تدقيق غير قابل للتعديل من جهة الخادم، ويمر عبر محرك حالات واعتمادات موحد.

---

## 2. البنية الطبقية المستهدفة (Layered Target Architecture)

```text
+-------------------------------------------------------------------------+
| 1. طبقة العرض (React 19 + TypeScript + Vite Code-Splitting)             |
|  - Lazy-loaded Modules (18 Modules) + Modular Settings Tabs             |
|  - Unified UI Feedback (Toast/Modal Context بدلاً من alert/confirm)     |
|  - Client RBAC Guard (للإخفاء البصري فقط، غير معتمد أمنياً)             |
+-----------------------------------+-------------------------------------+
                                    | HTTPS (Bearer ID Token / Session)
                                    v
+-------------------------------------------------------------------------+
| 2. البوابة الخادمية (Express BFF / API Gateway — server.ts)             |
|  - Auth Middleware: التحقق من Firebase ID Token عبر Admin SDK           |
|  - Policy Enforcement (RBAC + DataScope: all/branch/dept/section/own)   |
|  - Secure Admin Ops: إنشاء/تعديل/تعطيل المستخدمين + تعيين Custom Claims |
|  - Immutable Audit Writer + Workflow Engine + Notifications Dispatcher  |
|  - Server Proxy: @google/genai + Safe Export (exceljs / PDF)            |
+-------------------+-----------------------------------+-----------------+
                    |                                   |
                    v                                   v
+-----------------------------------+   +---------------------------------+
| 3. الهوية والبيانات المهيكلة      |   | 4. تخزين الكائنات (Storage)     |
|  - Firebase Auth (Identity)       |   |  - Firebase Storage / GCS       |
|  - Hardened Firestore (أو الهجين  |   |  - عقود، صور، مرفقات، PDF أرشيف |
|    مع Cloud SQL للوحدات العلائقية)|   |  - Signed URLs / Storage Rules  |
|  - Fail-Closed firestore.rules    |   +---------------------------------+
+-----------------------------------+
```

---

## 3. تصميم الطبقات التفصيلي

### أ. طبقة المصادقة وإدارة الهوية (Identity & Access)
- **المصادقة**: تفعيل `Firebase Authentication` (`src/firebase.ts` يمتلك الاستيراد جاهزاً بالفعل) لتسجيل الدخول وإدارة الجلسات والرموز (`ID Tokens`).
- **الأدوار والربط الوظيفي**:
  - حفظ ملفات المستخدمين في `users/{uid}` بدون أي حقل كلمة مرور.
  - حقن `roleId` ونطاق الوصول (`dataScope`, `branchId`, `departmentId`, `sectionId`, `scopeTargetIds`) في **Custom Claims** أو التحقق منها عبر مستند المستخدم المحمي في الخادم/القواعد.
  - إزالة ارتداد `roles[0]` (`AuthContext.tsx:291`) وارتداد `true` (`AuthContext.tsx:333`) واستبدالهما برفض الوصول الصريح (Deny-by-Default).

### ب. طبقة البيانات والعلاقات (Normalized Data Model)
- **توحيد الهوية المرجعية**:
  - ربط `Employee` و`Task` و`Correspondence` و`Risk` و`Meeting` و`QualityRecord` بـ `departmentId` و`branchId` و`sectionId` و`employeeId` بدلاً من الأسماء النصية.
  - توحيد مسميات الحقول المكسورة حالياً: توحيد `statusId` في `Risk` و`Correspondence` (`CommandCenter.tsx`)، وإضافة `ownerEmployeeId` و`departmentId` إلى نموذج `Risk` لتفعيل فلترة `RisksModule.tsx` بشكل صحيح.
- **نموذج العمليات على Firestore**:
  - استبدال `useFirestoreCollection.ts:57-82` و`TaskContext.tsx:44-64` و`src/db/quality.ts:143-201` بخدمات نطاق (`services/tasksService.ts`, `services/qualityService.ts`, إلخ) تنفذ:
    - `create`: `setDoc` / `addDoc` للوثيقة الجديدة فقط.
    - `update`: `updateDoc` مع `serverTimestamp()` للوثيقة المعدلة فقط.
    - `delete`: حذف منطقي (`isArchived` / `deletedAt`) أو حذف عبر API محمي مع سجل تدقيق.
    - `read`: استعلامات مقيدة بـ `where(...)` حسب `DataScope` + `orderBy` + `limit` + مؤشرات ترقيم (`startAfter`).

### ج. محرك سير العمل والتدقيق والإشعارات (Cross-Cutting Engines)
1. **Workflow & Approval Engine (عبر BFF)**:
   - توحيد انتقالات الحالات والاعتمادات في المهام، المراسلات (واردة/صادرة/تحويل/رد)، المخاطر (تقييم/معالجة/إغلاق)، وإجراءات الاجتماعات (اعتماد محضر -> توليد مهمة متابعة تلقائياً -> أرشفة).
2. **Immutable Audit Trail**:
   - كتابة `audit_logs` من الخادم فقط (أو عبر قواعد تمنع `update` و`delete` كلياً من العميل) وإزالة وظيفة `clearAuditLogs` من الواجهة (`AuditLogsManagementTab.tsx:239`).
   - التقاط `IP` و`User-Agent` و`actorUid` من الطلب الخادمي بدلاً من القيمة الثابتة `'192.168.1.104'`.
3. **Event-Driven Notifications**:
   - استبدال الإشعارات الوهمية في `Header.tsx:203-264` بمجموعة `notifications` مرتبطة بالمستهدف (`targetUserId`) تتغذى من أحداث تعيين المهام، تحويل المراسلات، تصعيد المخاطر، ومواعيد الاجتماعات.

### د. طبقة الأداء والتغليف في الواجهة (Frontend Modularity)
- تقسيم `App.tsx` باستخدام `React.lazy` و`Suspense` لتحميل الوحدات عند الطلب وتقليص الحزمة الأولية البالغة حالياً `~3,781 kB`.
- تفكيك `SystemSettingsModule.tsx` (~2,190 سطراً) إلى مكونات تبويب مستقلة مرتبطة بصلاحيات `setting_*` الموجودة في `AuthContext.tsx:70-84`.
- استبدال `Header.tsx` Global Search باستعلام مقيد بصلاحيات المستخدم ونطاقه (`DataScope`).
- استبدال `xlsx@0.18.5` بـ `exceljs` أو توليد خادمي، وتوحيد تصدير PDF العربي بدون خط `helvetica` المكسور.
