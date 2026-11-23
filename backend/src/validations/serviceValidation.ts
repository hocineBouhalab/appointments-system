import { z } from "zod";

export const createServiceSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Service name is required"),
      name_ar: z.string().optional().nullable(),
      nameAr: z.string().optional().nullable(),
      description: z.string().optional().nullable(),
      description_ar: z.string().optional().nullable(),
      descriptionAr: z.string().optional().nullable(),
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
      order: z.number().optional().default(0),
      note: z.string().optional().nullable(),
      categoryId: z.string().optional().nullable(),
      category: z.string().optional().nullable(), // Category name or ID sent by frontend
      capacity: z.number().int().min(1).optional().default(1),
      capacityByDay: z.any().optional().nullable(),
      allowParallel: z.boolean().optional().default(false),
      useQuantitySelector: z.boolean().optional().default(false),
      quantityLabel: z.string().optional().nullable(),
      quantityLabel_ar: z.string().optional().nullable(),
      quantityLabelAr: z.string().optional().nullable(),
      minQuantity: z.number().int().min(1).optional().default(1),
      maxQuantity: z.number().int().min(1).optional().default(10),
      hasRest: z.boolean().optional().default(false),
      restDuration: z.number().int().min(0).optional().default(0),
      hasFixedSlots: z.boolean().optional().default(false),
      fixedSlots: z.any().optional().nullable(),
      workerIds: z.array(z.string()).optional(),
    })
    .refine(
      (data) => {
        const hasId = Boolean(data.categoryId && data.categoryId.trim().length > 0);
        const hasName = Boolean(data.category && data.category.trim().length > 0);
        return hasId || hasName;
      },
      {
        message: "Category (ID or name) is required for every service",
        path: ["categoryId"],
      },
    ),
});

export const updateServiceSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).optional(),
    name_ar: z.string().optional().nullable(),
    nameAr: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    description_ar: z.string().optional().nullable(),
    descriptionAr: z.string().optional().nullable(),
    price: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined ? Number(val) : undefined))
      .refine((val) => val === undefined || val >= 0, "Price must be non-negative"),
    duration: z
      .union([z.number(), z.string()])
      .optional()
      .transform((val) => (val !== undefined ? Number(val) : undefined))
      .refine((val) => val === undefined || val >= 5, "Duration must be at least 5 minutes"),
    color: z.string().optional(),
    isActive: z.boolean().optional(),
    order: z.number().optional(),
    note: z.string().optional().nullable(),
    categoryId: z.string().optional().nullable(),
    category: z.string().optional().nullable(),
    capacity: z.number().int().min(1).optional(),
    capacityByDay: z.any().optional().nullable(),
    allowParallel: z.boolean().optional(),
    useQuantitySelector: z.boolean().optional(),
    quantityLabel: z.string().optional().nullable(),
    quantityLabel_ar: z.string().optional().nullable(),
    quantityLabelAr: z.string().optional().nullable(),
    minQuantity: z.number().int().min(1).optional(),
    maxQuantity: z.number().int().min(1).optional(),
    hasRest: z.boolean().optional(),
    restDuration: z.number().int().min(0).optional(),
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
