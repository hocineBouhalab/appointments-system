import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { Prisma, UserRole } from "@prisma/client";
import { calculateBookingPrice } from "../services/pricingService";

// @route   GET /api/v1/offer
// @desc    Get all offers for the business
export const getAllOffers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { enabled } = req.query;
  const whereClause: Prisma.OfferWhereInput = { businessId };

  if (enabled !== undefined) {
    whereClause.enabled = enabled === "true";
  }

  const offers = await prisma.offer.findMany({
    where: whereClause,
    orderBy: { createdAt: "desc" },
  });

  res.status(200).json({
    status: "success",
    results: offers.length,
    data: offers,
  });
};

// @route   GET /api/v1/offer/:id
// @desc    Get single offer by ID
export const getOfferById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const offer = await prisma.offer.findFirst({
    where: { id, businessId },
  });

  if (!offer) {
    return next(new appError("Offer not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: offer,
  });
};

// @route   POST /api/v1/offer
// @desc    Create new discount offer
export const createOffer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    name,
    nameAr,
    enabled = true,
    discountType,
    discountValue,
    dayType,
    specificDate,
    startDate,
    endDate,
    weeklyDays,
    promoCode,
    includedServices,
  } = req.body;

  const newOffer = await prisma.offer.create({
    data: {
      businessId,
      name,
      nameAr: nameAr || null,
      enabled,
      discountType,
      discountValue: new Prisma.Decimal(discountValue),
      dayType,
      specificDate: dayType === "specific" ? specificDate : null,
      startDate: dayType === "dateRange" ? startDate : null,
      endDate: dayType === "dateRange" ? endDate : null,
      weeklyDays: dayType === "weekly" ? weeklyDays : Prisma.DbNull,
      specificDays: dayType === "weekly" ? weeklyDays : Prisma.DbNull,
      promoCode:
        dayType === "promoCode" ? promoCode?.trim().toUpperCase() : null,
      requiresPromoCode: dayType === "promoCode",
      includedServices,
    },
  });

  res.status(201).json({
    status: "success",
    message: "Offer created successfully",
    data: newOffer,
  });
};

// @route   PATCH /api/v1/offer/:id
// @desc    Update existing offer
export const updateOffer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const existing = await prisma.offer.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Offer not found", 404));
  }

  const {
    name,
    nameAr,
    enabled,
    discountType,
    discountValue,
    dayType,
    specificDate,
    startDate,
    endDate,
    weeklyDays,
    promoCode,
    includedServices,
  } = req.body;

  const updateData: Prisma.OfferUpdateInput = {};

  if (name !== undefined) updateData.name = name;
  if (nameAr !== undefined) updateData.nameAr = nameAr;
  if (enabled !== undefined) updateData.enabled = enabled;
  if (discountType !== undefined) updateData.discountType = discountType;
  if (discountValue !== undefined)
    updateData.discountValue = new Prisma.Decimal(discountValue);
  if (dayType !== undefined) updateData.dayType = dayType;
  if (specificDate !== undefined) updateData.specificDate = specificDate;
  if (startDate !== undefined) updateData.startDate = startDate;
  if (endDate !== undefined) updateData.endDate = endDate;
  if (weeklyDays !== undefined) {
    updateData.weeklyDays = weeklyDays;
    updateData.specificDays = weeklyDays;
  }
  if (promoCode !== undefined) {
    updateData.promoCode = promoCode ? promoCode.trim().toUpperCase() : null;
    updateData.requiresPromoCode = Boolean(promoCode);
  }
  if (includedServices !== undefined) {
    updateData.includedServices = includedServices;
  }

  const updatedOffer = await prisma.offer.update({
    where: { id },
    data: updateData,
  });

  res.status(200).json({
    status: "success",
    message: "Offer updated successfully",
    data: updatedOffer,
  });
};

// @route   DELETE /api/v1/offer/:id
// @desc    Delete an offer
export const deleteOffer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const user = req.user;
  const id = req.params.id as string;

  if (user?.role !== UserRole.admin || user?.businessId !== businessId) {
    return next(new appError("You are not authorized to delete offers", 403));
  }

  const existing = await prisma.offer.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Offer not found", 404));
  }

  await prisma.offer.delete({
    where: { id },
  });

  res.status(200).json({
    status: "success",
    message: "Offer deleted successfully",
  });
};

// @route   PATCH /api/v1/offer/:id/toggle
// @desc    Toggle offer active/inactive
export const toggleOffer = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const existing = await prisma.offer.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Offer not found", 404));
  }

  const updated = await prisma.offer.update({
    where: { id },
    data: { enabled: !existing.enabled },
  });

  res.status(200).json({
    status: "success",
    message: `Offer ${updated.enabled ? "enabled" : "disabled"} successfully`,
    data: updated,
  });
};

// @route   GET /api/v1/offer/calculate-discount
// @desc    Calculate applicable offer and/or loyalty discount for a service on a given date
export const calculateDiscount = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    serviceId,
    date,
    originalPrice: priceParam,
    promoCode,
    clientId,
    phone,
  } = req.query;

  if (!serviceId || !date) {
    return next(new appError("serviceId and date are required", 400));
  }

  const result = await calculateBookingPrice({
    businessId,
    serviceId: serviceId as string,
    date: date as string,
    originalPrice: priceParam ? Number(priceParam) : undefined,
    promoCode: promoCode as string | undefined,
    clientId: clientId as string | undefined,
    phone: phone as string | undefined,
  });

  res.status(200).json({
    status: "success",
    data: result,
  });
};
