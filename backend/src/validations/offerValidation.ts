import { z } from "zod";

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createOfferSchema = z.object({
  body: z
    .object({
      name: z.string().min(1, "Offer name is required"),
      nameAr: z.string().optional().nullable(),
      enabled: z.boolean().optional().default(true),
      discountType: z.enum(["percentage", "fixed", "fixed_price"]),
      discountValue: z.number().positive("Discount value must be greater than 0"),
      dayType: z
        .enum([
          "all",
          "weekly",
          "specific",
          "dateRange",
          "promoCode",
          "weekdays",
          "weekends",
        ])
        .default("weekly"),
      specificDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD").optional().nullable(),
      startDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD").optional().nullable(),
      endDate: z.string().regex(dateRegex, "Date must be YYYY-MM-DD").optional().nullable(),
      weeklyDays: z.array(z.string()).optional().default([]),
      promoCode: z.string().optional().nullable(),
      includedServices: z.array(z.string()).min(1, "Please select at least one service"),
    })
    .refine(
      (data) => {
        if (data.discountType === "percentage") {
          return data.discountValue <= 100;
        }
        return true;
      },
      {
        message: "Percentage discount cannot exceed 100%",
        path: ["discountValue"],
      },
    )
    .refine(
      (data) => {
        if (data.dayType === "specific") {
          return Boolean(data.specificDate);
        }
        return true;
      },
      {
        message: "Specific date is required when dayType is 'specific'",
        path: ["specificDate"],
      },
    )
    .refine(
      (data) => {
        if (data.dayType === "dateRange") {
          return Boolean(data.startDate && data.endDate && data.startDate <= data.endDate);
        }
        return true;
      },
      {
        message: "Valid start and end dates are required for dateRange",
        path: ["endDate"],
      },
    )
    .refine(
      (data) => {
        if (data.dayType === "weekly") {
          return Array.isArray(data.weeklyDays) && data.weeklyDays.length > 0;
        }
        return true;
      },
      {
        message: "At least one day must be selected for weekly offer",
        path: ["weeklyDays"],
      },
    )
    .refine(
      (data) => {
        if (data.dayType === "promoCode") {
          return Boolean(data.promoCode && data.promoCode.trim().length > 0);
        }
        return true;
      },
      {
        message: "Promo code is required when dayType is 'promoCode'",
        path: ["promoCode"],
      },
    ),
});

export const updateOfferSchema = z.object({
  body: z
    .object({
      name: z.string().min(1).optional(),
      nameAr: z.string().optional().nullable(),
      enabled: z.boolean().optional(),
      discountType: z.enum(["percentage", "fixed", "fixed_price"]).optional(),
      discountValue: z.number().positive().optional(),
      dayType: z
        .enum([
          "all",
          "weekly",
          "specific",
          "dateRange",
          "promoCode",
          "weekdays",
          "weekends",
        ])
        .optional(),
      specificDate: z.string().regex(dateRegex).optional().nullable(),
      startDate: z.string().regex(dateRegex).optional().nullable(),
      endDate: z.string().regex(dateRegex).optional().nullable(),
      weeklyDays: z.array(z.string()).optional(),
      promoCode: z.string().optional().nullable(),
      includedServices: z.array(z.string()).min(1).optional(),
    })
    .refine(
      (data) => {
        if (data.discountType === "percentage" && data.discountValue !== undefined) {
          return data.discountValue <= 100;
        }
        return true;
      },
      {
        message: "Percentage discount cannot exceed 100%",
        path: ["discountValue"],
      },
    ),
});

export const checkOfferSchema = z.object({
  query: z.object({
    serviceId: z.string().min(1, "serviceId is required"),
    date: z.string().regex(dateRegex, "date must be YYYY-MM-DD"),
    originalPrice: z.string().optional(),
    promoCode: z.string().optional(),
    clientId: z.string().optional(),
    phone: z.string().optional(),
  }),
});
