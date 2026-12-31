import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import {
  extractPhoneCore,
  normalizePhoneForCountry,
  normalizePhoneNumber,
} from "../utils/phoneUtils";
import { getIo } from "../lib/socketio";
import { BookingSource, GiftCard, Prisma } from "@prisma/client";

export interface BookingClientParams {
  businessId: string;
  clientName: string;
  clientPhone: string;
  source?: string;
}

export interface BookingItemsParams {
  businessId: string;
  bookingType?: string;
  serviceId?: string;
  workerId?: string | null;
  services?: Array<{ serviceId: string; workerId?: string | null; quantity?: number }>;
  packageId?: string;
  packageWorkers?: Record<string, string>;
}

export interface ResolvedBookingItem {
  serviceId: string;
  serviceName: string;
  workerId?: string | null;
  quantity: number;
  price: number;
  duration: number;
  hasRest?: boolean;
  restDuration?: number;
}

export interface ResolvedBookingItemsResult {
  targetPackage: any | null;
  servicesToBook: ResolvedBookingItem[];
  dbServices: any[];
}

/**
 * Step 1: Resolve or automatically register the client
 */
export const resolveBookingClient = async (
  params: BookingClientParams,
) => {
  const { businessId, clientName, clientPhone, source = "dashboard" } = params;

  const normalizedPhone = normalizePhoneNumber(clientPhone);
  const phoneCore = extractPhoneCore(normalizedPhone);

  let client = await prisma.client.findFirst({
    where: {
      businessId,
      OR: [
        { phone: clientPhone },
        { phone: normalizedPhone },
        ...(phoneCore ? [{ phoneCore }] : []),
      ],
    },
  });

  if (!client) {
    client = await prisma.client.create({
      data: {
        businessId,
        name: clientName,
        phone: clientPhone,
        phoneCore,
        source,
      },
    });
  }

  return client;
};

/**
 * Step 2: Resolve items to book (Normal Services or Package Services)
 */
export const resolveBookingItems = async (
  params: BookingItemsParams,
): Promise<ResolvedBookingItemsResult> => {
  const {
    businessId,
    bookingType = "normal",
    serviceId,
    workerId,
    services: inputServices,
    packageId,
    packageWorkers = {},
  } = params;

  let servicesToBook: ResolvedBookingItem[] = [];
  let targetPackage: any = null;
  let dbServices: any[] = [];

  if (bookingType === "package" || packageId) {
    targetPackage = await prisma.package.findFirst({
      where: { id: packageId, businessId, isActive: true },
      include: {
        services: {
          include: { service: true },
        },
      },
    });

    if (!targetPackage) {
      throw new appError("الباقة المحددة غير موجودة أو تم تعطيلها", 404);
    }

    dbServices = targetPackage.services.map((ps: any) => ps.service);
    servicesToBook = targetPackage.services.map((ps: any) => {
      const sId = ps.service?.id || ps.serviceId;
      const joinId = ps.id;

      const inputItem = Array.isArray(inputServices)
        ? inputServices.find(
            (item: any) =>
              (item.serviceId &&
                (item.serviceId === sId || item.serviceId === joinId)) ||
              (item.id && (item.id === sId || item.id === joinId)),
          )
        : null;

      const resolvedWorker =
        packageWorkers[sId] ||
        (joinId ? packageWorkers[joinId] : null) ||
        inputItem?.workerId ||
        workerId ||
        null;

      return {
        serviceId: sId,
        serviceName: ps.service?.name || "خدمة",
        workerId: resolvedWorker,
        quantity: 1,
        price: Number(ps.service?.price || 0),
        duration: Number(ps.service?.duration || 30),
        hasRest: Boolean(ps.service?.hasRest),
        restDuration: ps.service?.hasRest ? Number(ps.service?.restDuration || 0) : 0,
      };
    });
  } else {
    let rawList: any[] = [];
    if (Array.isArray(inputServices) && inputServices.length > 0) {
      rawList = inputServices;
    } else if (serviceId) {
      rawList = [{ serviceId, workerId, quantity: 1 }];
    } else {
      throw new appError("يرجى تحديد الخدمات المراد حجزها", 400);
    }

    const sIds = rawList
      .map((s) => s.serviceId || s.id)
      .filter((id): id is string => Boolean(id));

    if (sIds.length === 0) {
      throw new appError("يرجى تحديد الخدمات المراد حجزها بشكل صحيح", 400);
    }

    dbServices = await prisma.service.findMany({
      where: { id: { in: sIds }, businessId, isActive: true },
    });

    const sMap = new Map(dbServices.map((s) => [s.id, s]));

    servicesToBook = rawList.map((item) => {
      const resolvedId = item.serviceId || item.id;
      const dbS = sMap.get(resolvedId);
      if (!dbS) {
        throw new appError(
          `الخدمة ذات المعرف ${resolvedId || "غير محدد"} غير متاحة`,
          404,
        );
      }
      return {
        serviceId: dbS.id,
        serviceName: dbS.name,
        workerId: item.workerId || null,
        quantity: item.selectedQuantity || item.quantity || 1,
        price: Number(dbS.price),
        duration: dbS.duration,
        hasRest: Boolean(dbS.hasRest),
        restDuration: dbS.hasRest ? Number(dbS.restDuration || 0) : 0,
      };
    });
  }

  return { targetPackage, servicesToBook, dbServices };
};

/**
 * Step 3: Verify and resolve Gift Card if specified
 */
export const resolveGiftCard = async (
  businessId: string,
  giftCardId?: string | null,
) => {
  if (!giftCardId) return null;

  const card = await prisma.giftCard.findFirst({
    where: { id: giftCardId, businessId },
  });

  if (!card) {
    throw new appError("بطاقة الهدية غير موجودة", 404);
  }
  if (card.status !== "confirmed" || card.isUsed) {
    throw new appError("بطاقة الهدية غير مؤكدة أو تم استهلاكها مسبقاً", 400);
  }

  return card;
};

export const preparePublicGiftCardRedemption = (params: {
  card: GiftCard;
  businessId: string;
  recipientPhone: string;
  country?: string | null;
  serviceIndexes: number[];
  servicesToBook: ResolvedBookingItem[];
}) => {
  const {
    card,
    businessId,
    recipientPhone,
    country,
    serviceIndexes,
    servicesToBook,
  } = params;

  if (card.businessId !== businessId) {
    throw new appError("Gift card does not belong to this business", 404);
  }
  if (card.status !== "confirmed" || card.isUsed) {
    throw new appError("Gift card is not available for redemption", 400);
  }
  if (
    normalizePhoneForCountry(card.recipientPhone, country) !==
    normalizePhoneForCountry(recipientPhone, country)
  ) {
    throw new appError("Gift card recipient phone does not match", 403);
  }

  const rawMeta = card.includedServices;
  const meta: Prisma.JsonObject =
    rawMeta && typeof rawMeta === "object" && !Array.isArray(rawMeta)
      ? (rawMeta as Prisma.JsonObject)
      : Array.isArray(rawMeta)
        ? { services: rawMeta }
        : {};
  const cardServices: unknown[] = Array.isArray(meta.services)
    ? meta.services
    : [];
  const previous = Array.isArray(meta.usedServiceIndexes)
    ? meta.usedServiceIndexes.filter(
        (index): index is number =>
          typeof index === "number" && Number.isInteger(index) && index >= 0,
      )
    : [];
  const indexes = [...serviceIndexes].sort((a, b) => a - b);

  if (
    indexes.length === 0 ||
    indexes.some(
      (index, position) =>
        !Number.isSafeInteger(index) ||
        index < 0 ||
        (position > 0 && index === indexes[position - 1]),
    )
  ) {
    throw new appError("Select valid gift card services", 400);
  }

  if (cardServices.length === 0) {
    if (previous.includes(0)) {
      throw new appError("Gift card is not available for redemption", 400);
    }
    return {
      coversServices: false,
      isFullyUsed: true,
      updatedIncludedServices: {
        ...meta,
        usedServiceIndexes: [0],
      } as Prisma.InputJsonValue,
    };
  }

  const alreadyUsed = previous.filter((index) => index < cardServices.length);
  if (
    indexes.some(
      (index) => index >= cardServices.length || alreadyUsed.includes(index),
    )
  ) {
    throw new appError("One or more gift card services are unavailable", 400);
  }

  const selectedIds = indexes.map((index) => {
    const service = cardServices[index];
    if (typeof service === "string") return service;
    if (!service || typeof service !== "object" || Array.isArray(service)) return "";
    const item = service as Prisma.JsonObject;
    const id = item.serviceId || item.id;
    return typeof id === "string" ? id : "";
  });
  const bookedIds = servicesToBook.flatMap((service) =>
    Array.from({ length: service.quantity }, () => service.serviceId),
  );
  if (
    selectedIds.some((id) => !id) ||
    selectedIds.length !== bookedIds.length ||
    selectedIds.some((id, index) => id !== bookedIds[index])
  ) {
    throw new appError("Booking services do not match the gift card", 400);
  }

  const usedServiceIndexes = Array.from(
    new Set([...alreadyUsed, ...indexes]),
  ).sort((a, b) => a - b);
  return {
    coversServices: true,
    isFullyUsed: usedServiceIndexes.length >= cardServices.length,
    updatedIncludedServices: {
      ...meta,
      usedServiceIndexes,
    } as Prisma.InputJsonValue,
  };
};

export const resolvePublicGiftCard = async (params: {
  businessId: string;
  giftCardId: string;
  recipientPhone: string;
  country?: string | null;
  serviceIndexes: number[];
  servicesToBook: ResolvedBookingItem[];
}) => {
  const card = await prisma.giftCard.findFirst({
    where: { id: params.giftCardId, businessId: params.businessId },
  });
  if (!card) {
    throw new appError("Gift card not found", 404);
  }

  const redemption = preparePublicGiftCardRedemption({
    card,
    businessId: params.businessId,
    recipientPhone: params.recipientPhone,
    country: params.country,
    serviceIndexes: params.serviceIndexes,
    servicesToBook: params.servicesToBook,
  });

  return { card, redemption };
};

/**
 * Step 4: Atomic Execution of the Booking Transaction
 */
export const executeBookingTransaction = async (params: {
  businessId: string;
  client: any;
  date: string;
  time: string;
  totalDuration: number;
  finalPrice: number;
  originalTotal: number;
  discountAmount: number;
  source: string;
  notes?: string | null;
  promoCode?: string | null;
  appliedOfferId?: string | null;
  targetPackage?: any | null;
  verifiedGiftCard?: any | null;
  publicGiftCardRedemption?: {
    updatedIncludedServices: Prisma.InputJsonValue;
    isFullyUsed: boolean;
  };
  servicesToBook: ResolvedBookingItem[];
}) => {
  const {
    businessId,
    client,
    date,
    time,
    totalDuration,
    finalPrice,
    originalTotal,
    discountAmount,
    source,
    notes,
    promoCode,
    appliedOfferId,
    targetPackage,
    verifiedGiftCard,
    publicGiftCardRedemption,
    servicesToBook,
  } = params;

  return prisma.$transaction(async (tx) => {
    // 1. Create Appointment Record
    const app = await tx.appointment.create({
      data: {
        businessId,
        clientId: client.id,
        clientName: client.name,
        clientPhone: client.phone,
        date,
        time,
        duration: totalDuration,
        price: new Prisma.Decimal(finalPrice),
        originalPrice: new Prisma.Decimal(originalTotal),
        discount: new Prisma.Decimal(discountAmount),
        status: "pending",
        source: source as BookingSource,
        notes: notes || null,
        quantity: 1,
        promoCode: promoCode ? promoCode.trim().toUpperCase() : null,
        offerId: appliedOfferId,
        giftCardId: verifiedGiftCard ? verifiedGiftCard.id : null,
      },
    });

    // 2. Create Appointment Services
    await tx.appointmentService.createMany({
      data: servicesToBook.map((s) => ({
        appointmentId: app.id,
        serviceId: s.serviceId,
        workerId: s.workerId || null,
        serviceName: s.serviceName,
        price: new Prisma.Decimal(s.price),
        duration: s.duration,
        quantity: s.quantity,
      })),
    });

    // 3. Create Public Booked Slot for real-time schedule conflict prevention
    const workerIds: string[] = Array.from(
      new Set(
        servicesToBook
          .map((s) => s.workerId)
          .filter((id): id is string => Boolean(id)),
      ),
    );

    await tx.publicBookedSlot.create({
      data: {
        businessId,
        appointmentId: app.id,
        date,
        time,
        duration: totalDuration,
        serviceId: servicesToBook[0]?.serviceId || null,
        status: "pending",
        source: source as BookingSource,
        workerIds: workerIds as Prisma.InputJsonValue,
        services: servicesToBook as unknown as Prisma.InputJsonValue,
      },
    });

    // 4. Mark Gift Card as used if consumed
    if (verifiedGiftCard) {
      const isFullyUsed = publicGiftCardRedemption?.isFullyUsed ?? true;
      const updateResult = await tx.giftCard.updateMany({
        where: {
          id: verifiedGiftCard.id,
          businessId,
          status: "confirmed",
          isUsed: false,
          updatedAt: verifiedGiftCard.updatedAt,
        },
        data: {
          status: isFullyUsed ? "used" : "confirmed",
          isUsed: isFullyUsed,
          usedAt: isFullyUsed ? new Date() : null,
          ...(publicGiftCardRedemption
            ? {
                includedServices: publicGiftCardRedemption.updatedIncludedServices,
              }
            : {}),
        },
      });
      if (updateResult.count !== 1) {
        throw new appError("Gift card was already redeemed", 409);
      }
    }

    // 5. Increment Booking Counters
    if (targetPackage) {
      await tx.package.update({
        where: { id: targetPackage.id },
        data: { totalBookingCount: { increment: 1 } },
      });
    }
    for (const s of servicesToBook) {
      await tx.service.update({
        where: { id: s.serviceId },
        data: { totalBookingCount: { increment: s.quantity } },
      });
    }

    return tx.appointment.findUnique({
      where: { id: app.id },
      include: {
        services: {
          include: {
            service: true,
            worker: true,
          },
        },
        client: true,
        publicSlot: true,
      },
    });
  });
};

/**
 * Step 5: Socket.IO notification helper
 */
export const notifyOwnerOfNewBooking = async (
  businessId: string,
  formattedAppointment: any,
) => {
  try {
    const io = getIo();
    const businessOwner = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true, name: true },
    });

    const clientName =
      formattedAppointment?.client?.name ||
      formattedAppointment?.clientName ||
      "عميلة جديدة";

    const servicesList = Array.isArray(formattedAppointment?.services)
      ? formattedAppointment.services
      : [];

    const serviceNames =
      servicesList
        .map((s: any) => s.serviceName || s.service?.name || s.name)
        .filter(Boolean)
        .join(" + ") || "خدمة موعد";

    const workerNames = Array.from(
      new Set(
        servicesList
          .map((s: any) => s.worker?.name || s.workerName)
          .filter(Boolean),
      ),
    ).join("، ");

    const priceNum = Number(formattedAppointment?.price || 0);
    const amountStr = priceNum > 0 ? `${priceNum}` : null;
    const dateStr = formattedAppointment?.date || "";
    const timeStr = formattedAppointment?.time || "";
    const notificationTimeStr = `${dateStr} الساعة ${timeStr}`.trim();

    // 1. Create DB notification record
    const notification = await prisma.notification.create({
      data: {
        businessId,
        title: `حجز جديد: ${clientName}`,
        clientName,
        amount: amountStr,
        time: notificationTimeStr || null,
        icon: "🌸",
        type: "appointment",
      },
    });

    // 2. Real-time emit to business and owner rooms
    const targetRooms = new Set<string>();
    if (businessId) targetRooms.add(`join:${businessId}`);
    if (businessOwner?.ownerId) targetRooms.add(`join:${businessOwner.ownerId}`);

    const realtimePayload = {
      ...notification,
      uid: businessOwner?.ownerId || businessId,
      appointmentId: formattedAppointment?.id,
      clientName,
      serviceNames,
      workerNames: workerNames || null,
      date: dateStr,
      time: timeStr,
      price: priceNum,
    };

    for (const room of targetRooms) {
      io.to(room).emit("appointment:created", formattedAppointment);
      io.to(room).emit("notification:new", realtimePayload);
    }
  } catch (err) {
    // Non-blocking notification
  }
};
