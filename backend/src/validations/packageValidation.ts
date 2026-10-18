import { z } from "zod";

export const createPackageSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Package name is required"),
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
          z.object({
            id: z.string(),
          }).passthrough(),
        ]),
      )
      .optional(),
  }),
});

export const updatePackageSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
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
          z.object({
            id: z.string(),
          }).passthrough(),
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
