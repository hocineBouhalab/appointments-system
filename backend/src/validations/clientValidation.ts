import { z } from "zod";

export const createClientSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Client name is required"),
      phone: z.string().trim().optional().nullable(),
      number: z.string().trim().optional().nullable(),
      notes: z.string().optional().nullable(),
      source: z.string().optional().default("dashboard"),
    })
    .passthrough()
    .transform((data) => ({
      ...data,
      phone: (data.phone || data.number || "").trim(),
      notes: data.notes ? String(data.notes).trim() : null,
    }))
    .refine((data) => Boolean(data.phone && data.phone.length >= 6), {
      message: "Client phone number must be at least 6 digits",
      path: ["phone"],
    }),
});

export const updateClientSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, "Client name cannot be empty").optional(),
      phone: z.string().trim().optional().nullable(),
      number: z.string().trim().optional().nullable(),
      notes: z.string().optional().nullable(),
    })
    .passthrough()
    .transform((data) => {
      const p = data.phone || data.number;
      return {
        ...data,
        ...(p ? { phone: p.trim() } : {}),
        ...(data.notes !== undefined ? { notes: data.notes ? String(data.notes).trim() : null } : {}),
      };
    }),
});

export const lookupClientSchema = z.object({
  query: z.object({
    phone: z.string().trim().min(1, "Phone query parameter is required"),
  }),
});
