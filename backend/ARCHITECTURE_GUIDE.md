# 🏛️ المعمارية الكاملة: الترابط بين الـ Schema والـ Controllers

هذا الدليل يوضح بدقة كيفية ترابط **قاعدة البيانات (Prisma Schema)** مع **متحكمات الباك إند (Controllers)**، وشجرة العلاقات (Relationships)، وقائمة الفحوصات الإلزامية (Checklist) التي يجب اتباعها قبل كتابة أي منطق أعمال (Business Logic).

---

## 1. المبدأ المعماري الحاكم: Multi-Tenancy وعزل البيانات

نظامنا مبني على معمارية **متعدد المستأجرين (Multi-Tenant Architecture)**، حيث يملك كل مركز تجاري (Salon / Business) حسابه المستقل وبياناته المعزولة تماماً عن المراكز الأخرى.

### كيف يتم الربط في كل Request؟
```mermaid
sequenceDiagram
    participant Client as Frontend
    participant Protect as protect Middleware
    participant Controller as Any Controller
    participant DB as PostgreSQL (Prisma)

    Client->>Protect: إرسال الطلب + JWT Cookie/Bearer
    Protect->>Protect: فك تشفير التوكن والتحقق من المستخدم
    Protect->>Protect: استخراج effectiveBusinessId
    Note over Protect: req.businessId = effectiveBusinessId<br/>req.user = User
    Protect->>Controller: تمرير الطلب (next)
    Controller->>DB: البحث أو التعديل بشرط: { businessId: req.businessId }
    DB-->>Controller: البيانات المعزولة الخاصة بهذا المركز فقط
    Controller-->>Client: استجابة JSON
```

> [!IMPORTANT]
> **القاعدة الذهبية:** لا يمكن لأي Controller استعلام أو تعديل أي سجل في قاعدة البيانات بدون تمرير `{ businessId: req.businessId }`، وهذا يمنع تماماً ثغرات تسريب البيانات (IDOR Vulnerabilities).

---

## 2. خريطة شجرة العلاقات في قاعدة البيانات (Entity-Relationship Hub)

يعتبر جدول **`Business`** هو النواة المركزية التي ترتبط بها جميع الجداول الأخرى:

```mermaid
erDiagram
    Business ||--o{ User : "طاقم العمل (Staff)"
    Business ||--|| User : "المالك (Owner)"
    Business ||--o{ Category : "التصنيفات"
    Business ||--o{ Service : "الخدمات"
    Business ||--o{ Worker : "الموظفون"
    Business ||--o{ Client : "العملاء"
    Business ||--o{ Package : "الباقات"
    Business ||--o{ Offer : "العروض"
    Business ||--o{ GiftCard : "بطاقات الهدايا"
    Business ||--o{ Appointment : "المواعيد"
    Business ||--o{ PublicBookedSlot : "الفترات المحجوزة"
    Business ||--o| Advertisement : "شريط الإعلانات"

    Worker ||--o{ WorkerSpecialization : "تخصصات الموظف"
    Service ||--o{ WorkerSpecialization : "الخدمات المؤهلة"

    Package ||--o{ PackageService : "خدمات الباقة"
    Service ||--o{ PackageService : "الخدمة المشمولة"

    Appointment ||--o{ AppointmentService : "خدمات الموعد"
    Service ||--o{ AppointmentService : "تفاصيل الخدمة"
    Worker ||--o{ AppointmentService : "الموظف المنفذ"
    Client ||--o{ Appointment : "حجوزات العميل"
    Appointment ||--|| PublicBookedSlot : "مزامنة الفترات"
```

---

## 3. جدول الترابط التفصيلي بين الـ Controllers والـ Schema Models

| # | الموديول والمسار (Route) | المتحكم (Controller) | جداول الـ Prisma المرتبطة | ما يقرأه وما يعدله في قاعدة البيانات |
|---|---|---|---|---|
| **1** | `/api/v1/auth` | [`authController.ts`](./src/controllers/authController.ts) | `User`, `Business` | إنشاء المستخدم والمركز التجاري التابع له عند التسجيل، وإنشاء التوكنات وتخزين الجلسات في Redis. |
| **2** | `/api/v1/business` | [`businessController.ts`](./src/controllers/businessController.ts) | `Business`, `Advertisement`, `User` (Staff) | بيانات المركز، أوقات العمل `workingHours`، العطلات `holidays`، شبكات التواصل، الإعلانات، وموظفي الاستقبال. |
| **3** | `/api/v1/category` | [`categoryController.ts`](./src/controllers/categoryController.ts) | `Category`, `Service` | تصنيفات الخدمات، وحذف التصنيف مع فك ارتباط الخدمات التابعة له (`onDelete: SetNull`). |
| **4** | `/api/v1/service` | [`serviceController.ts`](./src/controllers/serviceController.ts) | `Service`, `Category`, `WorkerSpecialization` | أسعار ومدد وسعات الخدمات، الفترات الثابتة، وربط الخدمات بالموظفين المؤهلين لتنفيذها. |
| **5** | `/api/v1/worker` | [`workerController.ts`](./src/controllers/workerController.ts) | `Worker`, `WorkerSpecialization`, `Service` | بيانات الموظفين، أيام عملهم الأسبوعية، والخدمات المتخصصين فيها عبر `WorkerSpecialization`. |
| **6** | `/api/v1/client` | [`clientController.ts`](./src/controllers/clientController.ts) | `Client`, `Appointment` | العملاء والبحث الذكي بـ `phoneCore`، إحصائيات عدد الزيارات `visitCount` وإجمالي المدفوعات `totalSpent`. |
| **7** | `/api/v1/loyalty` | [`loyaltyController.ts`](./src/controllers/loyaltyController.ts) | `Business` (`loyaltyProgram`), `Client` | مستويات الولاء (Tiers)، وضعي التطبيق (`all_after` / `only_at`)، خصم الأطفال، وفحص استحقاق العميل. |
| **8** | `/api/v1/offer` | [`offerController.ts`](./src/controllers/offerController.ts) | `Offer`, `Service` | عروض التخفيضات (أسبوعية، تواريخ محددة، فترات، أكواد ترويجية)، والخدمات المشمولة. |
| **9** | `/api/v1/package` | [`packageController.ts`](./src/controllers/packageController.ts) | `Package`, `PackageService`, `Service` | الباقات المجمعة التي تضم عدة خدمات بسعر وزمن موحد، وإعادة ترتيب عرضها `order`. |
| **10** | `/api/v1/giftcard` | [`giftCardController.ts`](./src/controllers/giftCardController.ts) | `GiftCard` | إنشاء وفحص واسترداد بطاقات الهدايا بناءً على رقم هاتف المستلم وحالتها. |
| **⭐** | **خدمة مركزية** | [`pricingService.ts`](./src/services/pricingService.ts) | `Service`, `Package`, `Offer`, `Business`, `Client` | محرك التسعير المشترك: يحسب السعر الأصلي، يطابق العروض والولاء والأطفال، ويختار الخصم الأفضل. |

---

## 4. قائمة الفحوصات الإلزامية قبل كتابة أي Business Logic (The Checklist)

قبل كتابة أي كود تعديل أو إنشاء أو حذف داخل أي Controller، يجب المرور على هذه الخطوات الـ 6 بالترتيب:

```mermaid
graph TD
    A[1. فحص هوية المركز req.businessId] --> B[2. التحقق من صحة المدخلات Zod Validation]
    B --> C[3. فحص ملكية الكيانات Resource Ownership]
    C --> D[4. فحص قواعد الأعمال والتوافق Business Rules]
    D --> E[5. تنفيذ العملية داخل Prisma Transaction عند التعدد]
    E --> F[6. تحديث الجداول المرتبطة والإحصائيات التراكمية]
```

### 1️⃣ فحص المستأجر (Tenant Verification)
* التأكد من وجود `req.businessId`.
* إذا لم يوجد (حساب معلق أو توكن غير سليم)، إرجاع خطأ `400` أو `401`.

### 2️⃣ التحقق الصارم من المدخلات (Zod Validation)
* يتم فحص نصوص الوقت (`HH:mm`) والتواريخ (`YYYY-MM-DD`) والأرقام الموجبة عبر Zod Middleware قبل دخول الدالة.
* منع أي قيم سالبة في الأسعار أو المدد أو السعات.

### 3️⃣ فحص ملكية الموارد (Resource Ownership Check) — حماية من IDOR
عندما يستقبل الكنترولر أي معرف مثل `serviceId` أو `workerId` أو `clientId`، **يجب التحقق من أن هذا المعرف يتبع لنفس المركز التجاري:**
```typescript
// ❌ خطأ أمني كارثي: البحث بالـ id فقط
const service = await prisma.service.findUnique({ where: { id: serviceId } });

// ✅ الكود الصحيح: التحقق من التبعية للمركز التجاري الحالي
const service = await prisma.service.findFirst({
  where: { id: serviceId, businessId: req.businessId }
});
if (!service) throw new appError("Service not found", 404);
```

### 4️⃣ فحص قواعد الأعمال والتوافق (Business Rules Check)
* **في المواعيد:** فحص هل المركز مفتوح في هذا اليوم؟ هل الوقت يقع في فترة راحة (Break)؟ هل يصادف عطلة (Holiday)؟
* **في الموظفين:** فحص هل الموظف يعمل في هذا اليوم المختار (`worker.workingDays`)؟ وهل هو مؤهل لهذه الخدمة (`WorkerSpecialization`)؟
* **في السعة:** فحص هل الخدمة تسمح بالتوازي (`allowParallel`) أم بلغت السعة القصوى (`capacity`) في هذا التوقيت؟

### 5️⃣ استخدام المعاملات الآمنة (Prisma Transactions)
كل عملية تتضمن الكتابة في أكثر من جدول يجب تغليفها داخل `prisma.$transaction`:
* **مثال الباقة:** إنشاء الباقة + إنشاء سجلات `PackageService` معاً، فإن فشل أحدهما يتراجع النظام عن الاثنين.
* **مثال الموعد:** إنشاء `Appointment` + إنشاء `AppointmentService` + حجز فترة في `PublicBookedSlot` + زيادة `visitCount` للعميل.

### 6️⃣ تحديث الإحصائيات المشتقة (Denormalized Stats)
لضمان سرعة لوحة التحكم دون الحاجة لعمليات `COUNT` و `SUM` بطيئة، نقوم بتحديث السجلات الإحصائية فورياً:
* عند اكتمال موعد: زيادة `Client.visitCount` و `Client.totalSpent`.
* عند حجز خدمة: زيادة `Service.totalBookingCount`.
* عند حجز باقة: زيادة `Package.totalBookingCount`.

---

## 5. كيف سيستفيد موديول المواعيد (`appointmentController`) القادم من هذا الترابط؟

عندما نبدأ في برمجة المواعيد (Appointments)، ستتجمع كل هذه القطع في سيناريو حجز موحد:

```
طلب إنشاء موعد جديد
   │
   ├── 1. قراءة Business Settings (أوقات الدوام، الفواصل، والعطل)
   ├── 2. استدعاء pricingService (تطبيق خصم العرض الترويجي أو مستوى الولاء تلقائياً)
   ├── 3. فحص WorkerSpecialization (التأكد من أن الموظف يقدم هذه الخدمة ويعمل اليوم)
   ├── 4. فحص PublicBookedSlot (التأكد من عدم وجود تضارب في الوقت)
   ├── 5. فحص GiftCard (في حال الدفع ببطاقة هدية واسترداد قيمتها)
   └── 6. الحفظ في Prisma Transaction وتحديث عدادات العميل والخدمة.
```

---
*تم إعداد هذا التوثيق ليكون مرجعاً أساسياً وموحداً لمعمارية المشروع البرمجية.*
