import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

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
  body: z.object({
    date: z.string().regex(dateRegex, "Date must be YYYY-MM-DD"),
    time: z.string().regex(timeRegex, "Time must be HH:mm"),
    clientName: z.string().min(1, "Client name is required"),
    clientPhone: z.string().min(1, "Client phone is required"),
    notes: z.string().optional().nullable(),
    source: z.enum(["dashboard", "public"]).optional().default("dashboard"),
    bookingType: z
      .enum(["normal", "package", "gift_card"])
      .optional()
      .default("normal"),

    // Mode 1: Normal booking
    serviceId: z.string().optional(),
    workerId: z.string().optional().nullable(),
    services: z
      .array(
        z.object({
          serviceId: z.string().min(1),
          workerId: z.string().optional().nullable(),
          quantity: z.number().int().positive().optional().default(1),
        }),
      )
      .optional(),

    // Mode 2: Package booking
    packageId: z.string().optional(),
    packageWorkers: z.record(z.string(), z.string()).optional(),

    // Mode 3: Gift Card booking
    giftCardId: z.string().optional(),

    // Promo & Loyalty
    promoCode: z.string().optional().nullable(),
    applyKidsDiscount: z.boolean().optional().default(false),
  }),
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
  body: z.object({
    date: z.string().regex(dateRegex).optional(),
    time: z.string().regex(timeRegex).optional(),
    clientName: z.string().optional(),
    clientPhone: z.string().optional(),
    notes: z.string().optional().nullable(),
    status: z
      .enum(["pending", "confirmed", "cancelled", "completed", "no_show"])
      .optional(),
  }),
});
