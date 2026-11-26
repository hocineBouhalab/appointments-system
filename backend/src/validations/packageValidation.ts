import { z } from "zod";

const optionalNum = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? undefined : Number(val)),
  z.number().optional(),
);

const optionalStr = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? null : String(val).trim()),
  z.string().nullable().optional(),
);

export const createPackageSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Package name is required"),
      name_ar: optionalStr,
      nameAr: optionalStr,
      description: optionalStr,
      description_ar: optionalStr,
      descriptionAr: optionalStr,
      packagePrice: optionalNum,
      price: optionalNum,
      totalOriginalPrice: optionalNum,
      originalPrice: optionalNum,
      totalDuration: optionalNum,
      duration: optionalNum,
      isActive: z.boolean().optional().default(true),
      order: z.preprocess((val) => Number(val) || 0, z.number().optional()),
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
        const p = data.price ?? data.packagePrice;
        return p !== undefined && p > 0;
      },
      {
        message: "Package price is required and must be greater than 0",
        path: ["price"],
      },
    )
    .refine(
      (data) => {
        const d = data.duration ?? data.totalDuration;
        return d !== undefined && d > 0;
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
    name_ar: optionalStr,
    nameAr: optionalStr,
    description: optionalStr,
    description_ar: optionalStr,
    descriptionAr: optionalStr,
    packagePrice: optionalNum,
    price: optionalNum,
    totalOriginalPrice: optionalNum,
    originalPrice: optionalNum,
    totalDuration: optionalNum,
    duration: optionalNum,
    isActive: z.boolean().optional(),
    order: z.preprocess((val) => (val !== undefined ? Number(val) : undefined), z.number().optional()),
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
    isActive: z.boolean(),
  }),
});

export const reorderPackagesSchema = z.object({
  body: z.object({
    orders: z.array(
      z.object({
        id: z.string(),
        order: z.number(),
      }),
    ),
  }),
});
