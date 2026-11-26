import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { normalizePhoneNumber, extractPhoneCore } from "../utils/phoneUtils";
import { Prisma, GiftCardStatus } from "@prisma/client";
import { getIo } from "../lib/socketio";

const resolveBusinessId = async (idOrOwnerId: string): Promise<string> => {
  if (!idOrOwnerId) return idOrOwnerId;
  const business = await prisma.business.findFirst({
    where: {
      OR: [{ id: idOrOwnerId }, { ownerId: idOrOwnerId }],
    },
    select: { id: true },
  });
  return business ? business.id : idOrOwnerId;
};

const getServiceNameMap = async (businessId: string) => {
  const services = await prisma.service.findMany({
    where: { businessId },
    select: { id: true, name: true, nameAr: true },
  });
  return new Map(
    services.map((service) => [
      service.id,
      { name: service.name, nameAr: service.nameAr },
    ]),
  );
};

// Formats gift card output with parsed services and metadata for UI compatibility
export const formatGiftCardResponse = (
  card: any,
  serviceNameMap: Map<string, { name: string; nameAr: string | null }> = new Map(),
) => {
  if (!card) return null;
  let meta: any = {};
  if (card.includedServices && typeof card.includedServices === "object") {
    meta = card.includedServices;
  }
  const rawServices = Array.isArray(meta.services)
    ? meta.services
    : Array.isArray(card.includedServices)
      ? card.includedServices
      : [];
  const services = rawServices.map((service: any, index: number) => {
    const item = service && typeof service === "object" ? service : {};
    const serviceId = String(
      typeof service === "string"
        ? service
        : item.serviceId || item.id || "",
    );
    const catalogService = serviceNameMap.get(serviceId);
    return {
      ...item,
      id: item.id || serviceId || `gift-service-${index}`,
      serviceId: item.serviceId || serviceId || null,
      name:
        catalogService?.name ||
        item.name ||
        item.serviceName ||
        item.name_ar ||
        item.nameAr ||
        serviceId ||
        "Service",
      name_ar:
        catalogService?.nameAr || item.name_ar || item.nameAr || null,
    };
  });
  const usedServiceIndexes = Array.isArray(meta.usedServiceIndexes)
    ? meta.usedServiceIndexes
    : [];
  const isPackage = Boolean(meta.isPackage);
  const packageId = meta.packageId || null;
  const packageName = meta.packageName || null;
  const packageName_ar = meta.packageName_ar || null;

  return {
    ...card,
    amount: Number(card.amount),
    totalPrice: Number(card.amount),
    services,
    usedServiceIndexes,
    isPackage,
    packageId,
    packageName,
    packageName_ar,
  };
};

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

  const [totalCount, cards, serviceNameMap] = await Promise.all([
    prisma.giftCard.count({ where: whereClause }),
    prisma.giftCard.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    getServiceNameMap(businessId),
  ]);

  res.status(200).json({
    status: "success",
    results: cards.length,
    total: totalCount,
    page: pageNum,
    totalPages: Math.ceil(totalCount / take),
    data: cards.map((card) => formatGiftCardResponse(card, serviceNameMap)),
  });
};

// @route   GET /api/v1/giftcard/lookup
// @desc    Find confirmed & unused gift card by recipient phone number
export const lookupGiftCardByPhone = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId =
    req.businessId ||
    req.query.businessId ||
    req.query.providerId ||
    req.query.uid;

  if (!rawBusinessId) {
    return next(new appError("No business associated with this request", 400));
  }

  const businessId = await resolveBusinessId(String(rawBusinessId));
  const { phone } = req.query;
  if (!phone || typeof phone !== "string") {
    return next(new appError("Phone query parameter is required", 400));
  }

  const trimmedPhone = phone.trim();
  const normalized = normalizePhoneNumber(trimmedPhone);
  const core = extractPhoneCore(normalized);

  // 1. Fetch confirmed and active cards for this business
  const candidateCards = await prisma.giftCard.findMany({
    where: {
      businessId,
      status: "confirmed",
      isUsed: false,
    },
    orderBy: { createdAt: "desc" },
  });

  let card =
    candidateCards.find((c) => {
      const cPhone = (c.recipientPhone || "").trim();
      const cNorm = normalizePhoneNumber(cPhone);
      const cCore = extractPhoneCore(cNorm);

      // Exact match
      if (cPhone === trimmedPhone || cPhone === normalized) return true;
      // Digits-only normalized match
      if (cNorm && normalized && cNorm === normalized) return true;
      // Core identifier match
      if (core && cCore && (cCore === core || cCore.endsWith(core) || core.endsWith(cCore))) {
        return true;
      }
      // Substring match
      if (cNorm && normalized && (cNorm.endsWith(normalized) || normalized.endsWith(cNorm))) {
        return true;
      }
      return false;
    }) || null;

  if (!card) {
    // Check if there is a pending, used, or cancelled card to give an informative message
    const allBusinessCards = await prisma.giftCard.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
    });

    const anyCard = allBusinessCards.find((c) => {
      const cPhone = (c.recipientPhone || "").trim();
      const cNorm = normalizePhoneNumber(cPhone);
      const cCore = extractPhoneCore(cNorm);

      if (cPhone === trimmedPhone || cPhone === normalized) return true;
      if (cNorm && normalized && cNorm === normalized) return true;
      if (core && cCore && (cCore === core || cCore.endsWith(core) || core.endsWith(cCore))) {
        return true;
      }
      if (cNorm && normalized && (cNorm.endsWith(normalized) || normalized.endsWith(cNorm))) {
        return true;
      }
      return false;
    });

    if (anyCard) {
      if (anyCard.status === "pending") {
        return res.status(200).json({
          status: "fail",
          data: null,
          message: "بطاقة الإهداء الخاصة بك قيد الانتظار ولم يتم تأكيدها بعد من طرف الصالون.",
        });
      } else if (anyCard.isUsed || anyCard.status === "used") {
        return res.status(200).json({
          status: "fail",
          data: null,
          message: "تم استخدام بطاقة الإهداء هذه بالكامل سابقاً.",
        });
      } else if (anyCard.status === "cancelled") {
        return res.status(200).json({
          status: "fail",
          data: null,
          message: "تم إلغاء بطاقة الإهداء هذه.",
        });
      }
    }

    return res.status(200).json({
      status: "fail",
      data: null,
      message: "عذراً، لم نتمكن من العثور على بطاقة إهداء بهذا الرقم.",
    });
  }

  const serviceNameMap = await getServiceNameMap(card.businessId);
  res.status(200).json({
    status: "success",
    data: formatGiftCardResponse(card, serviceNameMap),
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

  const serviceNameMap = await getServiceNameMap(card.businessId);
  res.status(200).json({
    status: "success",
    data: formatGiftCardResponse(card, serviceNameMap),
  });
};

// @route   POST /api/v1/giftcard
// @desc    Create new gift card
export const createGiftCard = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId =
    req.businessId ||
    req.body.businessId ||
    req.body.providerId;

  if (!rawBusinessId) {
    return next(new appError("No business associated with this request", 400));
  }

  const businessId = await resolveBusinessId(String(rawBusinessId));

  const {
    senderName,
    senderPhone,
    recipientName,
    recipientPhone,
    amount,
    totalPrice,
    message,
    status = "pending",
    includedServices,
    services,
    isPackage,
    packageId,
    packageName,
    packageName_ar,
  } = req.body;

  const finalAmount = Number(amount ?? totalPrice ?? 0);
  if (finalAmount <= 0) {
    return next(new appError("Amount must be greater than 0", 400));
  }

  const metaServices = Array.isArray(services)
    ? services
    : (includedServices && Array.isArray(includedServices.services) ? includedServices.services : []);

  const meta = {
    services: metaServices,
    usedServiceIndexes: [],
    isPackage: Boolean(isPackage ?? (includedServices && includedServices.isPackage)),
    packageId: packageId ?? (includedServices ? includedServices.packageId : null) ?? null,
    packageName: packageName ?? (includedServices ? includedServices.packageName : null) ?? null,
    packageName_ar: packageName_ar ?? (includedServices ? includedServices.packageName_ar : null) ?? null,
  };

  const newCard = await prisma.giftCard.create({
    data: {
      businessId,
      senderName,
      senderPhone: senderPhone || null,
      recipientName,
      recipientPhone,
      amount: new Prisma.Decimal(finalAmount),
      message: message || null,
      status: status as GiftCardStatus,
      isUsed: status === "used",
      usedAt: status === "used" ? new Date() : null,
      includedServices: meta as Prisma.InputJsonValue,
    },
  });

  // Real-time notification to owner
  try {
    const businessOwner = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true },
    });
    if (businessOwner) {
      await prisma.notification.create({
        data: {
          businessId,
          title: `بطاقة إهداء جديدة من ${senderName}`,
          clientName: senderName,
          amount: `${finalAmount} د.ج`,
          icon: "🎁",
          type: "gift_card",
        },
      });
      const io = getIo();
      if (io) {
        io.to(`join:${businessId}`).emit("newNotification", {
          title: `بطاقة إهداء جديدة من ${senderName}`,
        });
        if (businessOwner.ownerId) {
          io.to(`join:${businessOwner.ownerId}`).emit("newNotification", {
            title: `بطاقة إهداء جديدة من ${senderName}`,
          });
        }
      }
    }
  } catch (notifErr) {
    console.warn("Failed to create notification for gift card:", notifErr);
  }

  const serviceNameMap = await getServiceNameMap(businessId);
  res.status(201).json({
    status: "success",
    message: "Gift card created successfully",
    data: formatGiftCardResponse(newCard, serviceNameMap),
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

  const serviceNameMap = await getServiceNameMap(card.businessId);
  res.status(200).json({
    status: "success",
    message: `Gift card status updated to ${status}`,
    data: formatGiftCardResponse(updated, serviceNameMap),
  });
};

// @route   PATCH /api/v1/giftcard/:id/redeem
// @desc    Mark gift card as used / redeemed (supports partial service usage)
export const redeemGiftCard = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId =
    req.businessId ||
    req.body.businessId ||
    req.body.providerId ||
    req.query.businessId ||
    req.query.providerId;
  const id = req.params.id as string;
  const { usedIndexes, serviceIndex } = req.body || {};

  let whereClause: any = { id };
  if (rawBusinessId) {
    const businessId = await resolveBusinessId(String(rawBusinessId));
    whereClause.businessId = businessId;
  }

  const card = await prisma.giftCard.findFirst({
    where: whereClause,
  });

  if (!card) {
    return next(new appError("Gift card not found", 404));
  }

  // Handle rich service usage tracking
  let meta: any = {};
  if (card.includedServices && typeof card.includedServices === "object") {
    meta = { ...(card.includedServices as object) };
  }
  const totalServices = Array.isArray(meta.services) ? meta.services.length : 1;
  let currentUsed: number[] = Array.isArray(meta.usedServiceIndexes)
    ? [...meta.usedServiceIndexes]
    : [];

  if (Array.isArray(usedIndexes)) {
    // Union existing used and newly used
    currentUsed = Array.from(new Set([...currentUsed, ...usedIndexes.map(Number)]));
  } else if (serviceIndex !== undefined) {
    const idx = Number(serviceIndex);
    if (currentUsed.includes(idx)) {
      currentUsed = currentUsed.filter((i) => i !== idx);
    } else {
      currentUsed.push(idx);
    }
  } else {
    // Fully redeem all services
    currentUsed = Array.from({ length: totalServices }, (_, i) => i);
  }

  const isFullyUsed = currentUsed.length >= totalServices;
  meta.usedServiceIndexes = currentUsed;

  const updated = await prisma.giftCard.update({
    where: { id: card.id },
    data: {
      status: isFullyUsed ? "used" : "confirmed",
      isUsed: isFullyUsed,
      usedAt: isFullyUsed ? (card.usedAt || new Date()) : null,
      includedServices: meta as Prisma.InputJsonValue,
    },
  });

  const serviceNameMap = await getServiceNameMap(updated.businessId);
  res.status(200).json({
    status: "success",
    message: isFullyUsed ? "Gift card marked as fully used" : "Gift card service usage updated",
    data: formatGiftCardResponse(updated, serviceNameMap),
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
