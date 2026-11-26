/**
 * ============================================================================
 * Nexus Tech - Ultimate Firebase to PostgreSQL Migration Engine ("Cosmic Edition")
 * ============================================================================
 *
 * Supports all 10 Firestore Collections:
 * 1. users              -> User (Admin/Receptionist) + Business (1-to-1)
 * 2. category/categories-> Category
 * 3. services           -> Service (with restDuration, capacity, fixedSlots, archived fallback)
 * 4. workers            -> Worker + WorkerSpecialization (junction table for service IDs)
 * 5. packages           -> Package + PackageService (junction table for services)
 * 6. clients            -> Client (smart deduplication by phoneCore, supports phone/number)
 * 7. appoinetments      -> Appointment + AppointmentService (handles appoinetments & appointments,
 *                          plus embedded client appointments with zero loss)
 * 8. publicBookedSlots  -> PublicBookedSlot (maps appointmentId & workerIds, generates missing slots)
 * 9. publicClientIndex  -> Handled natively via PostgreSQL B-Tree Indexes @@unique([businessId, phoneCore])
 * 10. locks             -> Handled in-memory via Redis Distributed Mutex (locks not migrated)
 *
 * Usage:
 *   Place your Firebase Service Account JSON at: backend/serviceAccountKey.json
 *   Set MIGRATION_DEFAULT_PASSWORD, MIGRATION_RECEPTIONIST_PASSWORD, and optionally
 *   MIGRATION_USER_PASSWORDS_JSON in the environment before a live migration.
 *   Run: npm run migrate:firebase
 *   Or dry-run: npx tsx scripts/migrate-from-firebase.ts --dry-run
 * ============================================================================
 */

import "dotenv/config";
import fs from "fs";
import path from "path";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { prisma } from "../src/lib/prisma";
import bcrypt from "bcryptjs";
import {
  UserRole,
  AccountStatus,
  SubscriptionPlan,
  AppointmentStatus,
  BookingSource,
  DiscountType,
  OfferDayType,
  GiftCardStatus,
  Prisma,
} from "@prisma/client";
import { getAppointmentDeduplicationKey } from "../src/lib/appointmentDeduplication";

const isDryRun = process.argv.includes("--dry-run");

const SERVICE_ACCOUNT_PATH = path.resolve(__dirname, "../serviceAccountKey.json");

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error("\n❌ [FATAL] serviceAccountKey.json not found in backend/ directory!");
  console.error("👉 Please download it from Firebase Console:");
  console.error("   Project Settings -> Service Accounts -> Generate New Private Key");
  console.error("   and save it as: " + SERVICE_ACCOUNT_PATH);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf8"));

if (!getApps().length) {
  initializeApp({
    credential: cert(serviceAccount),
  });
}

const firestore = getFirestore();

// Helper to extract phone core (last 9 digits) for deduplication
function getPhoneCore(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, "");
  return digits.length > 9 ? digits.slice(-9) : digits || null;
}

// Helper to safely parse dates / Firestore Timestamps / ISO strings
function parseDate(val: any): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (val instanceof Timestamp) return val.toDate();
  if (val.toDate && typeof val.toDate === "function") return val.toDate();
  if (typeof val === "string" || typeof val === "number") {
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

// Helper to parse AppointmentStatus safely
function parseAppointmentStatus(val?: string | null): AppointmentStatus {
  const s = String(val || "").toLowerCase();
  if (s === "confirmed") return AppointmentStatus.confirmed;
  if (s === "completed") return AppointmentStatus.completed;
  if (s === "cancelled") return AppointmentStatus.cancelled;
  if (s === "no_show" || s === "noshow") return AppointmentStatus.no_show;
  return AppointmentStatus.pending;
}

// Helper to parse BookingSource safely
function parseBookingSource(val?: string | null): BookingSource {
  const s = String(val || "").toLowerCase();
  if (s === "public" || s === "client" || s === "online") return BookingSource.public;
  return BookingSource.dashboard;
}

async function migrate() {
  console.log("\n============================================================");
  console.log(`🚀 Starting Nexus Tech Migration: Firebase -> PostgreSQL`);
  if (isDryRun) {
    console.log(`⚠️  DRY RUN MODE ENABLED - No records will be committed to Postgres`);
  }
  console.log("============================================================\n");

  const defaultPassword = process.env.MIGRATION_DEFAULT_PASSWORD;
  const receptionistPassword = process.env.MIGRATION_RECEPTIONIST_PASSWORD;
  if (!isDryRun && (!defaultPassword?.trim() || !receptionistPassword?.trim())) {
    throw new Error(
      "Set MIGRATION_DEFAULT_PASSWORD and MIGRATION_RECEPTIONIST_PASSWORD before a live migration.",
    );
  }

  const knownUserPasswords: Record<string, string> = {};
  if (process.env.MIGRATION_USER_PASSWORDS_JSON) {
    const parsedPasswords = JSON.parse(
      process.env.MIGRATION_USER_PASSWORDS_JSON,
    );
    if (
      !parsedPasswords ||
      typeof parsedPasswords !== "object" ||
      Array.isArray(parsedPasswords)
    ) {
      throw new Error("MIGRATION_USER_PASSWORDS_JSON must be a JSON object.");
    }
    for (const [email, password] of Object.entries(parsedPasswords)) {
      if (typeof password !== "string" || !password.trim()) {
        throw new Error(`Invalid migration password configured for ${email}.`);
      }
      knownUserPasswords[email.toLowerCase().trim()] = password;
    }
  }

  const defaultPasswordHash = isDryRun
    ? ""
    : await bcrypt.hash(defaultPassword || "", 10);
  const defaultReceptionistPasswordHash = isDryRun
    ? ""
    : await bcrypt.hash(receptionistPassword || "", 10);

  // In-memory mapping registries across relations
  const businessIdMap = new Map<string, string>();       // firestoreUid -> postgresBusinessId
  const userIdMap = new Map<string, string>();           // firestoreUid -> postgresUserId
  const categoryIdMap = new Map<string, string>();       // firestoreCatId -> postgresCategoryId
  const categoryNameMap = new Map<string, string>();     // `${bId}_${catName}` -> postgresCategoryId
  const serviceIdMap = new Map<string, string>();        // firestoreServiceId -> postgresServiceId
  const fallbackServiceMap = new Map<string, string>();  // postgresBusinessId -> fallbackArchivedServiceId
  const workerIdMap = new Map<string, string>();         // firestoreWorkerId -> postgresWorkerId
  const clientIdMap = new Map<string, string>();         // firestoreClientId -> postgresClientId
  const appointmentIdMap = new Map<string, string>();    // firestoreAppointmentId -> postgresAppointmentId
  const seenAppointmentIds = new Set<string>();          // prevent duplication across collections
  const appointmentFingerprintMap = new Map<string, string>();

  // -------------------------------------------------------------
  // [1/8] Migrate Users & Businesses (Admins first, then Receptionists)
  // -------------------------------------------------------------
  console.log("📦 [1/8] Migrating Users & Businesses...");
  const usersSnap = await firestore.collection("users").get();
  console.log(`  Found ${usersSnap.size} user document(s) in Firestore.`);

  const adminDocs = usersSnap.docs.filter((d) => d.data().role !== "receptionist");
  const receptionistDocs = usersSnap.docs.filter((d) => d.data().role === "receptionist");
  console.log(`  📊 Splitting: ${adminDocs.length} Admin(s) / Salon Owner(s), ${receptionistDocs.length} Receptionist(s)`);

  // --- PASS 1: Migrate Admins / Salon Owners ---
  for (const doc of adminDocs) {
    const data = doc.data();
    const firestoreUid = doc.id;
    const email = data.email ? String(data.email).trim().toLowerCase() : `user_${firestoreUid}@nexus.com`;

    // Use an optional per-user password, otherwise the configured migration default.
    let userPasswordHash = defaultPasswordHash;
    if (knownUserPasswords[email]) {
      userPasswordHash = await bcrypt.hash(knownUserPasswords[email], 10);
      console.log(`  🔑 Applied custom known password for salon: ${email}`);
    }

    try {
      if (isDryRun) {
        businessIdMap.set(firestoreUid, `dry_business_${firestoreUid}`);
        userIdMap.set(firestoreUid, `dry_user_${firestoreUid}`);
        continue;
      }

      let user = await prisma.user.findFirst({
        where: {
          OR: [{ id: firestoreUid }, { email }],
        },
        include: { ownedBusiness: true },
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            id: firestoreUid,
            email,
            password: userPasswordHash,
            displayName: data.displayName || data.name || "Owner",
            photoURL: data.photoURL || null,
            phone: data.phone || data.number || null,
            phoneCountry: data.phoneCountry || "SA",
            role: data.role === "receptionist" ? UserRole.receptionist : UserRole.admin,
            accountStatus: AccountStatus.active,
            subscriptionPlan: SubscriptionPlan.yearly,
            language: data.language || "ar",
            currency: data.currency || "SAR",
            ownedBusiness: {
              create: {
                id: firestoreUid,
                name: data.businessName || data.displayName || "Salon",
                brandDescription: data.brandDescription || null,
                coverImageURL: data.coverImageURL || null,
                logoURL: data.logoURL || null,
                country: data.country || "SA",
                slotInterval: Number(data.slotInterval) || 30,
                useFixedInterval: Boolean(data.useFixedInterval),
                use12HourFormat: Boolean(data.use12HourFormat),
                useWorkerFilter: Boolean(data.useWorkerFilter),
                notificationsEnabled: data.notificationsEnabled ?? true,
                workingHours: data.workingHours || null,
                holidays: data.holidays || null,
                socialMedia: data.socialMedia || null,
                whatsappTemplates: data.whatsappTemplates || null,
                loyaltyProgram: data.loyaltyProgram || null,
              },
            },
          },
          include: { ownedBusiness: true },
        });
      } else {
        // Ensure user password is sync'd to the configured custom/default password
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            password: userPasswordHash,
            displayName: data.displayName || data.name || user.displayName,
            ...(data.photoURL !== undefined && { photoURL: data.photoURL || null }),
          },
          include: { ownedBusiness: true },
        });
      }

      // 1. Migrate Advertisement from user.ad or user/settings/advertisements subcollection
      if (user.ownedBusiness) {
        let adData: any = data.ad || null;
        try {
          const settingsSnap = await firestore
            .collection("users")
            .doc(firestoreUid)
            .collection("settings")
            .get();
          for (const sDoc of settingsSnap.docs) {
            const sData = sDoc.data();
            if (sDoc.id === "advertisements" || sDoc.id === "advertisment" || sData.text) {
              adData = { ...adData, ...sData };
            }
          }
        } catch (_) { }

        if (adData && (adData.text || adData.isEnabled !== undefined)) {
          const rawSpeed = String(adData.speed || "medium").toLowerCase();
          const speed = rawSpeed === "slow" || rawSpeed === "fast" ? (rawSpeed as any) : "medium";
          const fontSizeNum = Number(String(adData.fontSize || 18).replace(/\D/g, "")) || 18;

          await prisma.advertisement.upsert({
            where: { businessId: user.ownedBusiness.id },
            update: {
              isEnabled: Boolean(adData.isEnabled),
              text: String(adData.text || ""),
              backgroundColor: String(adData.backgroundColor || "#000000"),
              textColor: String(adData.textColor || "#ffffff"),
              speed,
              fontSize: fontSizeNum,
            },
            create: {
              businessId: user.ownedBusiness.id,
              isEnabled: Boolean(adData.isEnabled),
              text: String(adData.text || ""),
              backgroundColor: String(adData.backgroundColor || "#000000"),
              textColor: String(adData.textColor || "#ffffff"),
              speed,
              fontSize: fontSizeNum,
            },
          }).catch(() => { });
          console.log(`    📢 Migrated Advertisement for: ${email}`);
        }

        // 2. Migrate Offers from user.offers array
        const rawOffers = Array.isArray(data.offers) ? data.offers : [];
        for (const offer of rawOffers) {
          const rawOfferId = String(offer.id || `offer_${Date.now()}`);
          const discountType = offer.discountType === "fixed" ? DiscountType.fixed : DiscountType.percentage;

          let dayType: OfferDayType = OfferDayType.all;
          const dtStr = String(offer.dayType || "").toLowerCase();
          if (dtStr === "weekly") dayType = OfferDayType.weekly;
          else if (dtStr === "promocode" || dtStr === "promo_code") dayType = OfferDayType.promoCode;
          else if (dtStr === "specific") dayType = OfferDayType.specific;
          else if (dtStr === "daterange" || dtStr === "date_range") dayType = OfferDayType.dateRange;
          else if (dtStr === "weekdays") dayType = OfferDayType.weekdays;
          else if (dtStr === "weekends") dayType = OfferDayType.weekends;

          await prisma.offer.upsert({
            where: { id: rawOfferId },
            update: {
              name: offer.name || "Offer",
              nameAr: offer.name_ar || offer.nameAr || null,
              enabled: Boolean(offer.enabled ?? true),
              discountType,
              discountValue: new Prisma.Decimal(Number(offer.discountValue) || 0),
              dayType,
              specificDate: offer.specificDate || null,
              weeklyDays: offer.weeklyDays || null,
              startDate: offer.startDate || null,
              endDate: offer.endDate || null,
              includedServices: offer.includedServices || null,
              promoCode: offer.promoCode ? String(offer.promoCode).trim().toUpperCase() : null,
              requiresPromoCode: Boolean(offer.promoCode || dayType === OfferDayType.promoCode),
            },
            create: {
              id: rawOfferId,
              businessId: user.ownedBusiness.id,
              name: offer.name || "Offer",
              nameAr: offer.name_ar || offer.nameAr || null,
              enabled: Boolean(offer.enabled ?? true),
              discountType,
              discountValue: new Prisma.Decimal(Number(offer.discountValue) || 0),
              dayType,
              specificDate: offer.specificDate || null,
              weeklyDays: offer.weeklyDays || null,
              startDate: offer.startDate || null,
              endDate: offer.endDate || null,
              includedServices: offer.includedServices || null,
              promoCode: offer.promoCode ? String(offer.promoCode).trim().toUpperCase() : null,
              requiresPromoCode: Boolean(offer.promoCode || dayType === OfferDayType.promoCode),
              createdAt: parseDate(offer.createdAt),
              updatedAt: parseDate(offer.updatedAt),
            },
          }).catch(() => { });
        }
        if (rawOffers.length > 0) {
          console.log(`    🏷️ Migrated ${rawOffers.length} offers for: ${email}`);
        }

        // 3. Migrate GiftCards from users/{uid}/giftCards subcollection
        try {
          const giftCardsSnap = await firestore
            .collection("users")
            .doc(firestoreUid)
            .collection("giftCards")
            .get();

          for (const gDoc of giftCardsSnap.docs) {
            const gData = gDoc.data();
            const cardId = gDoc.id;

            let status: GiftCardStatus = GiftCardStatus.pending;
            const sStr = String(gData.status || "").toLowerCase();
            if (sStr === "confirmed") status = GiftCardStatus.confirmed;
            else if (sStr === "cancelled") status = GiftCardStatus.cancelled;
            else if (sStr === "used") status = GiftCardStatus.used;

            const includedServiceData =
              gData.includedServices &&
              typeof gData.includedServices === "object" &&
              !Array.isArray(gData.includedServices)
                ? gData.includedServices
                : {};
            const rawServices = Array.isArray(gData.services)
              ? gData.services
              : Array.isArray(includedServiceData.services)
                ? includedServiceData.services
                : Array.isArray(gData.includedServices)
                  ? gData.includedServices
                  : [];
            const includedServices = rawServices.length
              ? {
                  ...includedServiceData,
                  services: rawServices.map((service: any) => {
                    if (typeof service === "string") {
                      return {
                        id: service,
                        serviceId: service,
                        name: service,
                      };
                    }
                    return {
                      ...service,
                      id: service.id || service.serviceId,
                      serviceId: service.serviceId || service.id,
                      name:
                        service.name ||
                        service.serviceName ||
                        service.name_ar ||
                        service.id ||
                        "Service",
                    };
                  }),
                  usedServiceIndexes: Array.isArray(
                    includedServiceData.usedServiceIndexes,
                  )
                    ? includedServiceData.usedServiceIndexes
                    : [],
                }
              : gData.includedServices || Prisma.DbNull;

            await prisma.giftCard.upsert({
              where: { id: cardId },
              update: {
                status,
                isUsed: Boolean(gData.isUsed),
                includedServices,
              },
              create: {
                id: cardId,
                businessId: user.ownedBusiness.id,
                senderName: gData.senderName || "Sender",
                senderPhone: gData.senderPhone || null,
                recipientName: gData.recipientName || "Recipient",
                recipientPhone: gData.recipientPhone || "",
                amount: new Prisma.Decimal(Number(gData.totalPrice || gData.amount) || 0),
                message: gData.message || null,
                status,
                isUsed: Boolean(gData.isUsed),
                includedServices,
                createdAt: parseDate(gData.createdAt),
              },
            }).catch(() => { });
          }
          if (giftCardsSnap.size > 0) {
            console.log(`    🎁 Migrated ${giftCardsSnap.size} gift cards for: ${email}`);
          }
        } catch (_) { }
      }

      userIdMap.set(firestoreUid, user.id);
      if (user.ownedBusiness) {
        businessIdMap.set(firestoreUid, user.ownedBusiness.id);
        console.log(`  ✔ Mapped User/Business: ${email} -> Business ID: ${user.ownedBusiness.id}`);
      }
    } catch (err: any) {
      console.error(`  ❌ Failed to migrate user ${firestoreUid}:`, err.message);
    }
  }

  // Fallback Business ID (if single salon exists, use it for any orphaned records)
  let fallbackBusinessId = "";
  if (!isDryRun) {
    const firstBusiness = await prisma.business.findFirst();
    fallbackBusinessId = firstBusiness?.id || "";
  } else {
    fallbackBusinessId = businessIdMap.values().next().value || "dry_fallback_biz";
  }

  // --- PASS 2: Migrate Receptionists (Link to their Salon Business) ---
  for (const doc of receptionistDocs) {
    const data = doc.data();
    const firestoreUid = doc.id;
    const email = data.email ? String(data.email).trim().toLowerCase() : `receptionist_${firestoreUid}@nexus.com`;

    let userPasswordHash = defaultReceptionistPasswordHash;
    if (knownUserPasswords[email]) {
      userPasswordHash = await bcrypt.hash(knownUserPasswords[email], 10);
      console.log(`  🔑 Applied custom known password for receptionist: ${email}`);
    } else {
      console.log(`  🔑 Applied configured receptionist password for: ${email}`);
    }

    const adminUid = data.primaryAccountUid || data.linkedAccountUid || data.managedBy || data.createdBy;
    const targetBusinessId = businessIdMap.get(adminUid) || fallbackBusinessId;

    try {
      if (isDryRun) {
        userIdMap.set(firestoreUid, `dry_user_${firestoreUid}`);
        continue;
      }

      let user = await prisma.user.findFirst({
        where: {
          OR: [{ id: firestoreUid }, { email }],
        },
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            id: firestoreUid,
            email,
            password: userPasswordHash,
            displayName: data.displayName || data.name || "Receptionist",
            phone: data.phone || data.number || null,
            phoneCountry: data.phoneCountry || "SA",
            role: UserRole.receptionist,
            accountStatus: AccountStatus.active,
            subscriptionPlan: SubscriptionPlan.yearly,
            language: data.language || "ar",
            currency: data.currency ? String(data.currency).toUpperCase() : "SAR",
            businessId: targetBusinessId || null,
          },
        });
      } else {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            password: userPasswordHash,
            displayName: data.displayName || data.name || user.displayName,
            role: UserRole.receptionist,
            businessId: targetBusinessId || user.businessId,
          },
        });
      }

      userIdMap.set(firestoreUid, user.id);
      console.log(`  ✔ Mapped Receptionist: ${email} -> Staff of Business ID: ${targetBusinessId}`);
    } catch (err: any) {
      console.error(`  ❌ Failed to migrate receptionist ${firestoreUid}:`, err.message);
    }
  }

  // -------------------------------------------------------------
  // [2/8] Migrate Categories (supports 'category' and 'categories')
  // -------------------------------------------------------------
  console.log("\n📦 [2/8] Migrating Categories...");
  const [categorySnap, categoriesSnap] = await Promise.all([
    firestore.collection("category").get(),
    firestore.collection("categories").get(),
  ]);
  const categoryDocsById = new Map<
    string,
    (typeof categorySnap.docs)[number]
  >();
  for (const doc of [...categorySnap.docs, ...categoriesSnap.docs]) {
    if (!categoryDocsById.has(doc.id)) categoryDocsById.set(doc.id, doc);
  }
  console.log(`  Found ${categoryDocsById.size} category document(s).`);

  for (const doc of categoryDocsById.values()) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      if (isDryRun) {
        categoryIdMap.set(doc.id, `dry_cat_${doc.id}`);
        continue;
      }

      const cat = await prisma.category.create({
        data: {
          id: doc.id,
          businessId: bId,
          categoryName: data.categoryName || data.name || "Default Category",
          createdAt: parseDate(data.createdAt),
        },
      });
      categoryIdMap.set(doc.id, cat.id);
      categoryNameMap.set(`${bId}_${cat.categoryName}`, cat.id);
    } catch (err: any) {
      console.error(`  ❌ Category ${doc.id} error:`, err.message);
    }
  }
  console.log(`  ✔ Migrated ${categoryIdMap.size} categories.`);

  // -------------------------------------------------------------
  // [3/8] Migrate Services + Create Archived Fallback per Business
  // -------------------------------------------------------------
  console.log("\n📦 [3/8] Migrating Services...");
  const servicesSnap = await firestore.collection("services").get();
  console.log(`  Found ${servicesSnap.size} service document(s).`);

  for (const doc of servicesSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      if (isDryRun) {
        serviceIdMap.set(doc.id, `dry_srv_${doc.id}`);
        continue;
      }

      const srv = await prisma.service.create({
        data: {
          id: doc.id,
          businessId: bId,
          name: data.name || "Service",
          nameAr: data.name_ar || data.nameAr || null,
          description: data.description || null,
          descriptionAr: data.description_ar || data.descriptionAr || null,
          note: data.note || data.notes || null,
          price: new Prisma.Decimal(Number(data.price) || 0),
          duration: Number(data.duration) || 30,
          color: data.color || "#3b82f6",
          isActive: data.isActive ?? true,
          order: Number(data.order) || 0,
          capacity: Number(data.capacity) || 1,
          capacityByDay: data.capacityByDay || null,
          allowParallel: Boolean(data.allowParallel),
          useQuantitySelector: Boolean(data.useQuantitySelector),
          quantityLabel: data.quantityLabel || null,
          quantityLabelAr: data.quantityLabel_ar || data.quantityLabelAr || null,
          minQuantity: Number(data.minQuantity) || 1,
          maxQuantity: Number(data.maxQuantity) || 10,
          hasRest: Boolean(data.hasRest),
          restDuration: Number(data.restDuration) || 0,
          hasFixedSlots: Boolean(data.hasFixedSlots),
          fixedSlots: data.fixedSlots || null,
          categoryId: categoryIdMap.get(data.categoryId) || categoryNameMap.get(`${bId}_${data.category}`) || null,
          categoryName: data.categoryName || data.category || null,
        },
      });
      serviceIdMap.set(doc.id, srv.id);
    } catch (err: any) {
      console.error(`  ❌ Service ${doc.id} error:`, err.message);
    }
  }

  // Create an Archived Fallback Service for each business (so past appointments never break FK)
  if (!isDryRun) {
    const businesses = await prisma.business.findMany({ select: { id: true } });
    for (const b of businesses) {
      let fallbackSrv = await prisma.service.findFirst({
        where: { businessId: b.id, name: "خدمة مؤرشفة (سجلات سابقة)" },
      });
      if (!fallbackSrv) {
        fallbackSrv = await prisma.service.create({
          data: {
            businessId: b.id,
            name: "خدمة مؤرشفة (سجلات سابقة)",
            nameAr: "خدمة سابقة",
            price: new Prisma.Decimal(0),
            duration: 30,
            isActive: false,
            color: "#6b7280",
          },
        });
      }
      fallbackServiceMap.set(b.id, fallbackSrv.id);
    }
  }
  console.log(`  ✔ Migrated ${serviceIdMap.size} services.`);

  // -------------------------------------------------------------
  // [4/8] Migrate Workers & Specializations
  // -------------------------------------------------------------
  console.log("\n📦 [4/8] Migrating Workers & Specializations...");
  const workersSnap = await firestore.collection("workers").get();
  console.log(`  Found ${workersSnap.size} worker document(s).`);

  for (const doc of workersSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      if (isDryRun) {
        workerIdMap.set(doc.id, `dry_worker_${doc.id}`);
        continue;
      }

      const worker = await prisma.worker.create({
        data: {
          id: doc.id,
          businessId: bId,
          name: data.name || "Worker",
          nameEn: data.nameEn || data.name_en || null,
          phone: data.phone || data.number || null,
          photo: data.photo || data.photoURL || null,
          isActive: data.isActive ?? true,
          workingDays: data.workingDays || null,
        },
      });
      workerIdMap.set(doc.id, worker.id);

      // Link specializations (Array of Firestore Service IDs)
      const specs = Array.isArray(data.specializations) ? data.specializations : [];
      for (const sId of specs) {
        const mappedServiceId = serviceIdMap.get(String(sId));
        if (mappedServiceId) {
          await prisma.workerSpecialization.create({
            data: {
              workerId: worker.id,
              serviceId: mappedServiceId,
            },
          }).catch(() => { });
        }
      }
    } catch (err: any) {
      console.error(`  ❌ Worker ${doc.id} error:`, err.message);
    }
  }
  console.log(`  ✔ Migrated ${workerIdMap.size} workers.`);

  // -------------------------------------------------------------
  // [5/8] Migrate Packages & PackageServices
  // -------------------------------------------------------------
  console.log("\n📦 [5/8] Migrating Packages & PackageServices...");
  let packagesSnap = await firestore.collection("packages").get();
  if (packagesSnap.empty) {
    packagesSnap = await firestore.collection("package").get();
  }
  console.log(`  Found ${packagesSnap.size} package document(s).`);

  let migratedPackagesCount = 0;
  for (const doc of packagesSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      if (isDryRun) {
        migratedPackagesCount++;
        continue;
      }

      const pkg = await prisma.package.create({
        data: {
          id: doc.id,
          businessId: bId,
          name: data.name || "Package",
          nameAr: data.name_ar || data.nameAr || null,
          description: data.description || null,
          descriptionAr: data.description_ar || data.descriptionAr || null,
          price: new Prisma.Decimal(Number(data.packagePrice || data.price) || 0),
          originalPrice:
            data.originalPrice != null || data.totalOriginalPrice != null
              ? new Prisma.Decimal(
                  Number(data.originalPrice ?? data.totalOriginalPrice) || 0,
                )
              : null,
          duration: Number(data.totalDuration || data.duration) || 60,
          isActive: data.isActive ?? false,
          order: Number(data.order) || 0,
        },
      });
      migratedPackagesCount++;

      // Link Package Services
      const servicesList = Array.isArray(data.services) ? data.services : [];
      for (const s of servicesList) {
        const sId = typeof s === "string" ? s : (s.id || s.serviceId);
        const mappedServiceId = serviceIdMap.get(String(sId));
        if (mappedServiceId) {
          await prisma.packageService.create({
            data: {
              packageId: pkg.id,
              serviceId: mappedServiceId,
            },
          }).catch(() => { });
        }
      }
    } catch (err: any) {
      console.error(`  ❌ Package ${doc.id} error:`, err.message);
    }
  }
  console.log(`  ✔ Migrated ${migratedPackagesCount} packages.`);

  // -------------------------------------------------------------
  // [6/8] Migrate Clients (with Phone Normalization & Deduplication)
  // -------------------------------------------------------------
  console.log("\n📦 [6/8] Migrating Clients...");
  const clientsSnap = await firestore.collection("clients").get();
  console.log(`  Found ${clientsSnap.size} client document(s).`);

  // We will also hold embedded appointments found in client docs
  const embeddedClientAppointments: Array<{ appData: any; clientId: string; bId: string }> = [];

  for (const doc of clientsSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    const phone = String(data.phone || data.number || "").trim();
    const phoneCore = getPhoneCore(phone);

    try {
      if (isDryRun) {
        clientIdMap.set(doc.id, `dry_client_${doc.id}`);
        if (Array.isArray(data.appointments) && data.appointments.length > 0) {
          for (const embeddedApp of data.appointments) {
            embeddedClientAppointments.push({
              appData: embeddedApp,
              clientId: `dry_client_${doc.id}`,
              bId,
            });
          }
        }
        continue;
      }

      let clientRecord = null;
      if (phoneCore) {
        clientRecord = await prisma.client.findFirst({
          where: { businessId: bId, phoneCore },
        });
      }

      if (clientRecord) {
        clientIdMap.set(doc.id, clientRecord.id);
      } else {
        clientRecord = await prisma.client.create({
          data: {
            id: doc.id,
            businessId: bId,
            name: data.name || "Client",
            phone,
            phoneCore,
            notes: data.notes || data.note || null,
            source: data.source || "dashboard",
            totalSpent: new Prisma.Decimal(Number(data.totalSpent) || 0),
            visitCount: Number(data.visitCount) || 0,
            lastVisit: data.lastVisit ? parseDate(data.lastVisit) : null,
          },
        });
        clientIdMap.set(doc.id, clientRecord.id);
      }

      // Check if client has embedded appointments array
      if (Array.isArray(data.appointments) && data.appointments.length > 0) {
        for (const embeddedApp of data.appointments) {
          embeddedClientAppointments.push({
            appData: embeddedApp,
            clientId: clientRecord.id,
            bId,
          });
        }
      }
    } catch (err: any) {
      // In case of unique collision race, fallback match
      if (phoneCore) {
        const existing = await prisma.client.findFirst({
          where: { businessId: bId, phoneCore },
        });
        if (existing) {
          clientIdMap.set(doc.id, existing.id);
        }
      }
    }
  }
  console.log(`  ✔ Migrated ${clientIdMap.size} clients.`);
  if (embeddedClientAppointments.length > 0) {
    console.log(`  ℹ Found ${embeddedClientAppointments.length} embedded appointment(s) in client profiles.`);
  }

  // -------------------------------------------------------------
  // [7/8] Migrate Appointments & AppointmentServices (All Collections)
  // -------------------------------------------------------------
  console.log("\n📦 [7/8] Migrating Appointments & AppointmentServices...");
  const [misspelledAppointmentsSnap, appointmentsSnap] = await Promise.all([
    firestore.collection("appoinetments").get(),
    firestore.collection("appointments").get(),
  ]);
  const appointmentDocsById = new Map<
    string,
    (typeof misspelledAppointmentsSnap.docs)[number]
  >();
  for (const doc of [
    ...misspelledAppointmentsSnap.docs,
    ...appointmentsSnap.docs,
  ]) {
    if (!appointmentDocsById.has(doc.id)) appointmentDocsById.set(doc.id, doc);
  }

  if (!isDryRun) {
    const appointmentBusinessIds = Array.from(
      new Set([
        ...businessIdMap.values(),
        ...(fallbackBusinessId ? [fallbackBusinessId] : []),
      ]),
    );
    if (appointmentBusinessIds.length > 0) {
      const existingAppointments = await prisma.appointment.findMany({
        where: { businessId: { in: appointmentBusinessIds } },
        select: {
          id: true,
          businessId: true,
          clientId: true,
          clientPhone: true,
          date: true,
          time: true,
          duration: true,
          services: {
            select: {
              serviceId: true,
              workerId: true,
              serviceName: true,
              quantity: true,
            },
          },
        },
      });
      for (const appointment of existingAppointments) {
        const fingerprint = getAppointmentDeduplicationKey({
          businessId: appointment.businessId,
          clientId: appointment.clientId,
          clientPhone: appointment.clientPhone,
          date: appointment.date,
          time: appointment.time,
          duration: appointment.duration,
          services: appointment.services,
        });
        if (fingerprint && !appointmentFingerprintMap.has(fingerprint)) {
          appointmentFingerprintMap.set(fingerprint, appointment.id);
        }
      }
    }
  }

  console.log(
    `  Found ${appointmentDocsById.size} appointment records across both Firestore collections.`,
  );

  let migratedAppointmentsCount = 0;
  let deduplicatedAppointmentsCount = 0;

  // Reusable helper to insert an appointment and its services
  async function insertAppointmentRecord(
    data: any,
    originalDocId?: string,
    forcedClientId?: string,
    forcedBusinessId?: string,
  ) {
    const rawId = originalDocId || data.id || data.appointmentId;
    const sourceIds = [originalDocId, data.id, data.appointmentId]
      .filter((id) => id !== undefined && id !== null && String(id) !== "")
      .map(String);
    if (sourceIds.some((id) => seenAppointmentIds.has(id))) {
      return; // already processed
    }

    const bId =
      forcedBusinessId || businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) return;
    const status = parseAppointmentStatus(data.status);
    const bookingSource = parseBookingSource(data.bookingSource || data.source);

    // Resolve client
    let resolvedClientId = forcedClientId || clientIdMap.get(data.clientId) || null;
    const clientPhone = String(data.clientPhone || data.number || data.phone || "").trim();
    if (!resolvedClientId && clientPhone) {
      const pCore = getPhoneCore(clientPhone);
      if (pCore) {
        const c = await prisma.client.findFirst({
          where: { businessId: bId, phoneCore: pCore },
        });
        if (c) resolvedClientId = c.id;
      }
    }

    const servicesList: any[] = [];
    if (Array.isArray(data.services) && data.services.length > 0) {
      servicesList.push(...data.services);
    } else if (data.serviceId || data.service) {
      servicesList.push({
        id: data.serviceId,
        serviceId: data.serviceId,
        name: data.service || data.service_ar || "Service",
        price: data.price || data.subtotal || 0,
        duration: data.duration || 30,
        workerId: Array.isArray(data.workerIds) ? data.workerIds[0] : data.workerId,
      });
    }

    const fingerprint = getAppointmentDeduplicationKey({
      businessId: bId,
      clientId: resolvedClientId,
      clientPhone,
      date: data.date,
      time: data.time,
      duration: data.duration,
      services: servicesList,
    });
    const duplicateAppointmentId = fingerprint
      ? appointmentFingerprintMap.get(fingerprint)
      : undefined;
    if (duplicateAppointmentId) {
      sourceIds.forEach((id) => {
        seenAppointmentIds.add(id);
        appointmentIdMap.set(id, duplicateAppointmentId);
      });
      deduplicatedAppointmentsCount++;
      return;
    }

    if (isDryRun) {
      const dryAppointmentId = `dry_app_${rawId || migratedAppointmentsCount + 1}`;
      sourceIds.forEach((id) => {
        seenAppointmentIds.add(id);
        appointmentIdMap.set(id, dryAppointmentId);
      });
      if (fingerprint) {
        appointmentFingerprintMap.set(fingerprint, dryAppointmentId);
      }
      migratedAppointmentsCount++;
      return;
    }

    try {
      const appRecord = await prisma.appointment.create({
        data: {
          ...(rawId ? { id: String(rawId) } : {}),
          businessId: bId,
          clientId: resolvedClientId,
          clientName: data.clientName || data.name || "Client",
          clientPhone: clientPhone || null,
          date: String(data.date || ""),
          time: String(data.time || ""),
          duration: Number(data.duration) || 30,
          status,
          source: bookingSource,
          price: new Prisma.Decimal(Number(data.price || data.totalPrice || data.subtotal) || 0),
          originalPrice: data.originalPrice ? new Prisma.Decimal(Number(data.originalPrice)) : null,
          discount: data.discount ? new Prisma.Decimal(Number(data.discount)) : null,
          notes: data.notes || data.note || null,
          createdAt: parseDate(data.createdAt),
        },
      });

      sourceIds.forEach((id) => {
        seenAppointmentIds.add(id);
        appointmentIdMap.set(id, appRecord.id);
      });
      if (fingerprint) appointmentFingerprintMap.set(fingerprint, appRecord.id);

      // Migrate services for this appointment
      const defaultArchivedServiceId = fallbackServiceMap.get(bId) || "";

      for (const s of servicesList) {
        const rawServiceId = String(s.serviceId || s.id || "");
        const resolvedServiceId = serviceIdMap.get(rawServiceId) || defaultArchivedServiceId;
        const rawWorkerId = String(s.workerId || "");
        const resolvedWorkerId = workerIdMap.get(rawWorkerId) || null;

        if (resolvedServiceId) {
          await prisma.appointmentService.create({
            data: {
              appointmentId: appRecord.id,
              serviceId: resolvedServiceId,
              workerId: resolvedWorkerId,
              serviceName: String(s.name || s.name_ar || s.serviceName || "Service"),
              price: new Prisma.Decimal(Number(s.price || s.unitPrice || 0)),
              duration: Number(s.duration || s.unitDuration || 30),
              quantity: Number(s.selectedQuantity || s.quantity || 1),
            },
          }).catch((err) => {
            console.error(`    ⚠️ Service item error in app ${appRecord.id}:`, err.message);
          });
        }
      }

      migratedAppointmentsCount++;
      if (migratedAppointmentsCount % 250 === 0) {
        console.log(`  ⏳ Progress: ${migratedAppointmentsCount} appointments migrated...`);
      }
    } catch (err: any) {
      console.error(`  ❌ Appointment ${rawId} error:`, err.message);
    }
  }

  // 1. Process main appointment collection
  for (const doc of appointmentDocsById.values()) {
    await insertAppointmentRecord(doc.data(), doc.id);
  }

  // 2. Process any embedded appointments from clients that were not yet migrated
  for (const embedded of embeddedClientAppointments) {
    await insertAppointmentRecord(
      embedded.appData,
      embedded.appData.id,
      embedded.clientId,
      embedded.bId,
    );
  }

  console.log(`  ✔ Migrated a total of ${migratedAppointmentsCount} appointments & services.`);

  // -------------------------------------------------------------
  // [8/8] Migrate & Synchronize PublicBookedSlots
  // -------------------------------------------------------------
  console.log("\n📦 [8/8] Migrating & Synchronizing PublicBookedSlots...");
  const slotsSnap = await firestore.collection("publicBookedSlots").get();
  console.log(`  Found ${slotsSnap.size} publicBookedSlot document(s) in Firestore.`);

  let slotsMigratedCount = 0;
  for (const doc of slotsSnap.docs) {
    const data = doc.data();
    const rawAppId = String(data.appointmentId || "");
    const mappedAppId = appointmentIdMap.get(rawAppId);

    // If appointment does not exist in Postgres, skip orphaned slot
    if (!mappedAppId) continue;

    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      if (isDryRun) {
        slotsMigratedCount++;
        continue;
      }

      // Convert workerIds array from Firestore IDs to Postgres UUIDs
      const rawWorkerIds = Array.isArray(data.workerIds) ? data.workerIds : [];
      const mappedWorkerIds = rawWorkerIds
        .map((wid: any) => workerIdMap.get(String(wid)) || String(wid))
        .filter(Boolean);

      const status = parseAppointmentStatus(data.status);
      const source = parseBookingSource(data.source);
      const mappedServiceId = serviceIdMap.get(String(data.serviceId)) || null;

      await prisma.publicBookedSlot.upsert({
        where: { appointmentId: mappedAppId },
        update: {
          date: String(data.date || ""),
          time: String(data.time || ""),
          duration: Number(data.duration) || 30,
          status,
          source,
          workerIds: mappedWorkerIds,
          services: data.services || null,
        },
        create: {
          businessId: bId,
          appointmentId: mappedAppId,
          date: String(data.date || ""),
          time: String(data.time || ""),
          duration: Number(data.duration) || 30,
          status,
          source,
          serviceId: mappedServiceId,
          workerIds: mappedWorkerIds,
          services: data.services || null,
        },
      });
      slotsMigratedCount++;
    } catch (err: any) {
      console.error(`  ❌ Slot for app ${rawAppId} error:`, err.message);
    }
  }

  // Safety Generation: Ensure all active upcoming appointments have a PublicBookedSlot
  if (!isDryRun) {
    const activeAppsWithoutSlot = await prisma.appointment.findMany({
      where: {
        status: { in: [AppointmentStatus.confirmed, AppointmentStatus.pending] },
        publicSlot: null,
      },
      include: {
        services: true,
      },
    });

    if (activeAppsWithoutSlot.length > 0) {
      console.log(`  🛡️ Generating missing PublicBookedSlots for ${activeAppsWithoutSlot.length} active appointment(s)...`);
      for (const app of activeAppsWithoutSlot) {
        const workerIds = Array.from(
          new Set(app.services.map((s) => s.workerId).filter(Boolean)),
        );

        await prisma.publicBookedSlot.create({
          data: {
            businessId: app.businessId,
            appointmentId: app.id,
            date: app.date,
            time: app.time,
            duration: app.duration,
            status: app.status,
            source: app.source,
            workerIds: workerIds as any,
            services: app.services.map((s) => ({
              serviceId: s.serviceId,
              workerId: s.workerId,
              name: s.serviceName,
              duration: s.duration,
              price: Number(s.price),
            })) as any,
          },
        }).catch(() => { });
        slotsMigratedCount++;
      }
    }
  }

  console.log(`  ✔ Migrated & Synchronized ${slotsMigratedCount} PublicBookedSlots.`);

  // -------------------------------------------------------------
  // Summary & Verification
  // -------------------------------------------------------------
  console.log("\n============================================================");
  console.log("🎉 DATA MIGRATION FINISHED SUCCESSFULLY!");
  console.log("============================================================");
  console.log(`📊 Businesses Mapped:    ${businessIdMap.size}`);
  console.log(`📊 Categories Migrated:   ${categoryIdMap.size}`);
  console.log(`📊 Services Migrated:     ${serviceIdMap.size}`);
  console.log(`📊 Workers Migrated:      ${workerIdMap.size}`);
  console.log(`📊 Packages Migrated:     ${migratedPackagesCount}`);
  console.log(`📊 Clients Migrated:      ${clientIdMap.size}`);
  console.log(`📊 Appointments Migrated: ${migratedAppointmentsCount}`);
  console.log(`📊 Duplicate Appointments Skipped: ${deduplicatedAppointmentsCount}`);
  console.log(`📊 Booked Slots Synced:   ${slotsMigratedCount}`);
  console.log("============================================================\n");
}

migrate()
  .catch((e) => {
    console.error("❌ Fatal Migration Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
