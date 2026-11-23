import { z } from "zod";

export const createWorkerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Worker name is required"),
    name_en: z.string().optional().nullable(),
    nameEn: z.string().optional().nullable(),
    phone: z
      .string()
      .trim()
      .min(6, "Phone must be at least 6 digits")
      .optional()
      .nullable(),
    photo: z.string().optional().nullable(),
    isActive: z.boolean().optional().default(true),
    workingDays: z.record(z.string(), z.any()).optional().nullable(),
    specializations: z.array(z.string().min(1)).optional().default([]), // service IDs
  }),
});

export const updateWorkerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Worker name cannot be empty").optional(),
    name_en: z.string().optional().nullable(),
    nameEn: z.string().optional().nullable(),
    phone: z
      .string()
      .trim()
      .min(6, "Phone must be at least 6 digits")
      .optional()
      .nullable(),
    photo: z.string().optional().nullable(),
    isActive: z.boolean().optional(),
    workingDays: z.record(z.string(), z.any()).optional().nullable(),
    specializations: z.array(z.string().min(1)).optional(),
  }),
});
