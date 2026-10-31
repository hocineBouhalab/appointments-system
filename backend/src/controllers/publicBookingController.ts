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
} from "../services/bookingPipelineService";
import {
  getBusinessLoyaltyConfig,
  findClientByPhoneOrId,
  evaluateQualifyingLoyaltyTier,
  getNextLoyaltyTier,
} from "../services/loyaltyService";
import { withBookingLock } from "../utils/distributedLock";
import logger from "../lib/logger";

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
    description_ar: pkg?.descriptionAr || pkg?.description_ar || pkg?.description || "",
    packagePrice: Number(pkg?.price ?? pkg?.packagePrice ?? 0),
    totalOriginalPrice: Number(pkg?.originalPrice ?? pkg?.totalOriginalPrice ?? 0),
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

// @route   GET /api/v1/public/:businessId/info
// @desc    Get public business info (name, logo, working hours, social media)
export const getPublicBusinessInfo = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.params.businessId as string;

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      id: true,
      name: true,
      brandDescription: true,
      coverImageURL: true,
      logoURL: true,
      workingHours: true,
      holidays: true,
      socialMedia: true,
      slotInterval: true,
      useWorkerFilter: true,
    },
  });

  if (!business) {
    return next(new appError("Business not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: business,
  });
};

// @route   GET /api/v1/public/:businessId/services
// @desc    Get active services for public booking page
export const getPublicServices = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.params.businessId as string;

  const services = await prisma.service.findMany({
    where: { businessId, isActive: true },
    select: {
      id: true,
      name: true,
      nameAr: true,
      description: true,
      descriptionAr: true,
      price: true,
      duration: true,
      color: true,
      hasRest: true,
      restDuration: true,
      categoryId: true,
      categoryName: true,
    },
    orderBy: { order: "asc" },
  });

  res.status(200).json({
    status: "success",
    results: services.length,
    data: services.map((s) => ({ ...s, price: Number(s.price) })),
  });
};

// @route   GET /api/v1/public/:businessId/packages
// @desc    Get active packages for public booking page
export const getPublicPackages = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.params.businessId as string;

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
  const businessId = req.params.businessId as string;

  const workers = await prisma.worker.findMany({
    where: { businessId, isActive: true },
    select: {
      id: true,
      name: true,
      nameEn: true,
      photo: true,
      workingDays: true,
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
    data: workers.map((w) => ({
      ...w,
      specializedServices: w.specializations.map((s) => s.serviceId),
    })),
  });
};

// @route   GET /api/v1/public/:businessId/available-slots
// @desc    Get available time slots for public booking
export const getPublicAvailableSlots = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.params.businessId as string;
  const { date, serviceIds, packageId } = req.query as {
    date: string;
    serviceIds?: string | string[];
    packageId?: string;
  };

  if (!date) {
    return next(new appError("date is required", 400));
  }

  const parsedServiceIds: string[] | undefined = Array.isArray(serviceIds)
    ? serviceIds
    : typeof serviceIds === "string"
      ? serviceIds.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;

  const result = await getAvailableSlots({
    businessId,
    date,
    serviceIds: parsedServiceIds,
    packageId,
  });

  logger.info(`Available slots for business ${businessId} on ${date}: ${JSON.stringify(result)}`);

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
  const businessId = req.params.businessId as string;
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
  const businessId = req.params.businessId as string;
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
  const businessId = req.params.businessId as string;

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
  const businessId = req.params.businessId as string;

  // Verify business exists
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { id: true },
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
  } = req.body;

  if (!clientName || !clientPhone) {
    return next(new appError("اسم العميل ورقم الهاتف مطلوبان", 400));
  }
  if (!date || !time) {
    return next(new appError("التاريخ والوقت مطلوبان", 400));
  }

  const formattedTime = padTime(time);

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
          packageId,
          packageWorkers,
        });

      // 3. Validate scheduling constraints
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

      if (targetPackage) {
        originalTotal = Number(targetPackage.originalPrice || targetPackage.price);
        const pricing = await calculateBookingPrice({
          businessId,
          packageId: targetPackage.id,
          itemName: targetPackage.name,
          date,
          originalPrice: Number(targetPackage.price),
          promoCode,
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
            promoCode,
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
        promoCode,
        appliedOfferId,
        targetPackage,
        servicesToBook,
      });

      // 6. Notify business owner (persists DB notification & emits Socket.IO event)
      await notifyOwnerOfNewBooking(
        businessId,
        savedAppointment,
      );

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
  const businessId = req.params.businessId as string;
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
  const visits = client ? client.visitCount : 0;
  const currentTier = evaluateQualifyingLoyaltyTier(config, visits);
  const { nextTier, visitsNeeded } = getNextLoyaltyTier(config, visits);

  res.status(200).json({
    status: "success",
    data: {
      loyaltyEnabled: true,
      visits,
      totalSpent: client?.totalSpent || 0,
      currentTier,
      nextTier,
      visitsNeeded,
      kidsDiscount: config.kidsDiscount || null,
    },
  });
};
