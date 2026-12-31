import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([0-1]?\d|2[0-3]):([0-5]\d)$/;

export const serviceItemSchema = z
  .object({
    serviceId: z.string().optional(),
    id: z.string().optional(),
    workerId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    quantity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => Number(v) || 1),
    selectedQuantity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((v) => (v !== undefined ? Number(v) : undefined)),
  })
  .passthrough()
  .transform((val) => ({
    ...val,
    serviceId: val.serviceId || val.id,
    quantity: val.quantity || val.selectedQuantity || 1,
  }))
  .refine((val) => Boolean(val.serviceId && val.serviceId.trim()), {
    message: "Service ID is required",
    path: ["serviceId"],
  });

export const availableSlotsQuerySchema = z.object({
  query: z.object({
    date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
    serviceIds: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .transform((val) => {
        if (!val) return undefined;
        if (Array.isArray(val)) return val;
        return val.split(",").map((s) => s.trim()).filter(Boolean);
      }),
    packageId: z.string().optional().nullable().transform((v) => v || undefined),
  }),
});

export const availableWorkersQuerySchema = z.object({
  query: z.object({
    date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
    time: z.string().regex(timeRegex, "Time must be HH:mm"),
    serviceId: z.string().min(1, "serviceId is required"),
    duration: z.string().optional(),
  }),
});

export const createAppointmentSchema = z.object({
  body: z
    .object({
      date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
      time: z.string().regex(timeRegex, "Time must be HH:mm"),
      clientName: z.string().trim().min(1, "Client name is required"),
      name: z.string().trim().optional(),
      clientPhone: z.string().trim().min(9, "Client phone is required and must be at least 9 digits"),
      number: z.string().trim().optional().nullable(),
      clientId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      notes: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      source: z.enum(["dashboard", "public"]).optional().default("dashboard"),
      bookingType: z
        .enum(["normal", "package", "gift_card"])
        .optional()
        .default("normal"),

      // Mode 1: Normal booking
      serviceId: z.string().optional(),
      workerId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      services: z.array(serviceItemSchema).optional(),

      // Mode 2: Package booking
      packageId: z.string().optional().nullable().transform((v) => v || undefined),
      packageWorkers: z.record(z.string(), z.string().nullable().optional()).optional(),

      // Mode 3: Gift Card booking
      giftCardId: z.string().optional(),
      giftCardServiceIndexes: z
        .array(z.number().int().min(0))
        .max(100)
        .optional(),

      // Promo & Loyalty
      promoCode: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      applyKidsDiscount: z.boolean().optional().default(false),
    })
    .passthrough()
    .refine((data) => {
      const name = (data.clientName || data.name || "").trim();
      return name.length > 0;
    }, {
      message: "Client name is required",
      path: ["clientName"],
    })
    .refine((data) => {
      const phone = (data.clientPhone || data.number || "").trim();
      return phone.length >= 3;
    }, {
      message: "Client phone is required",
      path: ["clientPhone"],
    })
    .refine(
      (data) => {
        const hasServices = Array.isArray(data.services) && data.services.length > 0;
        const hasServiceId = Boolean(data.serviceId && data.serviceId.trim());
        const hasPackageId = Boolean(data.packageId && data.packageId.trim());
        const hasGiftCardId = Boolean(data.giftCardId && data.giftCardId.trim());
        return hasServices || hasServiceId || hasPackageId || hasGiftCardId;
      },
      {
        message: "Must specify at least one service, package, or gift card to book",
        path: ["services"],
      },
    )
    .transform((data) => ({
      ...data,
      clientName: (data.clientName || data.name || "").trim(),
      clientPhone: (data.clientPhone || data.number || "").trim(),
    })),
});

export const updateAppointmentStatusSchema = z.object({
  body: z.object({
    status: z.enum([
      "pending",
      "confirmed",
      "cancelled",
      "completed",
      "no_show",
    ]),
  }),
});

export const updateAppointmentSchema = z.object({
  body: z
    .object({
      date: z.string().regex(dateRegex).optional(),
      time: z.string().regex(timeRegex).optional(),
      clientName: z.string().trim().min(1).optional(),
      name: z.string().trim().min(1).optional(),
      clientPhone: z.string().trim().min(3).optional(),
      number: z.string().trim().min(3).optional(),
      clientId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      notes: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      status: z
        .enum(["pending", "confirmed", "cancelled", "completed", "no_show"])
        .optional(),
      serviceId: z.string().optional(),
      workerId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      services: z.array(serviceItemSchema).optional(),
      promoCode: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
      applyKidsDiscount: z.boolean().optional(),
    })
    .passthrough()
    .transform((data) => ({
      ...data,
      ...(data.clientName || data.name ? { clientName: (data.clientName || data.name)?.trim() } : {}),
      ...(data.clientPhone || data.number ? { clientPhone: (data.clientPhone || data.number)?.trim() } : {}),
    })),
});

export const pricePreviewSchema = z.object({
  body: z
    .object({
      date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD").optional(),
      services: z.array(serviceItemSchema).optional(),
      serviceId: z.string().optional(),
      packageId: z.string().optional().nullable().transform((v) => v || undefined),
      giftCardId: z.string().optional(),
      promoCode: z.string().optional().nullable(),
      applyKidsDiscount: z.boolean().optional(),
      clientPhone: z.string().optional().nullable(),
      number: z.string().optional().nullable(),
    })
    .passthrough(),
});

export const createReviewSchema = z.object({
  body: z.object({
    appointmentId: z.string().trim().min(1, "Appointment ID is required"),
    phone: z.string().trim().min(8, "Valid phone number is required"),
    rating: z
      .union([z.number(), z.string()])
      .transform((value) => Number(value))
      .refine((value) => Number.isInteger(value) && value >= 1 && value <= 5, {
        message: "Rating must be between 1 and 5",
      }),
    comment: z.string().trim().max(1000).optional().nullable(),
    workerId: z.string().trim().optional().nullable(),
  }),
});
