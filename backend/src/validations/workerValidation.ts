import { z } from "zod";

export const createWorkerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Worker name is required"),
    name_en: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    nameEn: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    phone: z
      .union([
        z.string().trim().min(6, "Phone must be at least 6 digits"),
        z.literal(""),
        z.null(),
      ])
      .optional()
      .transform((val) => (val ? val : null)),
    photo: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    isActive: z.boolean().optional().default(true),
    workingDays: z.record(z.string(), z.any()).optional().nullable(),
    specializations: z.array(z.string().min(1)).optional().default([]), // service IDs
  }),
});

export const updateWorkerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Worker name cannot be empty").optional(),
    name_en: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    nameEn: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    phone: z
      .union([
        z.string().trim().min(6, "Phone must be at least 6 digits"),
        z.literal(""),
        z.null(),
      ])
      .optional()
      .transform((val) => (val ? val : null)),
    photo: z.string().optional().nullable().or(z.literal("")).transform((v) => v || null),
    isActive: z.boolean().optional(),
    workingDays: z.record(z.string(), z.any()).optional().nullable(),
    specializations: z.array(z.string().min(1)).optional(),
  }),
});
