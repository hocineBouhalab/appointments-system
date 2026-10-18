import { z } from "zod";

export const createClientSchema = z.object({
  body: z
    .object({
      name: z.string().min(1, "Client name is required"),
      phone: z.string().optional(),
      number: z.string().optional(),
      notes: z.string().optional().nullable(),
      source: z.string().optional().default("dashboard"),
    })
    .refine((data) => Boolean(data.phone || data.number), {
      message: "Phone number is required",
      path: ["phone"],
    }),
});

export const updateClientSchema = z.object({
  body: z.object({
    name: z.string().optional(),
    phone: z.string().optional(),
    number: z.string().optional(),
    notes: z.string().optional().nullable(),
  }),
});

export const lookupClientSchema = z.object({
  query: z.object({
    phone: z.string().min(1, "Phone query parameter is required"),
  }),
});
