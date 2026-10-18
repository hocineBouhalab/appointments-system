import { z } from "zod";

export const createWorkerSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Worker name is required"),
    name_en: z.string().optional().nullable(),
    nameEn: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    photo: z.string().optional().nullable(),
    isActive: z.boolean().optional().default(true),
    workingDays: z.any().optional().nullable(),
    specializations: z.array(z.string()).optional(), // service IDs
  }),
});

export const updateWorkerSchema = z.object({
  body: z.object({
    name: z.string().optional(),
    name_en: z.string().optional().nullable(),
    nameEn: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    photo: z.string().optional().nullable(),
    isActive: z.boolean().optional(),
    workingDays: z.any().optional().nullable(),
    specializations: z.array(z.string()).optional(),
  }),
});
