import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { normalizePhoneForCountry } from "../utils/phoneUtils";
import { Prisma, GiftCardStatus } from "@prisma/client";
import { getIo } from "../lib/socketio";

const resolveBusinessId = async (idOrOwnerId: string): Promise<string> => {
  if (!idOrOwnerId) return idOrOwnerId;
  const business = await prisma.business.findFirst({
    where: {
      OR: [
        { id: idOrOwnerId },
        { ownerId: idOrOwnerId },
        { slug: { equals: idOrOwnerId, mode: "insensitive" } },
        { slugAliases: { has: idOrOwnerId.toLowerCase() } },
      ],
    },
    select: { id: true },
  });
  return business ? business.id : idOrOwnerId;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

const getRequestedServiceId = (service: unknown): string => {
  if (typeof service === "string") return service;
  if (!isRecord(service)) return "";
  const id = service.serviceId || service.id;
  return typeof id === "string" ? id : "";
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

  const andConditions: Prisma.GiftCardWhereInput[] = [];

  if (status && typeof status === "string" && status !== "all") {
    if (status === "used") {
      andConditions.push({
        OR: [{ status: "used" }, { isUsed: true }],
      });
    } else {
      whereClause.status = status as GiftCardStatus;
      whereClause.isUsed = false;
    }
  }

  if (search && typeof search === "string" && search.trim()) {
    const term = search.trim();
    andConditions.push({
      OR: [
        { senderName: { contains: term, mode: "insensitive" } },
        { senderPhone: { contains: term } },
        { recipientName: { contains: term, mode: "insensitive" } },
        { recipientPhone: { contains: term } },
      ],
    });
  }

  if (andConditions.length > 0) {
    whereClause.AND = andConditions;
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

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { country: true },
  });
  if (!business) {
    return next(new appError("Business not found", 404));
  }

  const normalizedPhone = normalizePhoneForCountry(phone, business.country);
  if (!normalizedPhone) {
    return next(new appError("Phone query parameter is required", 400));
  }

  const candidateCards = await prisma.giftCard.findMany({
    where: {
      businessId,
      status: "confirmed",
      isUsed: false,
    },
    orderBy: { createdAt: "desc" },
  });

  const card =
    candidateCards.find(
      (candidate) =>
        normalizePhoneForCountry(candidate.recipientPhone, business.country) ===
        normalizedPhone,
    ) || null;

  if (!card) {
    return res.status(200).json({
      status: "fail",
      data: null,
      message: "عذراً، لم نتمكن من العثور على بطاقة إهداء صالحة بهذا الرقم.",
    });
  }

  const serviceNameMap = await getServiceNameMap(card.businessId);
  const formattedCard = formatGiftCardResponse(card, serviceNameMap);
  res.status(200).json({
    status: "success",
    data: {
      id: card.id,
      senderName: card.senderName,
      recipientName: card.recipientName,
      recipientPhone: phone.trim(),
      amount: Number(card.amount),
      totalPrice: Number(card.amount),
      services: formattedCard.services,
      usedServiceIndexes: formattedCard.usedServiceIndexes,
      isPackage: formattedCard.isPackage,
      packageId: formattedCard.packageId,
      packageName: formattedCard.packageName,
      packageName_ar: formattedCard.packageName_ar,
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
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true },
  });
  if (!business) {
    return next(new appError("Business not found", 404));
  }

  const {
    senderName,
    senderPhone,
    recipientName,
    recipientPhone,
    message,
    includedServices,
    services,
    isPackage,
    packageId,
  } = req.body;

  const requestedServices: unknown[] = Array.isArray(services)
    ? services
    : isRecord(includedServices) && Array.isArray(includedServices.services)
      ? includedServices.services
      : [];
  const requestedServiceIds = requestedServices.map(getRequestedServiceId);
  if (
    requestedServiceIds.some((id: string) => !id) ||
    new Set(requestedServiceIds).size !== requestedServiceIds.length
  ) {
    return next(new appError("Gift card services are invalid", 400));
  }

  const isPackageCard = Boolean(isPackage || packageId);
  let finalAmount = 0;
  let metaServices: Array<Record<string, unknown>> = [];
  let resolvedPackage: { id: string; name: string; nameAr: string | null } | null =
    null;

  if (isPackageCard) {
    if (!packageId) {
      return next(new appError("A package is required for this gift card", 400));
    }

    const targetPackage = await prisma.package.findFirst({
      where: { id: packageId, businessId, isActive: true },
      include: { services: { include: { service: true } } },
    });
    if (!targetPackage || targetPackage.services.length === 0) {
      return next(new appError("Package not found or unavailable", 404));
    }

    const packageServices = targetPackage.services
      .map((packageService) => packageService.service)
      .filter(Boolean);
    const packageServiceIds = packageServices.map((service) => service.id);
    if (
      requestedServiceIds.length > 0 &&
      (requestedServiceIds.length !== packageServiceIds.length ||
        packageServiceIds.some((id) => !requestedServiceIds.includes(id)))
    ) {
      return next(new appError("Gift card services do not match the package", 400));
    }

    const packageServicesById = new Map(
      packageServices.map((service) => [service.id, service]),
    );
    const orderedPackageServiceIds =
      requestedServiceIds.length > 0 ? requestedServiceIds : packageServiceIds;
    metaServices = orderedPackageServiceIds.map((id) => {
      const service = packageServicesById.get(id);
      if (!service) {
        throw new appError("Package service was not found", 404);
      }
      return {
        id: service.id,
        serviceId: service.id,
        name: service.name,
        name_ar: service.nameAr,
        price: Number(service.price),
        duration: service.duration,
        restDuration: service.hasRest ? Number(service.restDuration || 0) : 0,
        hasRest: service.hasRest,
        allowParallel: service.allowParallel,
      };
    });
    finalAmount = Number(targetPackage.price);
    resolvedPackage = {
      id: targetPackage.id,
      name: targetPackage.name,
      nameAr: targetPackage.nameAr,
    };
  } else {
    if (requestedServiceIds.length === 0) {
      return next(new appError("Select at least one gift card service", 400));
    }

    const businessServices = await prisma.service.findMany({
      where: {
        id: { in: requestedServiceIds },
        businessId,
        isActive: true,
      },
    });
    if (businessServices.length !== requestedServiceIds.length) {
      return next(new appError("One or more gift card services are unavailable", 400));
    }

    const servicesById = new Map(
      businessServices.map((service) => [service.id, service]),
    );
    metaServices = requestedServiceIds.map((id: string) => {
      const service = servicesById.get(id)!;
      return {
        id: service.id,
        serviceId: service.id,
        name: service.name,
        name_ar: service.nameAr,
        price: Number(service.price),
        duration: service.duration,
        restDuration: service.hasRest ? Number(service.restDuration || 0) : 0,
        hasRest: service.hasRest,
        allowParallel: service.allowParallel,
      };
    });
    finalAmount = metaServices.reduce(
      (sum, service) => sum + Number(service.price || 0),
      0,
    );
  }

  finalAmount = Math.round(finalAmount * 100) / 100;

  if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
    return next(new appError("Gift card value must be greater than 0", 400));
  }

  const meta = {
    services: metaServices,
    usedServiceIndexes: [],
    isPackage: isPackageCard,
    packageId: resolvedPackage?.id || null,
    packageName: resolvedPackage?.name || null,
    packageName_ar: resolvedPackage?.nameAr || null,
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
      status: "pending",
      isUsed: false,
      usedAt: null,
      includedServices: meta as Prisma.InputJsonValue,
    },
  });

  const serviceNameMap = await getServiceNameMap(businessId);
  const formattedCard = formatGiftCardResponse(newCard, serviceNameMap);

  let ownerId: string | null = null;
  try {
    const businessOwner = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true },
    });
    ownerId = businessOwner?.ownerId || null;
  } catch (error) {
    console.warn("Failed to resolve gift card notification recipient:", error);
  }

  let persistedNotification: { id: string; createdAt: Date } | null = null;
  try {
    persistedNotification = await prisma.notification.create({
      data: {
        businessId,
        title: `بطاقة إهداء جديدة من ${senderName}`,
        clientName: senderName,
        amount: String(finalAmount),
        icon: "🎁",
        type: "gift_card",
      },
      select: { id: true, createdAt: true },
    });
  } catch (error) {
    console.warn("Failed to persist gift card notification:", error);
  }

  try {
    const io = getIo();
    const targetRooms = new Set([`join:${businessId}`]);
    if (ownerId) targetRooms.add(`join:${ownerId}`);

    const realtimeNotification = {
      id: persistedNotification?.id || `gift-card-${newCard.id}`,
      businessId,
      uid: ownerId || businessId,
      title: `بطاقة إهداء جديدة من ${senderName}`,
      clientName: senderName,
      amount: String(finalAmount),
      icon: "🎁",
      type: "gift_card",
      createdAt: persistedNotification?.createdAt || newCard.createdAt,
      giftCardId: newCard.id,
    };

    io.to(Array.from(targetRooms)).emit("giftCard:created", formattedCard);
    io.to(Array.from(targetRooms)).emit("notification:new", realtimeNotification);
  } catch (error) {
    console.warn("Failed to emit real-time gift card notification:", error);
  }

  res.status(201).json({
    status: "success",
    message: "Gift card created successfully",
    data: formattedCard,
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

  const updateResult = await prisma.giftCard.updateMany({
    where: { id, businessId, updatedAt: card.updatedAt },
    data: {
      status: status as GiftCardStatus,
      isUsed,
      usedAt,
    },
  });
  if (updateResult.count !== 1) {
    return next(new appError("Gift card changed; refresh and try again", 409));
  }

  const updated = await prisma.giftCard.findFirst({
    where: { id, businessId },
  });
  if (!updated) {
    return next(new appError("Gift card not found", 404));
  }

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
  const businessId = req.businessId;
  const id = req.params.id as string;
  const { usedIndexes, serviceIndex } = req.body || {};

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const card = await prisma.giftCard.findFirst({
    where: { id, businessId },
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

  const updateResult = await prisma.giftCard.updateMany({
    where: { id: card.id, businessId, updatedAt: card.updatedAt },
    data: {
      status: isFullyUsed ? "used" : "confirmed",
      isUsed: isFullyUsed,
      usedAt: isFullyUsed ? (card.usedAt || new Date()) : null,
      includedServices: meta as Prisma.InputJsonValue,
    },
  });
  if (updateResult.count !== 1) {
    return next(new appError("Gift card changed; refresh and try again", 409));
  }

  const updated = await prisma.giftCard.findFirst({
    where: { id: card.id, businessId },
  });
  if (!updated) {
    return next(new appError("Gift card not found", 404));
  }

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
