import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { normalizePhoneNumber, extractPhoneCore } from "../utils/phoneUtils";
import { withBookingLock } from "../utils/distributedLock";
import {
  getAvailableSlots,
  getAvailableWorkers,
  validateBookingConstraints,
  padTime,
} from "../services/availabilityService";
import { calculateBookingPrice } from "../services/pricingService";
import { getIo } from "../lib/socketio";
import { Prisma, AppointmentStatus, BookingSource } from "@prisma/client";

// Format appointment for frontend backward compatibility
const formatAppointment = (app: any) => {
  return {
    ...app,
    price: Number(app.price),
    originalPrice: app.originalPrice ? Number(app.originalPrice) : null,
    discount: app.discount ? Number(app.discount) : 0,
    services: app.services
      ? app.services.map((as: any) => ({
          ...as,
          price: Number(as.price),
          service: as.service || null,
          worker: as.worker || null,
        }))
      : [],
  };
};

// @route   GET /api/v1/appointment/available-slots
// @desc    Stage 1: Get available booking time slots for a date & service(s)
export const getAvailableSlotsController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { date, serviceIds, packageId } = req.query as {
    date: string;
    serviceIds?: string | string[];
    packageId?: string;
  };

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

  res.status(200).json({
    status: "success",
    data: result,
  });
};

// @route   GET /api/v1/appointment/available-workers
// @desc    Stage 2: Get available, specialized workers for a service & time slot
export const getAvailableWorkersController = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { date, time, serviceId, duration } = req.query as {
    date: string;
    time: string;
    serviceId: string;
    duration?: string;
  };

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

// @route   POST /api/v1/appointment
// @desc    Stage 4: Unified Booking Endpoint (Normal, Package, Gift Card) with Redis Lock
export const createAppointment = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    date,
    time,
    clientName,
    clientPhone,
    notes,
    source = "dashboard",
    bookingType = "normal",
    serviceId,
    workerId,
    services: inputServices,
    packageId,
    packageWorkers = {},
    giftCardId,
    promoCode,
    applyKidsDiscount = false,
  } = req.body;

  const formattedTime = padTime(time);

  // Execute entire booking sequence inside a distributed Redis lock on date + time
  const appointmentResult = await withBookingLock(
    businessId,
    date,
    formattedTime,
    async () => {
      // 1. Resolve and link client (smart matching by core phone number)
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

      // 2. Resolve booking mode: Normal, Package, or Gift Card
      let servicesToBook: Array<{
        serviceId: string;
        workerId?: string | null;
        quantity: number;
        serviceName: string;
        price: number;
        duration: number;
      }> = [];

      let verifiedGiftCard: any = null;
      let targetPackage: any = null;

      if (bookingType === "package" || packageId) {
        // Mode 2: Package booking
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

        servicesToBook = targetPackage.services.map((ps: any) => ({
          serviceId: ps.service.id,
          serviceName: ps.service.name,
          workerId: packageWorkers[ps.service.id] || workerId || null,
          quantity: 1,
          price: Number(ps.service.price),
          duration: ps.service.duration,
        }));
      } else {
        // Mode 1: Normal booking (or Mode 3 with services)
        let rawList: any[] = [];
        if (Array.isArray(inputServices) && inputServices.length > 0) {
          rawList = inputServices;
        } else if (serviceId) {
          rawList = [{ serviceId, workerId, quantity: 1 }];
        } else {
          throw new appError("يرجى تحديد الخدمات المراد حجزها", 400);
        }

        const sIds = rawList.map((s) => s.serviceId);
        const dbServices = await prisma.service.findMany({
          where: { id: { in: sIds }, businessId, isActive: true },
        });

        const sMap = new Map(dbServices.map((s) => [s.id, s]));

        servicesToBook = rawList.map((item) => {
          const dbS = sMap.get(item.serviceId);
          if (!dbS) {
            throw new appError(
              `الخدمة ذات المعرف ${item.serviceId} غير متاحة`,
              404,
            );
          }
          return {
            serviceId: dbS.id,
            serviceName: dbS.name,
            workerId: item.workerId || null,
            quantity: item.quantity || 1,
            price: Number(dbS.price),
            duration: dbS.duration,
          };
        });
      }

      // Check Gift Card if provided
      if (bookingType === "gift_card" || giftCardId) {
        verifiedGiftCard = await prisma.giftCard.findFirst({
          where: { id: giftCardId, businessId },
        });

        if (!verifiedGiftCard) {
          throw new appError("بطاقة الهدية غير موجودة", 404);
        }
        if (verifiedGiftCard.status !== "confirmed" || verifiedGiftCard.isUsed) {
          throw new appError(
            "بطاقة الهدية غير مؤكدة أو تم استهلاكها مسبقاً",
            400,
          );
        }
      }

      // 3. Validate complete scheduling & worker constraints
      const validationResult = await validateBookingConstraints({
        businessId,
        date,
        time: formattedTime,
        servicesWithWorkers: servicesToBook,
      });

      // 4. Calculate Pricing & Discounts via Pricing Engine
      let originalTotal = 0;
      let finalPrice = 0;
      let discountAmount = 0;
      let appliedOfferId: string | null = null;

      if (targetPackage) {
        originalTotal = Number(targetPackage.originalPrice || targetPackage.price);
        const packagePrice = Number(targetPackage.price);

        const pricing = await calculateBookingPrice({
          businessId,
          packageId: targetPackage.id,
          date,
          originalPrice: packagePrice,
          promoCode,
          clientId: client.id,
          phone: clientPhone,
          applyKidsDiscount,
        });

        finalPrice = pricing.finalPrice;
        discountAmount = Math.max(0, originalTotal - finalPrice);
        appliedOfferId = pricing.appliedOffer?.id || null;
      } else {
        originalTotal = servicesToBook.reduce(
          (sum, s) => sum + s.price * s.quantity,
          0,
        );

        const primaryService = servicesToBook[0];
        const pricing = await calculateBookingPrice({
          businessId,
          serviceId: primaryService.serviceId,
          date,
          originalPrice: originalTotal,
          promoCode,
          clientId: client.id,
          phone: clientPhone,
          applyKidsDiscount,
        });

        finalPrice = pricing.finalPrice;
        discountAmount = pricing.discountAmount;
        appliedOfferId = pricing.appliedOffer?.id || null;
      }

      // If Gift Card used, deduct card amount
      if (verifiedGiftCard) {
        const giftAmount = Number(verifiedGiftCard.amount);
        const giftDeduction = Math.min(finalPrice, giftAmount);
        finalPrice = Math.max(0, finalPrice - giftDeduction);
        discountAmount += giftDeduction;
      }

      // 5. Atomic Transaction: Save Appointment + Services + Public Slot + Updates
      const savedAppointment = await prisma.$transaction(async (tx) => {
        // a. Create Appointment
        const app = await tx.appointment.create({
          data: {
            businessId,
            clientId: client.id,
            clientName,
            clientPhone,
            date,
            time: formattedTime,
            duration: validationResult.totalDuration,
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

        // b. Create Appointment Services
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

        // c. Create Public Booked Slot for instant synchronization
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
            time: formattedTime,
            duration: validationResult.totalDuration,
            serviceId: servicesToBook[0]?.serviceId || null,
            status: "pending",
            source: source as BookingSource,
            workerIds: workerIds as Prisma.InputJsonValue,
            services: servicesToBook as unknown as Prisma.InputJsonValue,
          },
        });

        // d. If Gift Card was applied, mark it as used
        if (verifiedGiftCard) {
          await tx.giftCard.update({
            where: { id: verifiedGiftCard.id },
            data: {
              status: "used",
              isUsed: true,
              usedAt: new Date(),
            },
          });
        }

        // e. Increment total booking count on service/package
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

      // 6. Real-time Notification via Socket.IO
      try {
        const io = getIo();
        const businessOwner = await prisma.business.findUnique({
          where: { id: businessId },
          select: { ownerId: true },
        });
        if (businessOwner?.ownerId) {
          io.to(`join: ${businessOwner.ownerId}`).emit(
            "appointment:created",
            formatAppointment(savedAppointment),
          );
        }
      } catch (socketErr) {
        // Non-blocking socket failure
      }

      return savedAppointment;
    },
  );

  res.status(201).json({
    status: "success",
    message: "تم إنشاء الموعد بنجاح",
    data: formatAppointment(appointmentResult),
  });
};

// @route   GET /api/v1/appointment
// @desc    Get all appointments with date range, search, and pagination
export const getAllAppointments = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    date,
    startDate,
    endDate,
    status,
    search,
    page = "1",
    limit = "50",
  } = req.query;

  const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
  const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
  const skip = (pageNum - 1) * take;

  const whereClause: Prisma.AppointmentWhereInput = { businessId };

  if (date && typeof date === "string") {
    whereClause.date = date;
  } else if (startDate && endDate) {
    whereClause.date = {
      gte: startDate as string,
      lte: endDate as string,
    };
  }

  if (status && typeof status === "string" && status !== "all") {
    whereClause.status = status as AppointmentStatus;
  }

  if (search && typeof search === "string" && search.trim()) {
    const term = search.trim();
    whereClause.OR = [
      { clientName: { contains: term, mode: "insensitive" } },
      { clientPhone: { contains: term } },
    ];
  }

  const [totalCount, appointments] = await Promise.all([
    prisma.appointment.count({ where: whereClause }),
    prisma.appointment.findMany({
      where: whereClause,
      include: {
        services: {
          include: {
            service: true,
            worker: true,
          },
        },
        client: true,
      },
      orderBy: [{ date: "desc" }, { time: "desc" }],
      skip,
      take,
    }),
  ]);

  res.status(200).json({
    status: "success",
    results: appointments.length,
    total: totalCount,
    page: pageNum,
    totalPages: Math.ceil(totalCount / take),
    data: appointments.map(formatAppointment),
  });
};

// @route   GET /api/v1/appointment/:id
// @desc    Get single appointment by ID
export const getAppointmentById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const appointment = await prisma.appointment.findFirst({
    where: { id, businessId },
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

  if (!appointment) {
    return next(new appError("الموعد غير موجود", 404));
  }

  res.status(200).json({
    status: "success",
    data: formatAppointment(appointment),
  });
};

// @route   PATCH /api/v1/appointment/:id/status
// @desc    Update appointment status and synchronize public slot + client stats
export const updateAppointmentStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;
  const { status } = req.body as { status: AppointmentStatus };

  const existing = await prisma.appointment.findFirst({
    where: { id, businessId },
    include: { client: true },
  });

  if (!existing) {
    return next(new appError("الموعد غير موجود", 404));
  }

  const previousStatus = existing.status;

  const updatedAppointment = await prisma.$transaction(async (tx) => {
    // 1. Update Appointment Status
    const app = await tx.appointment.update({
      where: { id },
      data: { status },
      include: {
        services: {
          include: {
            service: true,
            worker: true,
          },
        },
        client: true,
      },
    });

    // 2. Synchronize Public Booked Slot
    await tx.publicBookedSlot.updateMany({
      where: { appointmentId: id },
      data: { status },
    });

    // 3. Update Client Stats if status changed to 'completed'
    if (status === "completed" && previousStatus !== "completed" && existing.clientId) {
      await tx.client.update({
        where: { id: existing.clientId },
        data: {
          visitCount: { increment: 1 },
          totalSpent: { increment: app.price },
          lastVisit: new Date(),
        },
      });
    }

    return app;
  });

  // Emit Socket.IO Event
  try {
    const io = getIo();
    const businessOwner = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true },
    });
    if (businessOwner?.ownerId) {
      io.to(`join: ${businessOwner.ownerId}`).emit(
        "appointment:status-updated",
        formatAppointment(updatedAppointment),
      );
    }
  } catch (socketErr) {
    // Non-blocking socket error
  }

  res.status(200).json({
    status: "success",
    message: `تم تحديث حالة الموعد إلى ${status}`,
    data: formatAppointment(updatedAppointment),
  });
};

// @route   DELETE /api/v1/appointment/:id
// @desc    Delete appointment and release public slot
export const deleteAppointment = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const existing = await prisma.appointment.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("الموعد غير موجود", 404));
  }

  await prisma.appointment.delete({
    where: { id },
  });

  // Emit Real-time delete
  try {
    const io = getIo();
    const businessOwner = await prisma.business.findUnique({
      where: { id: businessId },
      select: { ownerId: true },
    });
    if (businessOwner?.ownerId) {
      io.to(`join: ${businessOwner.ownerId}`).emit("appointment:deleted", {
        id,
      });
    }
  } catch (socketErr) {
    // Non-blocking
  }

  res.status(200).json({
    status: "success",
    message: "تم حذف الموعد وتحرير التوقيت بنجاح",
  });
};
