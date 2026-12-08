import { Prisma, UserRole, AccountStatus, SubscriptionPlan, AppointmentStatus, BookingSource, DiscountType, OfferDayType, GiftCardStatus, AdSpeed } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  console.log("🌱 Starting Database Seeding...");

  // 1. Clean existing demo data if present
  const existingUser = await prisma.user.findUnique({
    where: { email: "demo@nexus.com" },
    include: { ownedBusiness: true },
  });

  if (existingUser?.ownedBusiness) {
    console.log("🧹 Cleaning previous demo business data...");
    await prisma.business.delete({
      where: { id: existingUser.ownedBusiness.id },
    });
    await prisma.user.delete({
      where: { id: existingUser.id },
    });
  }

  // 2. Create Demo User & Business
  console.log("👤 Creating Demo Admin User & Salon...");
  const hashedPassword = await bcrypt.hash("Password123!", 10);

  const demoUser = await prisma.user.create({
    data: {
      email: "demo@nexus.com",
      password: hashedPassword,
      displayName: "سارة العتيبي (Sara)",
      phone: "+966500000001",
      phoneCountry: "SA",
      role: UserRole.admin,
      accountStatus: AccountStatus.active,
      subscriptionPlan: SubscriptionPlan.yearly,
      language: "ar",
      currency: "SAR",
    },
  });

  // Working Hours (09:00 to 21:00, Friday afternoon off)
  const workingHours = {
    Sunday: { start: "09:00", end: "21:00", isOpen: true, hasBreak: false },
    Monday: { start: "09:00", end: "21:00", isOpen: true, hasBreak: false },
    Tuesday: { start: "09:00", end: "21:00", isOpen: true, hasBreak: false },
    Wednesday: { start: "09:00", end: "21:00", isOpen: true, hasBreak: false },
    Thursday: { start: "09:00", end: "22:00", isOpen: true, hasBreak: false },
    Friday: { start: "14:00", end: "22:00", isOpen: true, hasBreak: false },
    Saturday: { start: "09:00", end: "21:00", isOpen: true, hasBreak: false },
  };

  const loyaltyProgram = {
    enabled: true,
    discountApplyMode: "all_after_threshold",
    tiers: [
      { name: "برونزي (Bronze)", requiredBookings: 3, discountPercentage: 5 },
      { name: "فضي (Silver)", requiredBookings: 6, discountPercentage: 10 },
      { name: "ذهبي (Gold)", requiredBookings: 10, discountPercentage: 15 },
      { name: "بلاتيني (Platinum)", requiredBookings: 15, discountPercentage: 20 },
    ],
    kidsDiscount: {
      enabled: true,
      percentage: 15,
    },
  };

  const business = await prisma.business.create({
    data: {
      ownerId: demoUser.id,
      name: "Nexus Beauty Lounge",
      brandDescription: "صالون وسبا نسائي راقٍ يقدم أرقى خدمات العناية بالشعر، الأظافر، البشرة، والمساج بلمسات احترافية وأحدث التقنيات العالمية.",
      country: "SA",
      slotInterval: 30,
      useFixedInterval: true,
      use12HourFormat: true,
      useWorkerFilter: true,
      workingHours: workingHours as unknown as Prisma.InputJsonValue,
      loyaltyProgram: loyaltyProgram as unknown as Prisma.InputJsonValue,
      socialMedia: {
        whatsapp: "966500000001",
        instagram: "nexus.beautylounge",
        tiktok: "nexus_salon",
      } as unknown as Prisma.InputJsonValue,
      whatsappTemplates: {
        confirmation: "مرحباً {clientName}، تم تأكيد موعدك بنجاح في Nexus Beauty Lounge بتاريخ {date} الساعة {time}.",
        reminder: "تذكير: موعدك غداً الساعة {time} في Nexus Beauty Lounge. يسعدنا استقبالك!",
      } as unknown as Prisma.InputJsonValue,
    },
  });

  // Link user to business
  await prisma.user.update({
    where: { id: demoUser.id },
    data: { businessId: business.id },
  });

  // 3. Create Advertisement Banner
  console.log("📢 Creating Advertisement Banner...");
  await prisma.advertisement.create({
    data: {
      businessId: business.id,
      isEnabled: true,
      text: "✨ عرض خاص: خصم 20% على جميع باقات العناية بالأظافر والسبا بمناسبة الافتتاح! كود: NEXUS20 ✨",
      backgroundColor: "#0f172a",
      textColor: "#f8fafc",
      speed: AdSpeed.medium,
      fontSize: 16,
    },
  });

  // 4. Create Categories
  console.log("📂 Creating Categories...");
  const catNails = await prisma.category.create({
    data: { businessId: business.id, categoryName: "العناية بالأظافر (Nails)" },
  });
  const catHair = await prisma.category.create({
    data: { businessId: business.id, categoryName: "العناية بالشعر (Hair)" },
  });
  const catSkin = await prisma.category.create({
    data: { businessId: business.id, categoryName: "العناية بالبشرة (Skin Care)" },
  });
  const catSpa = await prisma.category.create({
    data: { businessId: business.id, categoryName: "المساج والاسترخاء (Spa)" },
  });

  // 5. Create Services
  console.log("💅 Creating Services...");
  const srvManicure = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catNails.id,
      categoryName: catNails.categoryName,
      name: "Classic Manicure",
      nameAr: "كلاسيك مانيكير",
      description: "Complete nail shaping, cuticle care, hand scrub and moisturizing polish.",
      descriptionAr: "تنظيف وبرد الأظافر مع إزالة الجلد الزائد وترطيب اليدين بالزيوت الطبيعية.",
      price: new Prisma.Decimal(80),
      duration: 35,
      color: "#ec4899",
      isActive: true,
      order: 1,
      capacity: 3,
    },
  });

  const srvPedicure = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catNails.id,
      categoryName: catNails.categoryName,
      name: "Classic Pedicure",
      nameAr: "كلاسيك باديكير",
      description: "Relaxing foot bath, scrub, heel softening and luxury nail polish.",
      descriptionAr: "حمام أقدام مهدئ، تقشير وتنعيم الكعبين مع طلاء أظافر فاخر.",
      price: new Prisma.Decimal(100),
      duration: 45,
      color: "#f43f5e",
      isActive: true,
      order: 2,
      capacity: 3,
    },
  });

  const srvChromeNails = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catNails.id,
      categoryName: catNails.categoryName,
      name: "Chrome Gel Polish",
      nameAr: "طلاء كروم جل فاخر",
      description: "High-shine chrome mirror finish nail coating with UV cure.",
      descriptionAr: "طلاء أظافر بلمعة الكروم الزجاجية مع معالجة بالضوء تدوم لأسابيع.",
      price: new Prisma.Decimal(65),
      duration: 25,
      color: "#a855f7",
      isActive: true,
      order: 3,
      capacity: 2,
    },
  });

  const srvHaircut = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catHair.id,
      categoryName: catHair.categoryName,
      name: "Haircut & Blowdry",
      nameAr: "قص وسشوار احترافي",
      description: "Modern professional hair cut tailored to face shape with styling.",
      descriptionAr: "قصة شعر عصرية احترافية تناسب ملامح الوجه مع سشوار وسيروم مغذٍ.",
      price: new Prisma.Decimal(130),
      duration: 45,
      color: "#3b82f6",
      isActive: true,
      order: 4,
      capacity: 2,
    },
  });

  const srvHairTreatment = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catHair.id,
      categoryName: catHair.categoryName,
      name: "Deep Collagen Treatment",
      nameAr: "جلسة كولاجين وترميم الشعر",
      description: "Deep restorative mask for dry and damaged hair restore natural shine.",
      descriptionAr: "ترميم عميق لألياف الشعر التالف مع ماسك الكولاجين لإعادة الحيوية واللمعان.",
      price: new Prisma.Decimal(280),
      duration: 90,
      color: "#0284c7",
      isActive: true,
      order: 5,
      capacity: 2,
    },
  });

  const srvHydrafacial = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catSkin.id,
      categoryName: catSkin.categoryName,
      name: "HydraFacial Glow",
      nameAr: "تنظيف بشرة هيدرافاشيال متكامل",
      description: "Deep pore suction, hydration, exfoliation, and antioxidant infusion.",
      descriptionAr: "تنظيف مسام عميق، تقشير لطيف وتغذية البشرة بسيرومات الفيتامينات ومضادات الأكسدة.",
      price: new Prisma.Decimal(220),
      duration: 60,
      color: "#10b981",
      isActive: true,
      order: 6,
      capacity: 2,
    },
  });

  const srvFullFaceWax = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catSkin.id,
      categoryName: catSkin.categoryName,
      name: "Full Face Wax & Glow",
      nameAr: "إزالة شعر الوجه بالشمع الذهبي",
      description: "Gentle facial waxing followed by soothing aloe vera treatment.",
      descriptionAr: "إزالة شعر الوجه بالكامل بالشمع الإيطالي الحساس مع ماسك الألوفيرا المهدئ.",
      price: new Prisma.Decimal(70),
      duration: 30,
      color: "#059669",
      isActive: true,
      order: 7,
      capacity: 2,
    },
  });

  const srvSwedishMassage = await prisma.service.create({
    data: {
      businessId: business.id,
      categoryId: catSpa.id,
      categoryName: catSpa.categoryName,
      name: "Swedish Relax Massage",
      nameAr: "مساج استرخائي سويدي (60 دقيقة)",
      description: "Full body relaxation massage using organic essential oils.",
      descriptionAr: "جلسة مساج كامل للجسم بالزيوت العطرية الدافئة لتخفيف التوتر وإراحة العضلات.",
      price: new Prisma.Decimal(250),
      duration: 60,
      color: "#f59e0b",
      isActive: true,
      order: 8,
      capacity: 1,
    },
  });

  // 6. Create Staff / Workers & Specializations
  console.log("👩‍💼 Creating Staff Members & Specializations...");
  const workerDays = {
    Sunday: true,
    Monday: true,
    Tuesday: true,
    Wednesday: true,
    Thursday: true,
    Friday: false,
    Saturday: true,
  };

  const workerNoura = await prisma.worker.create({
    data: {
      businessId: business.id,
      name: "نورة الشمري",
      nameEn: "Noura Al-Shammari",
      phone: "+966551000001",
      isActive: true,
      workingDays: workerDays as unknown as Prisma.InputJsonValue,
    },
  });

  const workerArina = await prisma.worker.create({
    data: {
      businessId: business.id,
      name: "أرينا إيفانوفا",
      nameEn: "Arina Ivanova",
      phone: "+966551000002",
      isActive: true,
      workingDays: workerDays as unknown as Prisma.InputJsonValue,
    },
  });

  const workerReem = await prisma.worker.create({
    data: {
      businessId: business.id,
      name: "ريم العبدالله",
      nameEn: "Reem Al-Abdullah",
      phone: "+966551000003",
      isActive: true,
      workingDays: workerDays as unknown as Prisma.InputJsonValue,
    },
  });

  // Link Specializations
  // Noura: Hair Specialist
  await prisma.workerSpecialization.createMany({
    data: [
      { workerId: workerNoura.id, serviceId: srvHaircut.id },
      { workerId: workerNoura.id, serviceId: srvHairTreatment.id },
    ],
  });

  // Arina: Nails Specialist
  await prisma.workerSpecialization.createMany({
    data: [
      { workerId: workerArina.id, serviceId: srvManicure.id },
      { workerId: workerArina.id, serviceId: srvPedicure.id },
      { workerId: workerArina.id, serviceId: srvChromeNails.id },
    ],
  });

  // Reem: Skin & Spa Specialist
  await prisma.workerSpecialization.createMany({
    data: [
      { workerId: workerReem.id, serviceId: srvHydrafacial.id },
      { workerId: workerReem.id, serviceId: srvFullFaceWax.id },
      { workerId: workerReem.id, serviceId: srvSwedishMassage.id },
    ],
  });

  // 7. Create Clients (With varying loyalty levels)
  console.log("👥 Creating Clients with Loyalty History...");
  const clientMaha = await prisma.client.create({
    data: {
      businessId: business.id,
      name: "مها السبيعي (VIP)",
      phone: "+966551234567",
      phoneCore: "551234567",
      visitCount: 12, // Gold Tier (15% discount)
      totalSpent: new Prisma.Decimal(2450),
      notes: "عميلة مميزة تفضل القهوة العربية وتفضل مواعيد نهاية الأسبوع.",
      source: "dashboard",
    },
  });

  const clientLina = await prisma.client.create({
    data: {
      businessId: business.id,
      name: "لينا القحطاني",
      phone: "+966509876543",
      phoneCore: "509876543",
      visitCount: 5, // Bronze Tier (5% discount)
      totalSpent: new Prisma.Decimal(720),
      notes: "حساسية خفيفة من الزيوت العطرية المركزة.",
      source: "public",
    },
  });

  const clientHuda = await prisma.client.create({
    data: {
      businessId: business.id,
      name: "هدى الدوسري",
      phone: "+966567891234",
      phoneCore: "567891234",
      visitCount: 1, // New Client
      totalSpent: new Prisma.Decimal(180),
      source: "public",
    },
  });

  // 8. Create Packages
  console.log("🎁 Creating Service Packages...");
  const pkgBridal = await prisma.package.create({
    data: {
      businessId: business.id,
      name: "Royal Bridal Spa Package",
      nameAr: "باقة العروس الملكية المتكاملة",
      description: "Luxury VIP head-to-toe beauty package: Manicure, Pedicure, Hair styling and Hydrafacial glow.",
      descriptionAr: "باقة شاملة للعناية الفائقة: مانيكير + باديكير + قص وسشوار + جلسة هيدرافاشيال كاملة لتألق لا مثيل له.",
      price: new Prisma.Decimal(420),
      originalPrice: new Prisma.Decimal(530),
      duration: 180,
      isActive: true,
      totalBookingCount: 8,
    },
  });

  await prisma.packageService.createMany({
    data: [
      { packageId: pkgBridal.id, serviceId: srvManicure.id },
      { packageId: pkgBridal.id, serviceId: srvPedicure.id },
      { packageId: pkgBridal.id, serviceId: srvHaircut.id },
      { packageId: pkgBridal.id, serviceId: srvHydrafacial.id },
    ],
  });

  // 9. Create Promotional Offers
  console.log("🏷️ Creating Offers & Promo Codes...");
  await prisma.offer.create({
    data: {
      businessId: business.id,
      name: "Midweek Self-Care Discount",
      nameAr: "خصم منتصف الأسبوع (الأحد والاثنين)",
      enabled: true,
      discountType: DiscountType.percentage,
      discountValue: new Prisma.Decimal(15),
      dayType: OfferDayType.specific,
      specificDays: ["Sunday", "Monday"] as unknown as Prisma.InputJsonValue,
      includedServices: [srvManicure.id, srvPedicure.id, srvSwedishMassage.id] as unknown as Prisma.InputJsonValue,
    },
  });

  await prisma.offer.create({
    data: {
      businessId: business.id,
      name: "Opening Promo Code 20%",
      nameAr: "كود خصم الافتتاح 20%",
      enabled: true,
      discountType: DiscountType.percentage,
      discountValue: new Prisma.Decimal(20),
      dayType: OfferDayType.promoCode,
      promoCode: "NEXUS20",
      requiresPromoCode: true,
    },
  });

  // 10. Create Gift Cards
  console.log("💌 Creating Gift Cards...");
  await prisma.giftCard.create({
    data: {
      businessId: business.id,
      senderName: "ريما خالد",
      senderPhone: "+966501112233",
      recipientName: "مها السبيعي",
      recipientPhone: "+966551234567",
      amount: new Prisma.Decimal(300),
      message: "عيد ميلاد سعيد يا أحلى صديقة! استمتعي بيوم استرخاء كامل في الصالون 💕",
      status: GiftCardStatus.confirmed,
      isUsed: false,
    },
  });

  // 11. Create Appointments & Public Booked Slots
  console.log("📅 Creating Sample Appointments...");
  const todayStr = new Date().toISOString().split("T")[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split("T")[0];

  // Appointment 1: Today confirmed for Maha
  const app1 = await prisma.appointment.create({
    data: {
      businessId: business.id,
      clientId: clientMaha.id,
      clientName: clientMaha.name,
      clientPhone: clientMaha.phone,
      date: todayStr,
      time: "14:00",
      duration: 60,
      price: new Prisma.Decimal(220),
      originalPrice: new Prisma.Decimal(220),
      discount: new Prisma.Decimal(0),
      status: AppointmentStatus.confirmed,
      source: BookingSource.dashboard,
      notes: "جلسة هيدرافاشيال دورية",
    },
  });

  await prisma.appointmentService.create({
    data: {
      appointmentId: app1.id,
      serviceId: srvHydrafacial.id,
      workerId: workerReem.id,
      serviceName: srvHydrafacial.nameAr || srvHydrafacial.name,
      price: srvHydrafacial.price,
      duration: srvHydrafacial.duration,
    },
  });

  await prisma.publicBookedSlot.create({
    data: {
      businessId: business.id,
      appointmentId: app1.id,
      date: todayStr,
      time: "14:00",
      duration: 60,
      serviceId: srvHydrafacial.id,
      status: AppointmentStatus.confirmed,
      source: BookingSource.dashboard,
      workerIds: [workerReem.id] as unknown as Prisma.InputJsonValue,
    },
  });

  // Appointment 2: Tomorrow pending for Lina
  const app2 = await prisma.appointment.create({
    data: {
      businessId: business.id,
      clientId: clientLina.id,
      clientName: clientLina.name,
      clientPhone: clientLina.phone,
      date: tomorrowStr,
      time: "16:30",
      duration: 80,
      price: new Prisma.Decimal(171), // 180 - 5% Bronze discount
      originalPrice: new Prisma.Decimal(180),
      discount: new Prisma.Decimal(9),
      status: AppointmentStatus.pending,
      source: BookingSource.public,
      notes: "حجز عبر الرابط العام للصالون",
    },
  });

  await prisma.appointmentService.createMany({
    data: [
      {
        appointmentId: app2.id,
        serviceId: srvManicure.id,
        workerId: workerArina.id,
        serviceName: srvManicure.nameAr || srvManicure.name,
        price: srvManicure.price,
        duration: srvManicure.duration,
      },
      {
        appointmentId: app2.id,
        serviceId: srvPedicure.id,
        workerId: workerArina.id,
        serviceName: srvPedicure.nameAr || srvPedicure.name,
        price: srvPedicure.price,
        duration: srvPedicure.duration,
      },
    ],
  });

  await prisma.publicBookedSlot.create({
    data: {
      businessId: business.id,
      appointmentId: app2.id,
      date: tomorrowStr,
      time: "16:30",
      duration: 80,
      serviceId: srvManicure.id,
      status: AppointmentStatus.pending,
      source: BookingSource.public,
      workerIds: [workerArina.id] as unknown as Prisma.InputJsonValue,
    },
  });

  // 12. Create Notifications
  console.log("🔔 Creating In-App Notifications...");
  await prisma.notification.createMany({
    data: [
      {
        businessId: business.id,
        title: "حجز جديد عبر الرابط العام من لينا القحطاني",
        clientName: "لينا القحطاني",
        amount: "171 SAR",
        time: `${tomorrowStr} 16:30`,
        icon: "📅",
        type: "appointment",
        isRead: false,
      },
      {
        businessId: business.id,
        title: "تم استلام بطاقة إهداء جديدة بقيمة 300 ريال لمها السبيعي",
        clientName: "ريما خالد",
        amount: "300 SAR",
        time: `${todayStr} 11:15`,
        icon: "🎁",
        type: "giftcard",
        isRead: false,
      },
      {
        businessId: business.id,
        title: "مها السبيعي وصلت إلى المستوى الذهبي (Gold Tier) 🏆",
        clientName: "مها السبيعي",
        amount: "15% خصم",
        time: todayStr,
        icon: "⭐",
        type: "loyalty",
        isRead: true,
      },
    ],
  });

  console.log("\n========================================================");
  console.log("✅ DATABASE SEEDING COMPLETED SUCCESSFULLY!");
  console.log("========================================================");
  console.log("🔑 Demo Login Credentials:");
  console.log("   • Email:    demo@nexus.com");
  console.log("   • Password: Password123!");
  console.log("🏢 Business Name: Nexus Beauty Lounge");
  console.log(`🆔 Business ID:   ${business.id}`);
  console.log("========================================================\n");
}

main()
  .catch((e) => {
    console.error("❌ Seeding Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
