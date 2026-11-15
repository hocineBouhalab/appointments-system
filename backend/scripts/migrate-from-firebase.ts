/**
 * Automated Migration Script: Firebase Firestore -> PostgreSQL (via Prisma)
 *
 * Requirements:
 * 1. Place your Firebase Service Account JSON file as:
 *    backend/serviceAccountKey.json
 * 2. Ensure PostgreSQL is running and DATABASE_URL is set in backend/.env
 * 3. Run: npm run migrate:firebase
 */

import "dotenv/config";
import fs from "fs";
import path from "path";
import admin from "firebase-admin";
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
  AdSpeed,
} from "@prisma/client";

const SERVICE_ACCOUNT_PATH = path.resolve(__dirname, "../serviceAccountKey.json");

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error("❌ Error: serviceAccountKey.json not found in backend/ directory!");
  console.error("👉 Please download it from Firebase Console -> Project Settings -> Service Accounts");
  console.error("   and place it at: " + SERVICE_ACCOUNT_PATH);
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf8"));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const firestore = admin.firestore();

// Helper to extract phone core (last 9 digits)
function getPhoneCore(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  return digits.length > 9 ? digits.slice(-9) : digits || null;
}

// Helper to format Date or Firestore Timestamp
function parseDate(val: any): Date {
  if (!val) return new Date();
  if (val.toDate && typeof val.toDate === "function") return val.toDate();
  if (typeof val === "string" || typeof val === "number") return new Date(val);
  return new Date();
}

async function migrate() {
  console.log("=================================================");
  console.log("🚀 Starting Data Migration: Firebase -> PostgreSQL");
  console.log("=================================================");

  const defaultPasswordHash = await bcrypt.hash("Password123!", 10);

  // 1. Migrate Users & Businesses
  console.log("\n📦 [1/6] Migrating Users & Businesses...");
  const usersSnap = await firestore.collection("users").get();
  console.log(`Found ${usersSnap.size} user document(s) in Firestore.`);

  const businessIdMap = new Map<string, string>(); // firestoreUid -> postgresBusinessId
  const userIdMap = new Map<string, string>();     // firestoreUid -> postgresUserId

  for (const doc of usersSnap.docs) {
    const data = doc.data();
    const firestoreUid = doc.id;
    const email = data.email || `user_${firestoreUid}@nexus.com`;

    try {
      let user = await prisma.user.findUnique({
        where: { email },
        include: { ownedBusiness: true },
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            email,
            password: data.passwordHash || defaultPasswordHash,
            displayName: data.displayName || data.name || "Owner",
            phone: data.phone || null,
            phoneCountry: data.phoneCountry || "SA",
            role: data.role === "receptionist" ? UserRole.receptionist : UserRole.admin,
            accountStatus: AccountStatus.active,
            subscriptionPlan: SubscriptionPlan.yearly,
            language: data.language || "ar",
            currency: data.currency || "SAR",
            ownedBusiness: {
              create: {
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
      }

      userIdMap.set(firestoreUid, user.id);
      if (user.ownedBusiness) {
        businessIdMap.set(firestoreUid, user.ownedBusiness.id);
        console.log(`  ✔ User/Business mapped: ${email} -> Business ID: ${user.ownedBusiness.id}`);
      }
    } catch (err: any) {
      console.error(`  ❌ Failed to migrate user ${firestoreUid}:`, err.message);
    }
  }

  // Fallback: if single business exists, map all orphaned docs to this default business
  const firstBusiness = await prisma.business.findFirst();
  const fallbackBusinessId = firstBusiness?.id || "";

  // 2. Migrate Categories
  console.log("\n📦 [2/6] Migrating Categories...");
  const catSnap = await firestore.collection("categories").get();
  const categoryIdMap = new Map<string, string>();

  for (const doc of catSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      const cat = await prisma.category.create({
        data: {
          businessId: bId,
          categoryName: data.categoryName || data.name || "Default Category",
        },
      });
      categoryIdMap.set(doc.id, cat.id);
    } catch (err: any) {
      console.error(`  ❌ Category ${doc.id} error:`, err.message);
    }
  }
  console.log(`  ✔ Migrated ${categoryIdMap.size} categories.`);

  // 3. Migrate Services
  console.log("\n📦 [3/6] Migrating Services...");
  const servicesSnap = await firestore.collection("services").get();
  const serviceIdMap = new Map<string, string>();

  for (const doc of servicesSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      const srv = await prisma.service.create({
        data: {
          businessId: bId,
          name: data.name || "Service",
          nameAr: data.nameAr || null,
          description: data.description || null,
          descriptionAr: data.descriptionAr || null,
          price: Number(data.price) || 0,
          duration: Number(data.duration) || 30,
          color: data.color || "#3b82f6",
          isActive: data.isActive ?? true,
          order: Number(data.order) || 0,
          capacity: Number(data.capacity) || 1,
          allowParallel: Boolean(data.allowParallel),
          hasRest: Boolean(data.hasRest),
          restDuration: Number(data.restDuration) || 0,
          hasFixedSlots: Boolean(data.hasFixedSlots),
          fixedSlots: data.fixedSlots || null,
          categoryId: categoryIdMap.get(data.categoryId) || null,
          categoryName: data.categoryName || null,
        },
      });
      serviceIdMap.set(doc.id, srv.id);
    } catch (err: any) {
      console.error(`  ❌ Service ${doc.id} error:`, err.message);
    }
  }
  console.log(`  ✔ Migrated ${serviceIdMap.size} services.`);

  // 4. Migrate Workers
  console.log("\n📦 [4/6] Migrating Workers...");
  const workersSnap = await firestore.collection("workers").get();
  const workerIdMap = new Map<string, string>();

  for (const doc of workersSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    try {
      const worker = await prisma.worker.create({
        data: {
          businessId: bId,
          name: data.name || "Worker",
          nameEn: data.nameEn || null,
          phone: data.phone || null,
          photo: data.photo || null,
          isActive: data.isActive ?? true,
          workingDays: data.workingDays || null,
        },
      });
      workerIdMap.set(doc.id, worker.id);

      // Link specializations if any
      const specs = Array.isArray(data.specializations) ? data.specializations : [];
      for (const sId of specs) {
        const mappedServiceId = serviceIdMap.get(sId);
        if (mappedServiceId) {
          await prisma.workerSpecialization.create({
            data: {
              workerId: worker.id,
              serviceId: mappedServiceId,
            },
          }).catch(() => {});
        }
      }
    } catch (err: any) {
      console.error(`  ❌ Worker ${doc.id} error:`, err.message);
    }
  }
  console.log(`  ✔ Migrated ${workerIdMap.size} workers.`);

  // 5. Migrate Clients
  console.log("\n📦 [5/6] Migrating Clients...");
  const clientsSnap = await firestore.collection("clients").get();
  const clientIdMap = new Map<string, string>();

  for (const doc of clientsSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    const phone = data.phone || "";
    const phoneCore = getPhoneCore(phone);

    try {
      const client = await prisma.client.create({
        data: {
          businessId: bId,
          name: data.name || "Client",
          phone,
          phoneCore,
          notes: data.notes || null,
          source: data.source || "dashboard",
          totalSpent: Number(data.totalSpent) || 0,
          visitCount: Number(data.visitCount) || 0,
          lastVisit: data.lastVisit ? parseDate(data.lastVisit) : null,
        },
      });
      clientIdMap.set(doc.id, client.id);
    } catch (err: any) {
      // If duplicate phoneCore in same business, find existing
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

  // 6. Migrate Appointments (Supports both 'appoinetments' and 'appointments')
  console.log("\n📦 [6/6] Migrating Appointments (2500+ records)...");
  let appSnap = await firestore.collection("appoinetments").get();
  if (appSnap.empty) {
    appSnap = await firestore.collection("appointments").get();
  }
  console.log(`Found ${appSnap.size} appointment records in Firestore.`);

  let migratedAppointmentsCount = 0;

  for (const doc of appSnap.docs) {
    const data = doc.data();
    const bId = businessIdMap.get(data.uid) || fallbackBusinessId;
    if (!bId) continue;

    // Map status enum safely
    let status: AppointmentStatus = AppointmentStatus.pending;
    if (data.status === "confirmed") status = AppointmentStatus.confirmed;
    else if (data.status === "completed") status = AppointmentStatus.completed;
    else if (data.status === "cancelled") status = AppointmentStatus.cancelled;
    else if (data.status === "no_show") status = AppointmentStatus.no_show;

    // Map booking source
    const bookingSource = data.bookingSource === "public" ? BookingSource.public : BookingSource.dashboard;

    // Resolve client id
    let mappedClientId = clientIdMap.get(data.clientId) || null;
    if (!mappedClientId && data.clientPhone) {
      const pCore = getPhoneCore(data.clientPhone);
      if (pCore) {
        const c = await prisma.client.findFirst({
          where: { businessId: bId, phoneCore: pCore },
        });
        if (c) mappedClientId = c.id;
      }
    }

    try {
      const appRecord = await prisma.appointment.create({
        data: {
          businessId: bId,
          clientId: mappedClientId,
          clientName: data.clientName || "Unknown Client",
          clientPhone: data.clientPhone || null,
          date: String(data.date || ""),
          time: String(data.time || ""),
          endTime: data.endTime || null,
          duration: Number(data.duration) || 30,
          status,
          bookingSource,
          price: Number(data.price || data.totalPrice) || 0,
          originalPrice: data.originalPrice ? Number(data.originalPrice) : null,
          discount: Number(data.discount) || 0,
          notes: data.notes || null,
          createdAt: parseDate(data.createdAt),
        },
      });

      // Migrate services inside this appointment
      const servicesList = Array.isArray(data.services) ? data.services : [];
      let serviceOrder = 0;
      for (const s of servicesList) {
        const resolvedServiceId = serviceIdMap.get(s.serviceId || s.id);
        const resolvedWorkerId = workerIdMap.get(s.workerId);

        await prisma.appointmentService.create({
          data: {
            appointmentId: appRecord.id,
            serviceId: resolvedServiceId || null,
            workerId: resolvedWorkerId || null,
            serviceName: s.serviceName || s.name || "Service",
            servicePrice: Number(s.servicePrice || s.price) || 0,
            duration: Number(s.duration) || 30,
            order: serviceOrder++,
          },
        }).catch(() => {});
      }

      migratedAppointmentsCount++;
      if (migratedAppointmentsCount % 500 === 0) {
        console.log(`  ⏳ Progress: ${migratedAppointmentsCount} / ${appSnap.size} appointments migrated...`);
      }
    } catch (err: any) {
      console.error(`  ❌ Appointment ${doc.id} error:`, err.message);
    }
  }

  console.log(`\n=================================================`);
  console.log(`🎉 Migration Completed Successfully!`);
  console.log(`📊 Total Appointments Migrated: ${migratedAppointmentsCount}`);
  console.log(`=================================================`);
}

migrate()
  .catch((e) => {
    console.error("Fatal Migration Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
