import { z } from "zod";

export const loyaltyTierSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1, "Tier name is required"),
  requiredBookings: z.number().int().min(1, "Required bookings must be >= 1"),
  discountPercentage: z
    .number()
    .min(0.1, "Discount percentage must be > 0")
    .max(100, "Discount percentage cannot exceed 100%"),
  includedServiceIds: z.array(z.string()).optional().default([]),
});

export const kidsDiscountSchema = z.object({
  enabled: z.boolean().default(false),
  percentage: z.number().min(0).max(100).default(0),
  label: z.string().optional().default(""),
});

export const updateLoyaltyConfigSchema = z.object({
  body: z.object({
    enabled: z.boolean(),
    tiers: z.array(loyaltyTierSchema).optional().default([]),
    kidsDiscount: kidsDiscountSchema.optional(),
    discountApplyMode: z
      .enum(["all_after_threshold", "only_at_threshold"])
      .optional()
      .default("all_after_threshold"),
  }),
});

export const addTierSchema = z.object({
  body: loyaltyTierSchema,
});

export const updateTierSchema = z.object({
  body: loyaltyTierSchema.partial(),
});

export const updateKidsDiscountSchema = z.object({
  body: kidsDiscountSchema,
});

export const updateDiscountApplyModeSchema = z.object({
  body: z.object({
    discountApplyMode: z.enum(["all_after_threshold", "only_at_threshold"]),
  }),
});

export const toggleLoyaltySchema = z.object({
  body: z.object({
    enabled: z.boolean(),
  }),
});

export const checkLoyaltyStatusSchema = z.object({
  query: z
    .object({
      phone: z.string().optional(),
      clientId: z.string().optional(),
    })
    .refine((data) => Boolean(data.phone || data.clientId), {
      message: "Either phone or clientId must be provided",
    }),
});
