import { z } from "zod";

export const createServiceSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Service name is required"),
    name_ar: z.string().optional().nullable(),
    nameAr: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    description_ar: z.string().optional().nullable(),
    descriptionAr: z.string().optional().nullable(),
    price: z
      .union([z.number(), z.string()])
      .transform((val) => Number(val) || 0),
    duration: z
      .union([z.number(), z.string()])
      .transform((val) => Number(val) || 30),
    color: z.string().optional().default("#3b82f6"),
    isActive: z.boolean().optional().default(false),
    order: z.number().optional().default(0),
    note: z.string().optional().nullable(),
    categoryId: z.string().optional().nullable(),
    category: z.string().optional().nullable(), // Category name or ID sent by frontend
    capacity: z.number().optional().default(1),
    capacityByDay: z.any().optional().nullable(),
    allowParallel: z.boolean().optional().default(false),
    useQuantitySelector: z.boolean().optional().default(false),
    quantityLabel: z.string().optional().nullable(),
    quantityLabel_ar: z.string().optional().nullable(),
    quantityLabelAr: z.string().optional().nullable(),
    minQuantity: z.number().optional().default(1),
    maxQuantity: z.number().optional().default(10),
    hasRest: z.boolean().optional().default(false),
    restDuration: z.number().optional().default(0),
    hasFixedSlots: z.boolean().optional().default(false),
    fixedSlots: z.any().optional().nullable(),
    workerIds: z.array(z.string()).optional(),
  }),
});

export const updateServiceSchema = z.object({
  body: z.object({
    name: z.string().optional(),
    name_ar: z.string().optional().nullable(),
    nameAr: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    description_ar: z.string().optional().nullable(),
    descriptionAr: z.string().optional().nullable(),
    price: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined ? Number(val) : undefined)),
    duration: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined ? Number(val) : undefined)),
    color: z.string().optional(),
    isActive: z.boolean().optional(),
    order: z.number().optional(),
    note: z.string().optional().nullable(),
    categoryId: z.string().optional().nullable(),
    category: z.string().optional().nullable(),
    capacity: z.number().optional(),
    capacityByDay: z.any().optional().nullable(),
    allowParallel: z.boolean().optional(),
    useQuantitySelector: z.boolean().optional(),
    quantityLabel: z.string().optional().nullable(),
    quantityLabel_ar: z.string().optional().nullable(),
    quantityLabelAr: z.string().optional().nullable(),
    minQuantity: z.number().optional(),
    maxQuantity: z.number().optional(),
    hasRest: z.boolean().optional(),
    restDuration: z.number().optional(),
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
    categoryName: z.string().min(1, "Category name is required"),
  }),
});
