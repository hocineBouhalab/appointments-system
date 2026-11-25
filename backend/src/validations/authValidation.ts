import { z } from "zod";

export const registerSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    displayName: z
      .string()
      .trim()
      .min(1, "Name must be at least 1 character"),
    businessName: z
      .string()
      .trim()
      .min(1)
      .optional()
      .nullable()
      .or(z.literal(""))
      .transform((val) => (val ? val : undefined)),
    phone: z
      .union([
        z.string().trim().min(6, "Phone must be at least 6 digits"),
        z.literal(""),
        z.null(),
      ])
      .optional()
      .transform((val) => (val ? val : null)),
    phoneCountry: z.string().optional().nullable().default("SA"),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(1, "Password is required"),
  }),
});

export const updateMeSchema = z.object({
  body: z.object({
    displayName: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    phoneCountry: z.string().optional().nullable(),
    photoURL: z.string().optional().nullable(),
    language: z.string().optional().nullable(),
    currency: z.string().optional().nullable(),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z
      .string()
      .min(6, "New password must be at least 6 characters"),
  }),
});
