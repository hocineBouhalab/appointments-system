import { z } from "zod";

export const createServiceSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Service name is required"),
    name_ar: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    nameAr: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    description: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    description_ar: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    descriptionAr: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    price: z
      .union([z.number(), z.string()])
      .transform((val) => Number(val) || 0)
      .refine((val) => val >= 0, "Price must be non-negative"),
    duration: z
      .union([z.number(), z.string()])
      .transform((val) => Number(val) || 30)
      .refine((val) => val >= 5, "Duration must be at least 5 minutes"),
    color: z.string().optional().default("#3b82f6"),
    isActive: z.boolean().optional().default(false),
    order: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => Number(val) || 0),
    note: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    categoryId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    category: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    capacity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : 1)),
    capacityByDay: z.any().optional().nullable(),
    allowParallel: z.boolean().optional().default(false),
    useQuantitySelector: z.boolean().optional().default(false),
    quantityLabel: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    quantityLabel_ar: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    quantityLabelAr: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    minQuantity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : 1)),
    maxQuantity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : 10)),
    hasRest: z.boolean().optional().default(false),
    restDuration: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => Number(val) || 0),
    hasFixedSlots: z.boolean().optional().default(false),
    fixedSlots: z.any().optional().nullable(),
    workerIds: z.array(z.string()).optional(),
  }),
});

export const updateServiceSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    name_ar: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    nameAr: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    description: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    description_ar: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    descriptionAr: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    price: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined))
      .refine((val) => val === undefined || val >= 0, "Price must be non-negative"),
    duration: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined))
      .refine((val) => val === undefined || val >= 5, "Duration must be at least 5 minutes"),
    color: z.string().optional(),
    isActive: z.boolean().optional(),
    order: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined)),
    note: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    categoryId: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    category: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    capacity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined)),
    capacityByDay: z.any().optional().nullable(),
    allowParallel: z.boolean().optional(),
    useQuantitySelector: z.boolean().optional(),
    quantityLabel: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    quantityLabel_ar: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    quantityLabelAr: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    minQuantity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined)),
    maxQuantity: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined)),
    hasRest: z.boolean().optional(),
    restDuration: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined && val !== "" ? Number(val) : undefined)),
    hasFixedSlots: z.boolean().optional(),
    fixedSlots: z.any().optional().nullable(),
    workerIds: z.array(z.string()).optional(),
  }),
});

export const reorderServicesSchema = z.object({
  body: z.object({
    orders: z.array(
      z.object({
        id: z.string(),
        order: z.number(),
      }),
    ),
  }),
});

export const categorySchema = z.object({
  body: z.object({
    categoryName: z.string().trim().min(1, "Category name is required"),
  }),
});
