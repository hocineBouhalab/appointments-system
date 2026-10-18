import { z } from "zod";

export const createGiftCardSchema = z.object({
  body: z.object({
    senderName: z.string().min(1, "Sender name is required"),
    senderPhone: z.string().optional().nullable(),
    recipientName: z.string().min(1, "Recipient name is required"),
    recipientPhone: z.string().min(1, "Recipient phone is required"),
    amount: z.number().positive("Amount must be greater than 0"),
    message: z.string().optional().nullable(),
    status: z
      .enum(["pending", "confirmed", "cancelled", "used"])
      .optional()
      .default("pending"),
    includedServices: z.array(z.string()).optional().nullable(),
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
  }),
});
