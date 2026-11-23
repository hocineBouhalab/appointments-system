import { z } from "zod";

export const registerSchema = z.object({
  body: z.object({
    email: z.string().trim().email("Invalid email address"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    displayName: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters"),
    businessName: z
      .string()
      .trim()
      .min(2, "Business name must be at least 2 characters"),
    phone: z.string().trim().min(6).optional(),
    phoneCountry: z.string().optional().default("SA"),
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
    displayName: z.string().optional(),
    phone: z.string().optional(),
    phoneCountry: z.string().optional(),
    photoURL: z.string().optional(),
    language: z.string().optional(),
    currency: z.string().optional(),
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
