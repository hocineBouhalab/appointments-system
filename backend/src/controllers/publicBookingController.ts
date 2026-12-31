import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { padTime } from "../utils/timeUtils";
import {
  getAvailableSlots,
  getAvailableWorkers,
  validateBookingConstraints,
} from "../services/availabilityService";
import { calculateBookingPrice } from "../services/pricingService";
import {
  resolveBookingClient,
  resolveBookingItems,
  executeBookingTransaction,
  notifyOwnerOfNewBooking,
  resolvePublicGiftCard,
} from "../services/bookingPipelineService";
import {
  getBusinessLoyaltyConfig,
  findClientByPhoneOrId,
  getClientActualVisits,
  evaluateQualifyingLoyaltyTier,
  getNextLoyaltyTier,
} from "../services/loyaltyService";
import { withBookingLock } from "../utils/distributedLock";
import logger from "../lib/logger";

// @route   GET /api/v1/public/discover
// @desc    Get active public businesses for the marketing page
export const getDiscoverBusinesses = async (
  _req: Request,
  res: Response,
) => {
  const businesses = await prisma.business.findMany({
    where: {
      slug: { not: null },
      name: { not: null },
      showOnLanding: true,
      owner: {
        isActive: true,
        accountStatus: "active",
      },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      address: true,
      brandDescription: true,
      coverImageURL: true,
      logoURL: true,
      googleMapsUrl: true,
      country: true,
      owner: {
        select: {
          photoURL: true,
          displayName: true,
        },
      },
      reviews: {
        select: { rating: true },
        take: 200,
      },
    },
    orderBy: [
      { landingOrder: "asc" },
      { createdAt: "desc" },
    ],
    take: 3,
  });

  const discoverBusinesses = businesses.map((business) => {
    const ratings = business.reviews.map((review) => review.rating);
    const reviewCount = ratings.length;
    const rating =
      reviewCount > 0
        ? Number(
          (ratings.reduce((total, rating) => total + rating, 0) /
            reviewCount).toFixed(1),
        )
        : 0;

    return {
      id: business.id,
      slug: business.slug,
      name: business.name,
      address: business.address || "",
      brandDescription: business.brandDescription || "",
      coverImageURL: business.coverImageURL || null,
      photoURL: business.logoURL || business.owner?.photoURL || null,
      googleMapsUrl: business.googleMapsUrl || "",
      country: business.country || "SA",
      rating,
      reviews: reviewCount,
    };
  });

  res.status(200).json({
    status: "success",
    results: discoverBusinesses.length,
    data: discoverBusinesses,
  });
};
import { ensureBusinessSlug } from "../services/businessSlugService";

// Format appointment for public response (hide sensitive data)
const formatPublicAppointment = (app: any) => ({
  id: app.id,
  date: app.date,
  time: app.time,
  duration: app.duration,
  status: app.status,
  price: Number(app.price),
  services: app.services
    ? app.services.map((as: any) => ({
      serviceName: as.serviceName,
      duration: as.duration,
      price: Number(as.price),
    }))
    : [],
});

const normalizePublicPackage = (pkg: any) => {
  const safeServices = Array.isArray(pkg?.services) ? pkg.services : [];

  return {
    ...pkg,
    id: pkg?.id,
    name: pkg?.name || "",
    name_ar: pkg?.nameAr || pkg?.name_ar || pkg?.name || "",
    description: pkg?.description || "",
    description_ar:
      pkg?.descriptionAr || pkg?.description_ar || pkg?.description || "",
    packagePrice: Number(pkg?.price ?? pkg?.packagePrice ?? 0),
    totalOriginalPrice: Number(
      pkg?.originalPrice ?? pkg?.totalOriginalPrice ?? 0,
    ),
    price: Number(pkg?.price ?? pkg?.packagePrice ?? 0),
    originalPrice: Number(pkg?.originalPrice ?? pkg?.totalOriginalPrice ?? 0),
    totalDuration: Number(pkg?.duration ?? pkg?.totalDuration ?? 0),
    duration: Number(pkg?.duration ?? pkg?.totalDuration ?? 0),
    services: safeServices.map((link: any) => {
      const service = link?.service || link;
      return {
        ...service,
        id: service?.id || link?.serviceId || link?.id,
        name: service?.name || "",
        name_ar: service?.nameAr || service?.name_ar || service?.name || "",
        price: Number(service?.price ?? 0),
        duration: Number(service?.duration ?? 0),
      };
    }),
  };
};

// Helper to resolve business ID whether ID or ownerId is passed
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

// Helper to format service identically to internal services for frontend compatibility
const formatPublicService = (service: any) => ({
  ...service,
  price: Number(service.price),
  name_ar: service.nameAr || service.name_ar || service.name || "",
  description_ar:
    service.descriptionAr ||
    service.description_ar ||
    service.description ||
    "",
  quantityLabel_ar: service.quantityLabelAr || service.quantityLabel_ar || "",
  category: service.categoryName || service.category?.categoryName || "",
  workers: service.workerSpecializations?.map((ws: any) => ws.worker) || [],
  workerIds: service.workerSpecializations?.map((ws: any) => ws.workerId) || [],
});

// @route   GET /api/v1/public/:businessId/info
// @desc    Get public business info (name, logo, working hours, social media)
export const getPublicBusinessInfo = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  await ensureBusinessSlug(businessId);

  const [business, offers, reviewSummary] = await Promise.all([
    prisma.business.findUnique({
      where: { id: businessId },
      select: {
        id: true,
        slug: true,
        name: true,
        address: true,
        brandDescription: true,
        coverImageURL: true,
        logoURL: true,
        googleMapsUrl: true,
        workingHours: true,
        holidays: true,
        socialMedia: true,
        slotInterval: true,
        useWorkerFilter: true,
        promoCodeEnabled: true,
        owner: {
          select: {
            displayName: true,
            photoURL: true,
            currency: true,
            phone: true,
          },
        },
      },
    }),
    prisma.offer.findMany({
      where: { businessId, enabled: true },
      select: {
        id: true,
        name: true,
        discountType: true,
        discountValue: true,
        dayType: true,
        specificDate: true,
        startDate: true,
        endDate: true,
        weeklyDays: true,
        specificDays: true,
        promoCode: true,
        includedServices: true,
        enabled: true,
      },
    }),
    prisma.review.aggregate({
      where: { businessId },
      _avg: { rating: true },
      _count: { _all: true },
    }),
  ]);

  if (!business) {
    return next(new appError("Business not found", 404));
  }

  const photoURL = business.owner?.photoURL || business.logoURL || null;
  const displayName = business.name || business.owner?.displayName || "";

  res.status(200).json({
    status: "success",
    data: {
      ...business,
      photoURL,
      displayName,
      currency: business.owner?.currency || "SAR",
      phone: business.owner?.phone || null,
      offers,
      rating: Number(reviewSummary._avg.rating || 0),
      reviews: reviewSummary._count._all,
    },
  });
};

// @route   GET /api/v1/public/:businessId/offers
// @desc    Get active offers for public booking page
export const getPublicOffers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  const offers = await prisma.offer.findMany({
    where: { businessId, enabled: true },
    select: {
      id: true,
      name: true,
      discountType: true,
      discountValue: true,
      dayType: true,
      specificDate: true,
      startDate: true,
      endDate: true,
      weeklyDays: true,
      specificDays: true,
      promoCode: true,
      includedServices: true,
      enabled: true,
    },
  });

  res.status(200).json({
    status: "success",
    results: offers.length,
    data: offers,
  });
};

// @route   GET /api/v1/public/:businessId/services
// @desc    Get active services for public booking page
export const getPublicServices = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  const services = await prisma.service.findMany({
    where: { businessId, isActive: true },
    include: {
      category: {
        select: {
          categoryName: true,
        },
      },
      workerSpecializations: {
        select: {
          workerId: true,
          worker: {
            select: {
              id: true,
              name: true,
              nameEn: true,
            },
          },
        },
      },
    },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });

  res.status(200).json({
    status: "success",
    results: services.length,
    data: services.map(formatPublicService),
  });
};

// @route   GET /api/v1/public/:businessId/packages
// @desc    Get active packages for public booking page
export const getPublicPackages = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  const packages = await prisma.package.findMany({
    where: { businessId, isActive: true },
    include: {
      services: {
        include: {
          service: {
            select: {
              id: true,
              name: true,
              nameAr: true,
              duration: true,
              color: true,
            },
          },
        },
      },
    },
    orderBy: { order: "asc" },
  });

  res.status(200).json({
    status: "success",
    results: packages.length,
    data: packages.map(normalizePublicPackage),
  });
};

// @route   GET /api/v1/public/:businessId/workers
// @desc    Get active workers with their specializations for public booking page
export const getPublicWorkers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  const workers = await prisma.worker.findMany({
    where: { businessId, isActive: true },
    select: {
      id: true,
      name: true,
      nameEn: true,
      photo: true,
      workingDays: true,
      isActive: true,
      specializations: {
        select: {
          serviceId: true,
        },
      },
    },
  });

  res.status(200).json({
    status: "success",
    results: workers.length,
    data: workers.map((w) => {
      const specIds = w.specializations.map((s) => s.serviceId);
      return {
        id: w.id,
        name: w.name,
        name_en: w.nameEn || w.name,
        nameEn: w.nameEn,
        photo: w.photo,
        workingDays: w.workingDays,
        isActive: true,
        specializations: specIds,
        specializedServices: specIds,
      };
    }),
  });
};

// @route   GET /api/v1/public/:businessId/available-slots
// @desc    Get available time slots for public booking
export const getPublicAvailableSlots = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);
  const { date, serviceIds, packageId, excludeAppointmentId } = req.query as {
    date: string;
    serviceIds?: string | string[];
    packageId?: string;
    excludeAppointmentId?: string;
  };

  if (!date) {
    return next(new appError("date is required", 400));
  }

  const parsedServiceIds: string[] | undefined = Array.isArray(serviceIds)
    ? serviceIds
    : typeof serviceIds === "string"
      ? serviceIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      : undefined;

  const result = await getAvailableSlots({
    businessId,
    date,
    serviceIds: parsedServiceIds,
    packageId,
    excludeAppointmentId: excludeAppointmentId ? String(excludeAppointmentId) : undefined,
  });

  logger.info(
    `Available slots for business ${businessId} on ${date}: ${JSON.stringify(result)}`,
  );

  res.status(200).json({
    status: "success",
    data: result,
  });
};

// @route   GET /api/v1/public/:businessId/available-workers
// @desc    Get available workers for a slot
export const getPublicAvailableWorkers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);
  const { date, time, serviceId, duration } = req.query as {
    date: string;
    time: string;
    serviceId: string;
    duration?: string;
  };

  if (!date || !time || !serviceId) {
    return next(new appError("date, time, and serviceId are required", 400));
  }

  const workers = await getAvailableWorkers({
    businessId,
    date,
    time: padTime(time),
    serviceId,
    duration: duration ? Number(duration) : undefined,
  });

  res.status(200).json({
    status: "success",
    results: workers.length,
    data: workers,
  });
};

// @route   GET /api/v1/public/:businessId/booked-slots
// @desc    Get booked slots for a date (for client-side schedule rendering)
export const getPublicBookedSlots = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);
  const { date } = req.query as { date: string };

  if (!date) {
    return next(new appError("date query parameter is required", 400));
  }

  const slots = await prisma.publicBookedSlot.findMany({
    where: {
      businessId,
      date,
      status: { in: ["pending", "confirmed"] },
    },
    select: {
      id: true,
      time: true,
      duration: true,
      serviceId: true,
      services: true,
      workerIds: true,
      status: true,
    },
  });

  res.status(200).json({
    status: "success",
    results: slots.length,
    data: slots,
  });
};

// @route   GET /api/v1/public/:businessId/advertisement
// @desc    Get advertisement banner for public page
export const getPublicAdvertisement = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  const ad = await prisma.advertisement.findUnique({
    where: { businessId },
  });

  res.status(200).json({
    status: "success",
    data: ad && ad.isEnabled ? ad : null,
  });
};

// @route   POST /api/v1/public/:businessId/book
// @desc    Create a public booking (no authentication required)
export const createPublicBooking = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);

  // Verify business exists
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, country: true, promoCodeEnabled: true },
  });

  if (!business) {
    return next(new appError("Business not found", 404));
  }

  const {
    date,
    time,
    clientName,
    clientPhone,
    notes,
    serviceId,
    workerId,
    services: inputServices,
    packageId,
    packageWorkers = {},
    promoCode,
    giftCardId,
    giftCardServiceIndexes,
  } = req.body;

  if (!clientName || !clientPhone) {
    return next(new appError("اسم العميل ورقم الهاتف مطلوبان", 400));
  }
  if (!date || !time) {
    return next(new appError("التاريخ والوقت مطلوبان", 400));
  }

  const formattedTime = padTime(time);
  const effectivePromoCode = business.promoCodeEnabled ? promoCode : null;

  const appointmentResult = await withBookingLock(
    businessId,
    date,
    formattedTime,
    async () => {
      // 1. Resolve or register client
      const client = await resolveBookingClient({
        businessId,
        clientName,
        clientPhone,
        source: "public",
      });

      // 2. Resolve items to book
      const { targetPackage, servicesToBook, dbServices } =
        await resolveBookingItems({
          businessId,
          serviceId,
          workerId,
          services: inputServices,
          packageId: giftCardId ? undefined : packageId,
          packageWorkers,
        });

      // 3. Validate scheduling constraints
      let verifiedGiftCard: any | null = null;
      let giftCardRedemption: Awaited<
        ReturnType<typeof resolvePublicGiftCard>
      >["redemption"] | null = null;
      if (giftCardId) {
        if (
          !Array.isArray(giftCardServiceIndexes) ||
          giftCardServiceIndexes.length === 0
        ) {
          throw new appError("Select gift card services to redeem", 400);
        }
        const resolvedGiftCard = await resolvePublicGiftCard({
          businessId,
          giftCardId,
          recipientPhone: clientPhone,
          country: business.country,
          serviceIndexes: giftCardServiceIndexes,
          servicesToBook,
        });
        verifiedGiftCard = resolvedGiftCard.card;
        giftCardRedemption = resolvedGiftCard.redemption;
      } else if (
        Array.isArray(giftCardServiceIndexes) &&
        giftCardServiceIndexes.length > 0
      ) {
        throw new appError("Gift card ID is required", 400);
      }

      const validationResult = await validateBookingConstraints({
        businessId,
        date,
        time: formattedTime,
        servicesWithWorkers: servicesToBook,
        preFetchedServices: dbServices,
      });

      // 4. Calculate pricing
      let originalTotal = 0;
      let finalPrice = 0;
      let discountAmount = 0;
      let appliedOfferId: string | null = null;

      if (verifiedGiftCard && giftCardRedemption?.coversServices) {
        originalTotal = servicesToBook.reduce(
          (sum, service) => sum + service.price * service.quantity,
          0,
        );
        finalPrice = 0;
        discountAmount = originalTotal;
      } else if (targetPackage) {
        originalTotal = Number(
          targetPackage.originalPrice || targetPackage.price,
        );
        const pricing = await calculateBookingPrice({
          businessId,
          packageId: targetPackage.id,
          itemName: targetPackage.name,
          date,
          originalPrice: Number(targetPackage.price),
          promoCode: effectivePromoCode,
          clientId: client.id,
          phone: client.phone,
          clientVisitCount: client.visitCount,
        });
        finalPrice = pricing.finalPrice;
        discountAmount = Math.max(0, originalTotal - finalPrice);
        appliedOfferId = pricing.appliedOffer?.id || null;
      } else {
        originalTotal = servicesToBook.reduce(
          (sum, s) => sum + s.price * s.quantity,
          0,
        );

        // Calculate pricing service-by-service for multi-service discounts & loyalty
        let computedFinalPrice = 0;
        let computedDiscountAmount = 0;

        for (const s of servicesToBook) {
          const serviceItemTotal = s.price * s.quantity;
          const servicePricing = await calculateBookingPrice({
            businessId,
            serviceId: s.serviceId,
            itemName: s.serviceName,
            date,
            originalPrice: serviceItemTotal,
            promoCode: effectivePromoCode,
            clientId: client.id,
            phone: client.phone,
            clientVisitCount: client.visitCount,
          });

          computedFinalPrice += servicePricing.finalPrice;
          computedDiscountAmount += servicePricing.discountAmount;
          if (servicePricing.appliedOffer?.id && !appliedOfferId) {
            appliedOfferId = servicePricing.appliedOffer.id;
          }
        }

        finalPrice = Math.round(computedFinalPrice * 100) / 100;
        discountAmount = Math.round(computedDiscountAmount * 100) / 100;
      }

      if (verifiedGiftCard && !giftCardRedemption?.coversServices) {
        const giftDeduction = Math.min(
          finalPrice,
          Number(verifiedGiftCard.amount),
        );
        finalPrice = Math.max(0, finalPrice - giftDeduction);
        discountAmount += giftDeduction;
      }

      // 5. Save atomically
      const savedAppointment = await executeBookingTransaction({
        businessId,
        client,
        date,
        time: formattedTime,
        totalDuration: validationResult.totalDuration,
        finalPrice,
        originalTotal,
        discountAmount,
        source: "public",
        notes,
        promoCode: effectivePromoCode,
        appliedOfferId,
        targetPackage,
        verifiedGiftCard,
        publicGiftCardRedemption: giftCardRedemption
          ? {
              updatedIncludedServices:
                giftCardRedemption.updatedIncludedServices,
              isFullyUsed: giftCardRedemption.isFullyUsed,
            }
          : undefined,
        servicesToBook,
      });

      // 6. Notify business owner (persists DB notification & emits Socket.IO event)
      await notifyOwnerOfNewBooking(businessId, savedAppointment);

      return savedAppointment;
    },
  );

  res.status(201).json({
    status: "success",
    message: "تم الحجز بنجاح",
    data: formatPublicAppointment(appointmentResult),
  });
};

// @route   GET /api/v1/public/:businessId/loyalty-status
// @desc    Check loyalty tier and qualification for public booking page
export const getPublicLoyaltyStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);
  const { phone } = req.query as { phone?: string };

  const config = await getBusinessLoyaltyConfig(businessId);
  if (!config || !config.enabled) {
    return res.status(200).json({
      status: "success",
      data: {
        loyaltyEnabled: false,
        visits: 0,
        currentTier: null,
      },
    });
  }

  const client = await findClientByPhoneOrId(businessId, { phone });
  const visits = client ? await getClientActualVisits(businessId, client) : 0;
  const currentTier = evaluateQualifyingLoyaltyTier(config, visits);
  const { nextTier, visitsNeeded } = getNextLoyaltyTier(config, visits);

  res.status(200).json({
    status: "success",
    data: {
      loyaltyEnabled: true,
      visits,
      currentTier,
      nextTier,
      visitsNeeded,
      kidsDiscount: config.kidsDiscount || null,
    },
  });
};

// @route   GET /api/v1/public/:businessId/reviews
export const getPublicReviews = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = await resolveBusinessId(req.params.businessId as string);
  const [summary, reviews] = await Promise.all([
    prisma.review.aggregate({
      where: { businessId },
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.review.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        client: { select: { name: true } },
        worker: { select: { id: true, name: true, nameEn: true } },
      },
    }),
  ]);

  res.status(200).json({
    status: "success",
    data: {
      rating: Number(summary._avg.rating || 0),
      count: summary._count._all,
      reviews: reviews.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
        clientName: review.client.name,
        workerName: review.worker?.nameEn || review.worker?.name || null,
      })),
    },
  });
};

// @route   GET /api/v1/public/:businessId/eligible-review
export const getEligibleReview = async (
  req: Request,
  res: Response,
) => {
  const businessId = await resolveBusinessId(req.params.businessId as string);
  const phone = String(req.query.phone || "").trim();
  if (!phone) {
    return res.status(200).json({
      status: "success",
      data: { eligible: false, appointment: null, workers: [] },
    });
  }

  const client = await findClientByPhoneOrId(businessId, { phone });
  if (!client) {
    return res.status(200).json({
      status: "success",
      data: { eligible: false, appointment: null, workers: [] },
    });
  }

  const appointment = await prisma.appointment.findFirst({
    where: {
      businessId,
      clientId: client.id,
      status: { in: ["confirmed", "completed"] },
      review: null,
    },
    orderBy: [{ date: "desc" }, { time: "desc" }, { createdAt: "desc" }],
    include: {
      services: {
        include: {
          worker: { select: { id: true, name: true, nameEn: true } },
        },
      },
    },
  });

  if (!appointment) {
    return res.status(200).json({
      status: "success",
      data: { eligible: false, appointment: null, workers: [] },
    });
  }

  const workers = appointment.services
    .map((item) => item.worker)
    .filter((worker, index, all) => worker && all.findIndex((candidate) => candidate?.id === worker.id) === index);

  return res.status(200).json({
    status: "success",
    data: {
      eligible: true,
      appointment: {
        id: appointment.id,
        date: appointment.date,
        time: appointment.time,
      },
      workers: workers.map((worker) => ({
        id: worker!.id,
        name: worker!.name,
        nameEn: worker!.nameEn,
      })),
    },
  });
};

// @route   POST /api/v1/public/:businessId/reviews
export const createPublicReview = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = await resolveBusinessId(req.params.businessId as string);
  const { appointmentId, phone, rating, comment, workerId } = req.body;

  const client = await findClientByPhoneOrId(businessId, { phone });
  if (!client) {
    return next(new appError("No eligible client found for this phone number", 400));
  }

  const appointment = await prisma.appointment.findFirst({
    where: {
      id: appointmentId,
      businessId,
      clientId: client.id,
      status: { in: ["confirmed", "completed"] },
      review: null,
    },
    include: {
      services: { select: { workerId: true } },
    },
  });
  if (!appointment) {
    return next(new appError("Appointment is not eligible for review", 400));
  }

  if (workerId) {
    const workerBelongsToAppointment = appointment.services.some(
      (item) => item.workerId === workerId,
    );
    if (!workerBelongsToAppointment) {
      return next(new appError("Selected worker is not associated with this appointment", 400));
    }
  }

  const review = await prisma.review.create({
    data: {
      businessId,
      clientId: client.id,
      appointmentId: appointment.id,
      workerId: workerId || null,
      rating,
      comment: comment?.trim() || null,
    },
  });

  const summary = await prisma.review.aggregate({
    where: { businessId },
    _avg: { rating: true },
    _count: { _all: true },
  });

  return res.status(201).json({
    status: "success",
    data: {
      review: {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
      },
      rating: Number(summary._avg.rating || 0),
      count: summary._count._all,
    },
  });
};

/**
 * Preview booking price including discounts, offers, promo codes, and loyalty tier
 * POST /api/v1/public/:businessId/price-preview
 */
export const getPublicPricePreview = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const rawBusinessId = req.params.businessId as string;
  const businessId = await resolveBusinessId(rawBusinessId);
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true, promoCodeEnabled: true },
  });

  if (!business) {
    return next(new appError("Business not found", 404));
  }

  const {
    date = new Date().toISOString().split("T")[0],
    serviceId,
    packageId,
    services: inputServices,
    clientPhone,
    promoCode,
  } = req.body;

  const effectivePromoCode = business.promoCodeEnabled ? promoCode : null;

  // 1. Resolve client if phone is provided (read-only lookup for visits/loyalty)
  let existingClient: any = null;
  let clientVisits = 0;
  if (clientPhone) {
    existingClient = await findClientByPhoneOrId(businessId, { phone: clientPhone });
    if (existingClient) {
      clientVisits = await getClientActualVisits(businessId, existingClient);
    }
  }

  // 2. Resolve items to price
  const { targetPackage, servicesToBook } = await resolveBookingItems({
    businessId,
    serviceId,
    services: inputServices,
    packageId,
  });

  let originalTotal = 0;
  let finalPrice = 0;
  let discountAmount = 0;
  let appliedOffer: any = null;
  let appliedTier: any = null;
  const breakdown: any[] = [];

  if (targetPackage) {
    originalTotal = Number(targetPackage.originalPrice || targetPackage.price);
    const pricing = await calculateBookingPrice({
      businessId,
      packageId: targetPackage.id,
      itemName: targetPackage.name,
      date,
      originalPrice: Number(targetPackage.price),
      promoCode: effectivePromoCode,
      clientId: existingClient?.id || null,
      phone: existingClient?.phone || clientPhone || null,
      clientVisitCount: clientVisits,
    });

    finalPrice = pricing.finalPrice;
    discountAmount = Math.max(0, originalTotal - finalPrice);
    appliedOffer = pricing.appliedOffer;
    appliedTier = pricing.appliedTier;

    breakdown.push({
      name: targetPackage.name,
      type: "package",
      id: targetPackage.id,
      originalPrice: originalTotal,
      finalPrice,
      discountAmount,
      discountSource: pricing.discountSource,
    });
  } else {
    originalTotal = servicesToBook.reduce(
      (sum, s) => sum + s.price * s.quantity,
      0,
    );

    let computedFinalPrice = 0;
    let computedDiscountAmount = 0;

    for (const s of servicesToBook) {
      const itemTotal = s.price * s.quantity;
      const pricing = await calculateBookingPrice({
        businessId,
        serviceId: s.serviceId,
        itemName: s.serviceName,
        date,
        originalPrice: itemTotal,
        promoCode: effectivePromoCode,
        clientId: existingClient?.id || null,
        phone: existingClient?.phone || clientPhone || null,
        clientVisitCount: clientVisits,
      });

      computedFinalPrice += pricing.finalPrice;
      computedDiscountAmount += pricing.discountAmount;
      if (pricing.appliedOffer && !appliedOffer) {
        appliedOffer = pricing.appliedOffer;
      }
      if (pricing.appliedTier && !appliedTier) {
        appliedTier = pricing.appliedTier;
      }

      breakdown.push({
        name: s.serviceName,
        type: "service",
        id: s.serviceId,
        quantity: s.quantity,
        originalPrice: itemTotal,
        finalPrice: pricing.finalPrice,
        discountAmount: pricing.discountAmount,
        discountSource: pricing.discountSource,
      });
    }

    finalPrice = Math.round(computedFinalPrice * 100) / 100;
    discountAmount = Math.round(computedDiscountAmount * 100) / 100;
  }

  res.status(200).json({
    status: "success",
    data: {
      originalTotal,
      finalPrice,
      discountAmount,
      appliedOffer,
      appliedTier,
      breakdown,
    },
  });
};

