import { z } from "zod";

export const createPackageSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Package name is required"),
      name_ar: z.string().optional().nullable(),
      nameAr: z.string().optional().nullable(),
      description: z.string().optional().nullable(),
      description_ar: z.string().optional().nullable(),
      descriptionAr: z.string().optional().nullable(),
      packagePrice: z.number().positive().optional(),
      price: z.number().positive().optional(),
      totalOriginalPrice: z.number().nonnegative().optional(),
      originalPrice: z.number().nonnegative().optional(),
      totalDuration: z.number().int().positive().optional(),
      duration: z.number().int().positive().optional(),
      isActive: z.boolean().optional().default(true),
      order: z.number().int().optional().default(0),
      serviceIds: z.array(z.string()).optional(),
      services: z
        .array(
          z.union([
            z.string(),
            z
              .object({
                id: z.string(),
              })
              .passthrough(),
          ]),
        )
        .optional(),
    })
    .refine(
      (data) => {
        const hasPrice = (data.price !== undefined && data.price > 0) || (data.packagePrice !== undefined && data.packagePrice > 0);
        return hasPrice;
      },
      {
        message: "Package price is required and must be greater than 0",
        path: ["price"],
      },
    )
    .refine(
      (data) => {
        const hasDuration = (data.duration !== undefined && data.duration > 0) || (data.totalDuration !== undefined && data.totalDuration > 0);
        return hasDuration;
      },
      {
        message: "Package duration is required and must be greater than 0 minutes",
        path: ["duration"],
      },
    )
    .refine(
      (data) => {
        const hasServiceIds = Array.isArray(data.serviceIds) && data.serviceIds.length > 0;
        const hasServices = Array.isArray(data.services) && data.services.length > 0;
        return hasServiceIds || hasServices;
      },
      {
        message: "Package must include at least one service",
        path: ["services"],
      },
    ),
});

export const updatePackageSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    name_ar: z.string().optional().nullable(),
    nameAr: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    description_ar: z.string().optional().nullable(),
    descriptionAr: z.string().optional().nullable(),
    packagePrice: z.number().positive().optional(),
    price: z.number().positive().optional(),
    totalOriginalPrice: z.number().nonnegative().optional(),
    originalPrice: z.number().nonnegative().optional(),
    totalDuration: z.number().int().positive().optional(),
    duration: z.number().int().positive().optional(),
    isActive: z.boolean().optional(),
    order: z.number().int().optional(),
    serviceIds: z.array(z.string()).optional(),
    services: z
      .array(
        z.union([
          z.string(),
          z
            .object({
              id: z.string(),
            })
            .passthrough(),
        ]),
      )
      .optional(),
  }),
});

export const togglePackageSchema = z.object({
  body: z.object({
    isActive: z.boolean().optional(),
  }),
});

export const reorderPackagesSchema = z.object({
  body: z.object({
    orderedPackages: z.array(
      z.object({
        id: z.string(),
        order: z.number().int(),
      }),
    ),
  }),
});
