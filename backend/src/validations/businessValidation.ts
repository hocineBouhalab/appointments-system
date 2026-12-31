import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const dayWorkingHoursSchema = z.object({
  isOpen: z.boolean(),
  start: z.string().regex(timeRegex, "Start time must be HH:mm"),
  end: z.string().regex(timeRegex, "End time must be HH:mm"),
  hasBreak: z.boolean().optional().default(false),
  breakStart: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
  breakEnd: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
});

export const updateBusinessProfileSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    address: z.string().trim().max(500).optional().nullable().or(z.literal("")).transform((v) => v || null),
    brandDescription: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    coverImageURL: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    logoURL: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    country: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    googleMapsUrl: z.union([
      z.string().url().refine((value) => /^https?:\/\//i.test(value)),
      z.literal(""),
    ]).nullable().optional().transform((value) => value || null),
  }),
});

export const updateBusinessSettingsSchema = z.object({
  body: z.object({
    slotInterval: z.number().int().min(5).max(240).optional(),
    useFixedInterval: z.boolean().optional(),
    use12HourFormat: z.boolean().optional(),
    useWorkerFilter: z.boolean().optional(),
    notificationsEnabled: z.boolean().optional(),
    promoCodeEnabled: z.boolean().optional(),
    country: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
  }),
});

export const updateWorkingHoursSchema = z.object({
  body: z.object({
    workingHours: z.record(z.string(), dayWorkingHoursSchema),
  }),
});

export const updateHolidaysSchema = z.object({
  body: z.object({
    holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date format must be YYYY-MM-DD")),
  }),
});

export const updateSocialMediaSchema = z.object({
  body: z.object({
    socialMedia: z.record(z.string(), z.any()),
  }),
});

export const updateWhatsappTemplatesSchema = z.object({
  body: z.object({
    whatsappTemplates: z.record(z.string(), z.any()),
  }),
});

export const updateAdvertisementSchema = z.object({
  body: z.object({
    isEnabled: z.boolean().optional(),
    text: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    backgroundColor: z.string().optional(),
    textColor: z.string().optional(),
    speed: z
      .enum(["very_slow", "slow", "medium", "fast", "very_fast"])
      .optional(),
    fontSize: z.number().int().min(10).max(60).optional(),
  }),
});

export const createStaffSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    displayName: z.string().min(1, "Display name is required"),
    phone: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
  }),
});

export const updateStaffSchema = z.object({
  body: z.object({
    displayName: z.string().optional(),
    phone: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    password: z.string().min(6).optional(),
    isActive: z.boolean().optional(),
  }),
});
