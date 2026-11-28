# 05 — التدقيق الأمني (Security Audit)

> **تنويه منهجي:** تم تنفيذ هذا التدقيق عبر الفحص الساكن للشيفرة الفعلية وملفات الإعداد والاعتماديات (`bun audit`) دون تعديل أي ملف أو قاعدة بيانات.

---

## 1. ملخص النتائج الأمنية (Security Posture)

تواجه المنظومة الحالية **ثغرات أمنية حرجة (Critical)** تمنع استخدامها في بيئة طبية أو مؤسسية حقيقية قبل إعادة بناء طبقة الهوية والصلاحيات وقواعد البيانات.

---

## 2. تحليل المصادقة وإدارة الجلسات (Authentication & Sessions)

| البند | الواقع المثبت في الكود | الدليل (المسار والسطر) | مستوى الخطورة |
|---|---|---|---|
| **تجاوز Firebase Auth** | تستورد `src/firebase.ts` الدالة `getAuth` وتصدر `auth`، لكن لا يوجد أي استدعاء لـ `signInWithEmailAndPassword` أو `signInWithPopup` أو `onAuthStateChanged` في أي مكان بالتطبيق. | `src/firebase.ts:3,10`؛ `src/context/AuthContext.tsx` | **حرج (Critical)** |
| **تخزين كلمات المرور كنص صريح** | تُخزَّن كلمات المرور بدون تشفير أو تجزئة (Hash) في وثيقة Firestore `app_users` وفي المصفوفة الافتراضية `DEFAULT_USERS` داخل الكود المصدري. | `src/context/AuthContext.tsx:36,186,200,214,228,308` | **حرج (Critical)** |
| **تسريب بيانات الدخول للمتصفح** | عند تحميل التطبيق، يجلب `AuthProvider` كامل قائمة `app_users` (بما فيها `password`) إلى ذاكرة المتصفح قبل تسجيل الدخول أصلاً! | `src/context/AuthContext.tsx:264,295-310` | **حرج (Critical)** |
| **كلمة مرور افتراضية ثابتة** | عند إنشاء مستخدم جديد بدون كلمة مرور تُعيَّن `'123456'`، وكلمات مرور الحسابات المبدئية `'123'`. | `UsersManagementTab.tsx:166`؛ `AuthContext.tsx:186` | **عالي (High)** |
| **تزوير الجلسة في `localStorage`** | تُحفظ بيانات المستخدم الكاملة في `localStorage` تحت مفتاح `shifa_auth_user`؛ أي مستخدم يمكنه تعديل `roleId` في DevTools إلى `role_super_admin` وإعادة تحميل الصفحة ليصبح مدير نظام! | `src/context/AuthContext.tsx:272,282,291` | **حرج (Critical)** |
| **استرجاع كلمة المرور** | زر `"نسيت كلمة المرور؟"` في صفحة الدخول مجرد نص `<span>` بدون أي حدث أو وظيفة. | `src/components/auth/LoginPage.tsx:120-124` | **منخفض (UX/Functional)** |

---

## 3. تحليل قواعد الوصول إلى قاعدة البيانات (Firestore Security Rules)

- **الحقيقة المثبتة (`firestore.rules:1-8`)**:
  ```
  match /{document=**} {
    allow read, write: if true;
  }
  ```
- **الأثر الفعلي**: نظراً لأن `firebase-applet-config.json` يُدمج في حزمة JavaScript المرسلة للمتصفح (وهو أمر طبيعي لتعريفات Firebase العامة)، فإن قاعدة `if true` تتيح لأي شخص على الإنترنت:
  1. قراءة جميع بيانات المرضى (`records` في `quality.ts` تشمل `patientName`, `mrn`, `diagnosis`) والموظفين (`employees`) والمراسلات السرية (`correspondence`) والمستخدمين وكلمات مرورهم (`app_users`).
  2. تعديل أو تدمير جميع المجموعات السحابية دون الحاجة لتسجيل الدخول.

---

## 4. تحليل نظام الصلاحيات التفصيلية (RBAC, DataScope & FLS)

1. **فرض الصلاحيات على مستوى الواجهة فقط (Client-Side Only)**:
   - دوال `hasPermission` و`getDataScope` و`getFieldPermission` تنفذ في المتصفح فقط؛ ولا يوجد خادم خلفي أو قواعد Firestore تتحقق منها.
2. **ثغرة السقوط الآمن المقلوب (Fail-Open Fallback)**:
   - في `src/context/AuthContext.tsx:333`: `if (!currentRole?.permissions) return true;` — إذا غاب كائن الصلاحيات يرجع `true` (سماح افتراضي) بدلاً من المنع (`false`).
   - في `src/context/AuthContext.tsx:291`: `roles.find(r => r.id === currentUser?.roleId) || roles[0] || null` — إذا لم يُعثر على دور المستخدم يرتد إلى `roles[0]` والذي هو **`role_super_admin`** (`AuthContext.tsx:129`)!! هذه ثغرة تصعيد صلاحيات كارثية (Privilege Escalation).
   - يوجد `hasPermission` قديم في `src/data.tsx:121-126` يتضمن استثناءً ثابتاً لبريد معين (رغم عدم استيراده، يجب إزالته لتنظيف الشيفرة).
3. **عدم اكتمال تطبيق الصلاحيات في المكونات**:
   - **البحث العام (`Header.tsx:298-440`)**: يعرض نتائج من كافة المجموعات دون فحص `hasPermission` أو `DataScope`.
   - **إعدادات النظام (`SystemSettingsModule.tsx`)**: لا يفحص صلاحيات البطاقات التفصيلية `setting_users`, `setting_roles`, `setting_audit` المعرّفة في `AuthContext.tsx:70-84`.
   - **نطاقات `branch` و`section` و`scopeTargetIds`**: معرّفة في واجهة الأدوار (`RolesManagementTab.tsx:1058-1078`) وفي `AuthContext.tsx:5,340` لكنها **غير منفذة في أي وحدة تشغيلية**.
   - **أمن الحقول (`getFieldPermission`)**: مفعل على 3 حقول فقط في `CreateTaskModal.tsx`، وغائب عن باقي النماذج (الموظفون، المخاطر، المراسلات، السجلات السريرية، التعديل).
   - **زر الإعدادات في الشريط العلوي (`Header.tsx:691-697`)**: متاح للجميع بصرياً حتى لو لم يملك المستخدم صلاحية `system_settings` (وإن كان `App.tsx:37` يمنع عرض الصفحة عند النقر).

---

## 5. سجلات التدقيق (Audit Logging)

- توفر `AuditLogContext.tsx` و`AuditLogsManagementTab.tsx` واجهة غنية، لكنها فعلياً **تُستدعى فقط** عند إدارة المستخدمين والأدوار (`UsersManagementTab.tsx`, `RolesManagementTab.tsx`)، ولا تسجل أياً من: تسجيل الدخول/الخروج الناجح أو الفاشل، تعديل الإعدادات، تصدير بيانات المرضى/الموظفين، تعديل المخاطر، أو حذف الأرشيف.
- كما أن بيانات `ipAddress` و`deviceInfo` الممررة عند التسجيل ثابتة وهمياً (`'192.168.1.104'`, `'Web Console Client'` في `UsersManagementTab.tsx:150-151`).
- صلاحية مسح السجل بالكامل (`clearAuditLogs` في `AuditLogsManagementTab.tsx:239`) متاحة في الواجهة دون قيود صارمة، مما يخالف متطلبات عدم القابلية للتلاعب (Immutability) في سجلات التدقيق الطبية.

---

## 6. إدارة الأسرار والثغرات في الاعتماديات (Secrets & Supply Chain)

1. **الأسرار**: لم تُرصد مفاتيح `GEMINI_API_KEY` أو أسرار OAuth خاصة داخل كود `src/` (الملف `.env.example` يحتوي قوالب فقط، و`firebase-applet-config.json` يحتوي مفاتيح Firebase Web Client القياسية العامة).
2. **ثغرات `window.open` / `alert` / `confirm`**:
   - استدعاء `window.open(doc.url, '_blank')` (`EmployeeDetailSlideOver.tsx:136`) و`window.open(item.pdfBase64, '_blank')` (`ArchiveModule.tsx:133`) لا يتحقق من مخطط الرابط (يسمح بـ `javascript:` نظرياً إذا حقن رابطاً في حقل `url`) ولا يمرر `noopener,noreferrer`.
3. **نتائج فحص الحزم (`bun audit`)**: تم رصد **22 ثغرة** في شجرة الاعتماديات:
   - **1 حرجة (Critical)**: `proxy-addr@2.0.7` (عبر `express`).
   - **8 عالية (High)**: أبرزها في حزمة مباشرة مستخدمة فعلياً هي **`xlsx@0.18.5`** (ثغرتا Prototype Pollution وReDoS، ولا يتوفر إصلاح رسمي مجاني في npm لهذا الإصدار القديم من SheetJS)، إضافة إلى `body-parser`, `nanoid`, `re2js`, `source-map-js`, `@grpc/grpc-js`, `vite` (تأثير بيئة تطوير).
   - **6 متوسطة (Moderate) و7 منخفضة (Low)**: في `qs`, `vite`, `dompurify` (عبر `jspdf`).
