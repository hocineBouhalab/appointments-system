/**
 * @file validation.test.ts
 * @description Tests for Zod validation schemas — ensures malformed requests
 * are rejected before reaching controllers.
 */
import { describe, it, expect } from "vitest";
import { createAppointmentSchema } from "../validations/appointmentValidation";
import { createPackageSchema } from "../validations/packageValidation";
import { createGiftCardSchema } from "../validations/giftCardValidation";
import { createServiceSchema } from "../validations/serviceValidation";
import { createClientSchema } from "../validations/clientValidation";
import { createWorkerSchema } from "../validations/workerValidation";
import { registerSchema } from "../validations/authValidation";
import {
  updateAdvertisementSchema,
  updateBusinessSettingsSchema,
} from "../validations/businessValidation";

// ─── Appointment Validation ───────────────────────────────────────────────────

describe("createAppointmentSchema", () => {
  const validBase = {
    body: {
      date: "2025-06-15",
      time: "10:00",
      clientName: "Sara Test",
      clientPhone: "0612345678",
      services: [{ serviceId: "service-uuid-123" }],
    },
  };

  it("passes with valid body including services array", async () => {
    const result = await createAppointmentSchema.safeParseAsync(validBase);
    expect(result.success).toBe(true);
  });

  it("passes with services array using 'id' instead of 'serviceId' (public booking compatibility)", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: {
        ...validBase.body,
        services: [{ id: "service-uuid-456", name: "Haircut", selectedQuantity: 1 }],
      },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.body.services?.[0].serviceId).toBe("service-uuid-456");
    }
  });

  it("passes with single-digit hour time like '9:30'", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: { ...validBase.body, time: "9:30" },
    });
    expect(result.success).toBe(true);
  });

  it("passes with valid body using serviceId (single)", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: { ...validBase.body, services: undefined, serviceId: "service-uuid-abc" },
    });
    expect(result.success).toBe(true);
  });

  it("passes with packageId null for a normal service booking", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: {
        ...validBase.body,
        packageId: null,
        bookingType: "normal",
      },
    });
    expect(result.success).toBe(true);
  });

  it("passes with valid body using packageId", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: { ...validBase.body, services: undefined, packageId: "pkg-uuid-abc", bookingType: "package" },
    });
    expect(result.success).toBe(true);
  });

  it("passes with valid body using giftCardId", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: {
        ...validBase.body,
        services: undefined,
        giftCardId: "gc-uuid-abc",
        bookingType: "gift_card",
      },
    });
    expect(result.success).toBe(true);
  });

  it("REJECTS body with no service / package / giftCard (P1 fix)", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: {
        date: "2025-06-15",
        time: "10:00",
        clientName: "Sara Test",
        clientPhone: "0612345678",
        // Missing services, serviceId, packageId, giftCardId
      },
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const hasServiceError = result.error.issues.some(
        (i) => i.message.includes("service") || i.message.includes("package") || i.message.includes("gift"),
      );
      expect(hasServiceError).toBe(true);
    }
  });

  it("REJECTS body with empty clientName", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: { ...validBase.body, clientName: "   " },
    });
    expect(result.success).toBe(false);
  });

  it("REJECTS body with invalid date format", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: { ...validBase.body, date: "15-06-2025" },
    });
    expect(result.success).toBe(false);
  });

  it("REJECTS body with invalid time format", async () => {
    const result = await createAppointmentSchema.safeParseAsync({
      body: { ...validBase.body, time: "25:00" },
    });
    expect(result.success).toBe(false);
  });
});

// ─── Package Validation ───────────────────────────────────────────────────────

describe("createPackageSchema", () => {
  const validPackage = {
    body: {
      name: "Luxury Package",
      price: 150,
      duration: 90,
      serviceIds: ["service-uuid-1", "service-uuid-2"],
    },
  };

  it("passes with valid package", async () => {
    const result = await createPackageSchema.safeParseAsync(validPackage);
    expect(result.success).toBe(true);
  });

  it("REJECTS package with price = 0", async () => {
    const result = await createPackageSchema.safeParseAsync({
      body: { ...validPackage.body, price: 0 },
    });
    expect(result.success).toBe(false);
  });

  it("REJECTS package with negative price", async () => {
    const result = await createPackageSchema.safeParseAsync({
      body: { ...validPackage.body, price: -10 },
    });
    expect(result.success).toBe(false);
  });

  it("REJECTS package with duration = 0", async () => {
    const result = await createPackageSchema.safeParseAsync({
      body: { ...validPackage.body, duration: 0 },
    });
    expect(result.success).toBe(false);
  });

  it("REJECTS package with empty serviceIds", async () => {
    const result = await createPackageSchema.safeParseAsync({
      body: { ...validPackage.body, serviceIds: [] },
    });
    expect(result.success).toBe(false);
  });
});

// ─── Gift Card Validation ─────────────────────────────────────────────────────

describe("createGiftCardSchema", () => {
  const validGiftCard = {
    senderName: "Karim",
    recipientName: "Ahmed",
    recipientPhone: "0661234567",
    amount: 100,
    services: [{ id: "service-1" }],
  };

  it("passes with valid gift card", async () => {
    const result = await createGiftCardSchema.safeParseAsync({
      body: validGiftCard,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a gift card without selected services or a package", async () => {
    const result = await createGiftCardSchema.safeParseAsync({
      body: { ...validGiftCard, services: [] },
    });
    expect(result.success).toBe(false);
  });

  it("passes with a selected package", async () => {
    const result = await createGiftCardSchema.safeParseAsync({
      body: {
        ...validGiftCard,
        services: [],
        isPackage: true,
        packageId: "package-1",
      },
    });
    expect(result.success).toBe(true);
  });

  it("REJECTS gift card with missing senderName", async () => {
    const result = await createGiftCardSchema.safeParseAsync({
      body: { recipientName: "Ahmed", recipientPhone: "0661234567", amount: 100 },
    });
    expect(result.success).toBe(false);
  });
});

// ─── Service Validation ───────────────────────────────────────────────────────

describe("createServiceSchema", () => {
  const validService = {
    body: {
      name: "Haircut",
      price: 30,
      duration: 30,
      categoryId: "cat-uuid-123",
    },
  };

  it("passes with valid service", async () => {
    const result = await createServiceSchema.safeParseAsync(validService);
    expect(result.success).toBe(true);
  });

  it("REJECTS service with duration < 5 minutes", async () => {
    const result = await createServiceSchema.safeParseAsync({
      body: { ...validService.body, duration: 4 },
    });
    expect(result.success).toBe(false);
  });

  it("REJECTS service with empty name", async () => {
    const result = await createServiceSchema.safeParseAsync({
      body: { ...validService.body, name: "   " },
    });
    expect(result.success).toBe(false);
  });

  it("passes with service even without categoryId (allows uncategorized)", async () => {
    const result = await createServiceSchema.safeParseAsync({
      body: { ...validService.body, categoryId: undefined },
    });
    expect(result.success).toBe(true);
  });
});

// ─── Client Validation (Strict) ───────────────────────────────────────────────

describe("createClientSchema", () => {
  it("passes with valid name and phone", async () => {
    const result = await createClientSchema.safeParseAsync({
      body: { name: "Fatima", phone: "0661122334" },
    });
    expect(result.success).toBe(true);
  });

  it("passes with valid name and 'number' instead of 'phone'", async () => {
    const result = await createClientSchema.safeParseAsync({
      body: { name: "Fatima", number: "0661122334" },
    });
    expect(result.success).toBe(true);
  });

  it("REJECTS client with missing phone number", async () => {
    const result = await createClientSchema.safeParseAsync({
      body: { name: "Fatima" },
    });
    expect(result.success).toBe(false);
  });
});

// ─── Worker Validation (Strict) ───────────────────────────────────────────────

describe("createWorkerSchema", () => {
  it("passes with valid worker", async () => {
    const result = await createWorkerSchema.safeParseAsync({
      body: { name: "Amina", phone: "0551234567" },
    });
    expect(result.success).toBe(true);
  });

  it("passes with worker having empty phone string (optional phone)", async () => {
    const result = await createWorkerSchema.safeParseAsync({
      body: { name: "Amina", phone: "" },
    });
    expect(result.success).toBe(true);
  });

  it("passes with worker without phone field", async () => {
    const result = await createWorkerSchema.safeParseAsync({
      body: { name: "Amina" },
    });
    expect(result.success).toBe(true);
  });

  it("REJECTS worker with empty name", async () => {
    const result = await createWorkerSchema.safeParseAsync({
      body: { name: "   " },
    });
    expect(result.success).toBe(false);
  });
});

// ─── Auth Registration Validation (Strict) ───────────────────────────────────

describe("registerSchema", () => {
  const validRegister = {
    email: "owner@salon.com",
    password: "Password123!",
    displayName: "Salima",
    businessName: "Elegance Spa",
  };

  it("passes with complete registration data", async () => {
    const result = await registerSchema.safeParseAsync({
      body: validRegister,
    });
    expect(result.success).toBe(true);
  });

  it("passes registration even with missing businessName (frontend defaults to displayName)", async () => {
    const result = await registerSchema.safeParseAsync({
      body: { ...validRegister, businessName: undefined },
    });
    expect(result.success).toBe(true);
  });

  it("REJECTS registration with missing displayName", async () => {
    const result = await registerSchema.safeParseAsync({
      body: { ...validRegister, displayName: undefined },
    });
    expect(result.success).toBe(false);
  });
});

// ─── Business Settings Validation ─────────────────────────────────────────────

describe("updateAdvertisementSchema", () => {
  it("accepts every speed offered in advertisement settings", async () => {
    for (const speed of [
      "very_slow",
      "slow",
      "medium",
      "fast",
      "very_fast",
    ]) {
      const result = await updateAdvertisementSchema.safeParseAsync({
        body: { speed },
      });
      expect(result.success).toBe(true);
    }
  });
});

describe("updateBusinessSettingsSchema", () => {
  it("passes when toggling promoCodeEnabled boolean", async () => {
    const result = await updateBusinessSettingsSchema.safeParseAsync({
      body: { promoCodeEnabled: false },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.body.promoCodeEnabled).toBe(false);
    }
  });

  it("REJECTS non-boolean promoCodeEnabled", async () => {
    const result = await updateBusinessSettingsSchema.safeParseAsync({
      body: { promoCodeEnabled: "false" },
    });
    expect(result.success).toBe(false);
  });
});
