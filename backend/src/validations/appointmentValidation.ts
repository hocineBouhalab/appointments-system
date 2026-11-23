import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([0-1]?\d|2[0-3]):([0-5]\d)$/;

export const serviceItemSchema = z
  .object({
    serviceId: z.string().optional(),
    id: z.string().optional(),
    workerId: z.string().optional().nullable(),
    quantity: z.number().optional().default(1),
    selectedQuantity: z.number().optional(),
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
    packageId: z.string().optional(),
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
      clientPhone: z.string().trim().min(3, "Client phone is required"),
      notes: z.string().optional().nullable(),
      source: z.enum(["dashboard", "public"]).optional().default("dashboard"),
      bookingType: z
        .enum(["normal", "package", "gift_card"])
        .optional()
        .default("normal"),

      // Mode 1: Normal booking
      serviceId: z.string().optional(),
      workerId: z.string().optional().nullable(),
      services: z.array(serviceItemSchema).optional(),

      // Mode 2: Package booking
      packageId: z.string().optional(),
      packageWorkers: z.record(z.string(), z.string().nullable().optional()).optional(),

      // Mode 3: Gift Card booking
      giftCardId: z.string().optional(),

      // Promo & Loyalty
      promoCode: z.string().optional().nullable(),
      applyKidsDiscount: z.boolean().optional().default(false),
    })
    .passthrough()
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
    ),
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
      clientPhone: z.string().trim().min(3).optional(),
      notes: z.string().optional().nullable(),
      status: z
        .enum(["pending", "confirmed", "cancelled", "completed", "no_show"])
        .optional(),
      serviceId: z.string().optional(),
      workerId: z.string().optional().nullable(),
      services: z.array(serviceItemSchema).optional(),
      promoCode: z.string().optional().nullable(),
      applyKidsDiscount: z.boolean().optional(),
    })
    .passthrough(),
});

export const pricePreviewSchema = z.object({
  body: z
    .object({
      date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD").optional(),
      serviceId: z.string().optional(),
      packageId: z.string().optional(),
      services: z.array(serviceItemSchema).optional(),
      clientPhone: z.string().optional().nullable(),
      clientId: z.string().optional().nullable(),
      promoCode: z.string().optional().nullable(),
      applyKidsDiscount: z.boolean().optional().default(false),
    })
    .passthrough(),
});
