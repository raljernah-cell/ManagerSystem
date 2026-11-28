# 10 — الخيارات التقنية والمعمارية (Technology Options)

يستعرض هذا المستند الخيارات التقنية الممكنة لنقل المنظومة من نموذج أولي إلى نظام مؤسسي إنتاجي (Production HIMS)، استناداً إلى الحزم والقدرات المتوفرة حالياً في البيئة (`package.json`, `firebase`, `express`, `@google/genai`).

---

## 1. طبقة قاعدة البيانات والخلفية (Backend & Data Persistence Options)

| الخيار | الوصف المعماري | المزايا | العيوب / المخاطر |
|---|---|---|---|
| **الخيار A: تعزيز بنية Firebase الكاملة (Firebase Auth + Hardened Firestore + Cloud Storage + Express BFF للذكاء الاصطناعي/التقارير)** | الإبقاء على Firestore مع إعادة هيكلة العمليات لوثائق مفردة واستعلامات مصفاة، تفعيل Firebase Auth + Custom Claims أو User Docs محمية، نقل الملفات إلى Firebase Storage، واستخدام خادم Express (`server.ts`) للعمليات الحساسة (Gemini API). | - يحافظ على الاستثمار الحالي في الواجهة والخطافات.<br>- لا يحتاج ترحيل قاعدة البيانات الحالية.<br>- دعم فوري للـ Real-time عبر `onSnapshot`. | - قيود الاستعلامات العلائقية المعقدة (Joins/Aggregations) في NoSQL.<br>- يتطلب صرامة عالية في كتابة وصيانة `firestore.rules`. |
| **الخيار B: الانتقال إلى قاعدة بيانات علائقية (PostgreSQL / Cloud SQL + Drizzle/Prisma + Express API + Firebase Auth)** | نقل بيانات المنظومة إلى PostgreSQL بفضل الطبيعة العلائقية الكثيفة بين الأقسام والموظفين والمهام والصلاحيات، مع API خلفي (`server.ts`) يتحقق من الهوية والصلاحيات خادمياً. | - سلامة مرجعية حقيقية (Foreign Keys) تمنع تكسر الأسماء.<br>- استعلامات وتقارير وفلترة `DataScope` معقدة وعالية الأداء.<br>- عزل كامل للمنطق والأمن على الخادم. | - يتطلب إعادة بناء طبقة البيانات وترحيل البيانات الحالية.<br>- زمن وتكلفة تنفيذ أعلى للمرحلة الانتقالية. |
| **الخيار C: نموذج هجين انتقالي (Hybrid: Firestore Operational + Express API Security/AI Gateway)** | إبقاء البيانات التشغيلية في Firestore مع تأمينها بـ Firebase Auth و`firestore.rules` محكمة، وتمرير المهام الحساسة (إدارة المستخدمين، سجلات التدقيق غير القابلة للتعديل، الذكاء الاصطناعي، وWebhooks) عبر Express API. | - يوازن بين سرعة التحصين الفوري وإمكانية التوسع لاحقاً.<br>- يستفيد من `express` و`@google/genai` المثبتتين مسبقاً. | - يوزع منطق التحقق بين `firestore.rules` وExpress Backend. |

---

## 2. إدارة المصادقة والهوية (Identity & Auth Options)

- **الخيار 1 (موصى به ضمن بيئة Firebase)**: **Firebase Authentication** (تسجيل دخول بالبريد/كلمة المرور أو Google OAuth للمؤسسة) + حفظ بيانات الدور والربط الوظيفي في مجموعة `users/{uid}` محمية بقواعد صارمة.
- **الخيار 2 (ضمن خادم Express مخصص)**: جلسات موقّعة خادمياً (JWT / `HttpOnly` Cookies) مع تجزئة كلمات المرور عبر `scrypt`/`bcrypt` وربطها بمستودع المستخدمين على الخادم.

---

## 3. إدارة حالة العميل والتخزين (Client State & File Storage Options)

- **إدارة البيانات في المتصفح**:
  - استبدال `useFirestoreCollection` الحالي بـ **عمليات ذرية على مستوى الوثيقة** (`addDoc`/`setDoc` لوثيقة مفردة، `updateDoc`, `deleteDoc`) + مستمعات `onSnapshot` مقيدة بـ `query(..., where(...), limit(...))`، أو استخدام **TanStack Query** مع API خلفي.
- **تخزين الملفات والوثائق والصور**:
  - الانتقال من حفظ Base64 داخل Firestore إلى **Firebase Storage** أو **Object Storage (GCS/S3)** مع حفظ روابط/مسارات الملفات فقط في قاعدة البيانات والتحقق من الصلاحيات قبل التنزيل.
- **تصدير Excel الآمن**:
  - استبدال حزمة `xlsx@0.18.5` (التي تحتوي ثغرتين High بلا تصحيح في npm) بـ **`exceljs`** أو تصدير CSV/XLSX من الخادم لتفادي ثغرات Prototype Pollution وReDoS في المتصفح.
- **تصدير PDF العربي**:
  - توحيد التصدير عبر `html-to-image` + `jsPDF` (أو الطباعة CSS `@media print` المحسّنة أو Puppeteer خادمياً) وإلغاء التوليد النصي المباشر بـ `jsPDF` مع خط `helvetica` الذي يشوه العربية.
