import { z } from "zod";

export const createClientSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Client name is required"),
    phone: z
      .string()
      .trim()
      .min(6, "Client phone number must be at least 6 digits"),
    number: z.string().trim().min(6).optional(),
    notes: z.string().optional().nullable(),
    source: z.string().optional().default("dashboard"),
  }),
});

export const updateClientSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, "Client name cannot be empty").optional(),
    phone: z
      .string()
      .trim()
      .min(6, "Client phone number must be at least 6 digits")
      .optional(),
    number: z.string().trim().min(6).optional(),
    notes: z.string().optional().nullable(),
  }),
});

export const lookupClientSchema = z.object({
  query: z.object({
    phone: z.string().trim().min(1, "Phone query parameter is required"),
  }),
});
