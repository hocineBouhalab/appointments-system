import { z } from "zod";

const businessId = z
  .string()
  .min(1, "Invalid business ID")
  .max(128, "Invalid business ID")
  .refine((value) => value.trim().length > 0, "Invalid business ID");

export const accountsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional(),
    pageSize: z.coerce.number().int().min(1).max(100).optional(),
    search: z.string().trim().max(100).optional(),
    status: z.enum(["active", "suspended", "disabled"]).optional(),
  }),
});

export const businessIdParamsSchema = z.object({
  params: z.object({ businessId }),
});

export const accountStatusSchema = z.object({
  params: z.object({ businessId }),
  body: z.object({
    action: z.enum(["suspend", "reactivate", "archive"]),
  }),
});

export const accountSubscriptionSchema = z.object({
  params: z.object({ businessId }),
  body: z.object({
    subscriptionPlan: z.enum(["trial", "monthly", "yearly"]),
    subscriptionExpiresAt: z
      .string()
      .datetime({ offset: true })
      .nullable()
      .optional(),
  }),
});

export const accountLandingSchema = z.object({
  params: z.object({ businessId }),
  body: z.object({
    showOnLanding: z.boolean(),
    landingOrder: z.number().int().min(0).max(10000),
  }),
});

export const auditQuerySchema = z.object({
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});
