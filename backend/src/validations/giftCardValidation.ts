import { z } from "zod";

export const createGiftCardSchema = z.object({
  body: z.object({
    businessId: z.string().optional(),
    providerId: z.string().optional(),
    senderName: z.string().min(1, "Sender name is required"),
    senderPhone: z.string().optional().nullable(),
    recipientName: z.string().min(1, "Recipient name is required"),
    recipientPhone: z.string().min(1, "Recipient phone is required"),
    amount: z.number().optional(),
    totalPrice: z.number().optional(),
    message: z.string().optional().nullable(),
    status: z
      .enum(["pending", "confirmed", "cancelled", "used"])
      .optional()
      .default("pending"),
    isUsed: z.boolean().optional(),
    includedServices: z.any().optional().nullable(),
    services: z.array(z.any()).optional(),
    isPackage: z.boolean().optional(),
    packageId: z.string().optional().nullable(),
    packageName: z.string().optional().nullable(),
    packageName_ar: z.string().optional().nullable(),
  }),
});

export const updateGiftCardStatusSchema = z.object({
  body: z.object({
    status: z.enum(["pending", "confirmed", "cancelled", "used"]),
  }),
});

export const lookupGiftCardSchema = z.object({
  query: z.object({
    phone: z.string().min(1, "Phone query parameter is required"),
    businessId: z.string().optional(),
    providerId: z.string().optional(),
    uid: z.string().optional(),
  }),
});
