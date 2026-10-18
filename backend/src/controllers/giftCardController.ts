import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { normalizePhoneNumber, extractPhoneCore } from "../utils/phoneUtils";
import { Prisma, GiftCardStatus } from "@prisma/client";

// @route   GET /api/v1/giftcard
// @desc    Get all gift cards for business with filter and search
export const getAllGiftCards = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { status, search, page = "1", limit = "50" } = req.query;

  const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
  const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
  const skip = (pageNum - 1) * take;

  const whereClause: Prisma.GiftCardWhereInput = { businessId };

  if (status && typeof status === "string" && status !== "all") {
    if (status === "used") {
      whereClause.OR = [{ status: "used" }, { isUsed: true }];
    } else {
      whereClause.status = status as GiftCardStatus;
      whereClause.isUsed = false;
    }
  }

  if (search && typeof search === "string" && search.trim()) {
    const term = search.trim();
    whereClause.OR = [
      { senderName: { contains: term, mode: "insensitive" } },
      { senderPhone: { contains: term } },
      { recipientName: { contains: term, mode: "insensitive" } },
      { recipientPhone: { contains: term } },
    ];
  }

  const [totalCount, cards] = await Promise.all([
    prisma.giftCard.count({ where: whereClause }),
    prisma.giftCard.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
  ]);

  res.status(200).json({
    status: "success",
    results: cards.length,
    total: totalCount,
    page: pageNum,
    totalPages: Math.ceil(totalCount / take),
    data: cards.map((c) => ({
      ...c,
      amount: Number(c.amount),
    })),
  });
};

// @route   GET /api/v1/giftcard/lookup
// @desc    Find confirmed & unused gift card by recipient phone number
export const lookupGiftCardByPhone = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { phone } = req.query;
  if (!phone || typeof phone !== "string") {
    return next(new appError("Phone query parameter is required", 400));
  }

  const normalized = normalizePhoneNumber(phone);
  const core = extractPhoneCore(normalized);

  // 1. Try exact match
  let card = await prisma.giftCard.findFirst({
    where: {
      businessId,
      recipientPhone: phone,
      status: "confirmed",
      isUsed: false,
    },
    orderBy: { createdAt: "desc" },
  });

  // 2. Try match with normalized core
  if (!card && core) {
    const candidateCards = await prisma.giftCard.findMany({
      where: {
        businessId,
        status: "confirmed",
        isUsed: false,
      },
      orderBy: { createdAt: "desc" },
    });

    card =
      candidateCards.find((c) => {
        const cCore = extractPhoneCore(c.recipientPhone);
        return cCore && (cCore === core || cCore.endsWith(core) || core.endsWith(cCore));
      }) || null;
  }

  if (!card) {
    return res.status(200).json({
      status: "success",
      data: null,
      message: "No active gift card found for this phone number",
    });
  }

  res.status(200).json({
    status: "success",
    data: {
      ...card,
      amount: Number(card.amount),
    },
  });
};

// @route   GET /api/v1/giftcard/:id
// @desc    Get single gift card by ID
export const getGiftCardById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const card = await prisma.giftCard.findFirst({
    where: { id, businessId },
  });

  if (!card) {
    return next(new appError("Gift card not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: {
      ...card,
      amount: Number(card.amount),
    },
  });
};

// @route   POST /api/v1/giftcard
// @desc    Create new gift card
export const createGiftCard = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    senderName,
    senderPhone,
    recipientName,
    recipientPhone,
    amount,
    message,
    status = "pending",
    includedServices,
  } = req.body;

  const newCard = await prisma.giftCard.create({
    data: {
      businessId,
      senderName,
      senderPhone: senderPhone || null,
      recipientName,
      recipientPhone,
      amount: new Prisma.Decimal(amount),
      message: message || null,
      status: status as GiftCardStatus,
      isUsed: status === "used",
      usedAt: status === "used" ? new Date() : null,
      includedServices: includedServices || Prisma.DbNull,
    },
  });

  res.status(201).json({
    status: "success",
    message: "Gift card created successfully",
    data: {
      ...newCard,
      amount: Number(newCard.amount),
    },
  });
};

// @route   PATCH /api/v1/giftcard/:id/status
// @desc    Update gift card status (pending, confirmed, cancelled, used)
export const updateGiftCardStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;
  const { status } = req.body;

  const card = await prisma.giftCard.findFirst({
    where: { id, businessId },
  });

  if (!card) {
    return next(new appError("Gift card not found", 404));
  }

  const isUsed = status === "used" || card.isUsed;
  const usedAt = status === "used" ? new Date() : card.usedAt;

  const updated = await prisma.giftCard.update({
    where: { id },
    data: {
      status: status as GiftCardStatus,
      isUsed,
      usedAt,
    },
  });

  res.status(200).json({
    status: "success",
    message: `Gift card status updated to ${status}`,
    data: {
      ...updated,
      amount: Number(updated.amount),
    },
  });
};

// @route   PATCH /api/v1/giftcard/:id/redeem
// @desc    Mark gift card as used / redeemed
export const redeemGiftCard = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const card = await prisma.giftCard.findFirst({
    where: { id, businessId },
  });

  if (!card) {
    return next(new appError("Gift card not found", 404));
  }

  if (card.isUsed || card.status === "used") {
    return next(new appError("Gift card has already been used", 400));
  }

  const updated = await prisma.giftCard.update({
    where: { id },
    data: {
      status: "used",
      isUsed: true,
      usedAt: new Date(),
    },
  });

  res.status(200).json({
    status: "success",
    message: "Gift card marked as used successfully",
    data: {
      ...updated,
      amount: Number(updated.amount),
    },
  });
};

// @route   DELETE /api/v1/giftcard/:id
// @desc    Delete a gift card
export const deleteGiftCard = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const card = await prisma.giftCard.findFirst({
    where: { id, businessId },
  });

  if (!card) {
    return next(new appError("Gift card not found", 404));
  }

  await prisma.giftCard.delete({
    where: { id },
  });

  res.status(200).json({
    status: "success",
    message: "Gift card deleted successfully",
  });
};
