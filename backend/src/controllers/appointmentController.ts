import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { withBookingLock } from "../utils/distributedLock";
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
  resolveGiftCard,
  executeBookingTransaction,
  notifyOwnerOfNewBooking,
} from "../services/bookingPipelineService";
import { getIo } from "../lib/socketio";
import { Prisma, AppointmentStatus } from "@prisma/client";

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
        workerName: as.worker?.name || as.workerName || null,
        serviceId: as.serviceId || as.service?.id || as.id,
        name: as.service?.name || as.serviceName || "",
        name_ar: as.service?.nameAr || as.service?.name_ar || as.serviceName || "",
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

  const { date, serviceIds, packageId, excludeAppointmentId } = req.query as {
    date: string;
    serviceIds?: string | string[];
    packageId?: string;
    excludeAppointmentId?: string;
  };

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

  const businessSettings = await prisma.business.findUnique({
    where: { id: businessId },
    select: { promoCodeEnabled: true },
  });
  const effectivePromoCode =
    businessSettings?.promoCodeEnabled === false ? null : promoCode;

  // Execute entire booking sequence inside a distributed Redis lock on date + time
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
        source,
      });

      // 2. Resolve items to book (Services or Package)
      const { targetPackage, servicesToBook, dbServices } =
        await resolveBookingItems({
          businessId,
          bookingType,
          serviceId,
          workerId,
          services: inputServices,
          packageId,
          packageWorkers,
        });

      // 3. Resolve Gift Card if provided
      const verifiedGiftCard = await resolveGiftCard(businessId, giftCardId);

      // 4. Validate Scheduling Constraints (pass preFetchedServices to avoid duplicate DB query)
      const validationResult = await validateBookingConstraints({
        businessId,
        date,
        time: formattedTime,
        servicesWithWorkers: servicesToBook,
        preFetchedServices: dbServices,
      });

      // 5. Calculate Pricing & Discounts (pass client visits & pre-fetched items to avoid duplicate DB query)
      let originalTotal = 0;
      let finalPrice = 0;
      let discountAmount = 0;
      let appliedOfferId: string | null = null;

      if (targetPackage) {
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
          clientVisitCount: client.visitCount,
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

        // Calculate pricing service-by-service to support multi-service loyalty, offers, and discounts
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
            clientVisitCount: client.visitCount,
            applyKidsDiscount,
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

      // Deduct Gift Card balance if applied
      if (verifiedGiftCard) {
        const giftAmount = Number(verifiedGiftCard.amount);
        const giftDeduction = Math.min(finalPrice, giftAmount);
        finalPrice = Math.max(0, finalPrice - giftDeduction);
        discountAmount += giftDeduction;
      }

      // 6. Atomic Transaction: Save Appointment + Services + Public Slot + Updates
      const savedAppointment = await executeBookingTransaction({
        businessId,
        client,
        date,
        time: formattedTime,
        totalDuration: validationResult.totalDuration,
        finalPrice,
        originalTotal,
        discountAmount,
        source,
        notes,
        promoCode: effectivePromoCode,
        appliedOfferId,
        targetPackage,
        verifiedGiftCard,
        servicesToBook,
      });

      // 7. Real-time Notification via Socket.IO
      await notifyOwnerOfNewBooking(
        businessId,
        formatAppointment(savedAppointment),
      );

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
          select: {
            id: true,
            appointmentId: true,
            serviceId: true,
            workerId: true,
            serviceName: true,
            price: true,
            duration: true,
            quantity: true,
            service: {
              select: {
                id: true,
                name: true,
                nameAr: true,
              },
            },
            worker: {
              select: {
                id: true,
                name: true,
                nameEn: true,
              },
            },
          },
        },
        client: {
          select: {
            id: true,
            name: true,
            phone: true,
          },
        },
        publicSlot: {
          select: {
            services: true,
          },
        },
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

// @route   PATCH /api/v1/appointment/:id
// @desc    Update appointment details
export const updateAppointment = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId as string;
  const id = req.params.id as string;
  const {
    date,
    time,
    clientName,
    clientPhone,
    notes,
    status,
    services,
    workerId,
    applyKidsDiscount,
  } = req.body;

  const existing = await prisma.appointment.findFirst({
    where: { id, businessId },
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

  if (!existing) {
    return next(new appError("الموعد غير موجود", 404));
  }

  const newDate = date || existing.date;
  const newTime = time ? padTime(time) : existing.time;
  const dateOrTimeChanged =
    (date && date !== existing.date) ||
    (time && padTime(time) !== existing.time);
  const servicesOrWorkerChanged =
    (Array.isArray(services) && services.length > 0) || workerId !== undefined;

  // Resolve client info
  const targetClientName = clientName || existing.clientName;
  const targetClientPhone = clientPhone || existing.clientPhone;
  const client = await resolveBookingClient({
    businessId,
    clientName: targetClientName,
    clientPhone: targetClientPhone,
    source: existing.source || "admin_panel",
  });

  // Reconstruct inputServices fallback from existing services if not provided
  const inputServices =
    Array.isArray(services) && services.length > 0
      ? services
      : existing.services.map((s) => ({
        serviceId: s.serviceId,
        workerId: workerId !== undefined ? workerId : s.workerId,
        quantity: s.quantity,
      }));

  const { targetPackage, servicesToBook, dbServices } =
    await resolveBookingItems({
      businessId,
      bookingType: "normal",
      services: inputServices,
      workerId: workerId,
    });

  let validationResult: any = null;
  let finalPrice = Number(existing.price);
  let originalTotal = Number(existing.originalPrice || existing.price);
  let discountAmount = Number(existing.discount || 0);
  let appliedOfferId = existing.offerId;

  // Validate constraints and recalculate pricing if date, time, services, or workers changed
  if (dateOrTimeChanged || servicesOrWorkerChanged) {
    validationResult = await validateBookingConstraints({
      businessId,
      date: newDate,
      time: newTime,
      servicesWithWorkers: servicesToBook,
      preFetchedServices: dbServices,
      excludeAppointmentId: id,
    });

    originalTotal = servicesToBook.reduce(
      (sum, s) => sum + s.price * s.quantity,
      0,
    );

    let computedFinalPrice = 0;
    let computedDiscountAmount = 0;
    appliedOfferId = null;

    for (const s of servicesToBook) {
      const serviceItemTotal = s.price * s.quantity;
      const servicePricing = await calculateBookingPrice({
        businessId,
        serviceId: s.serviceId,
        itemName: s.serviceName,
        date: newDate,
        originalPrice: serviceItemTotal,
        promoCode: existing.promoCode,
        clientVisitCount: client.visitCount,
        applyKidsDiscount: Boolean(applyKidsDiscount),
      });

      computedFinalPrice += servicePricing.finalPrice;
      computedDiscountAmount += servicePricing.discountAmount;
      if (servicePricing.appliedOffer?.id && !appliedOfferId) {
        appliedOfferId = servicePricing.appliedOffer.id;
      }
    }

    finalPrice = Math.round(computedFinalPrice * 100) / 100;
    discountAmount = Math.round(computedDiscountAmount * 100) / 100;

    // Check Gift Card balance if applied
    const verifiedGiftCard = await resolveGiftCard(
      businessId,
      existing.giftCardId,
    );
    if (verifiedGiftCard) {
      const giftAmount = Number(verifiedGiftCard.amount);
      const giftDeduction = Math.min(finalPrice, giftAmount);
      finalPrice = Math.max(0, finalPrice - giftDeduction);
      discountAmount += giftDeduction;
    }
  }

  const executeUpdate = async () => {
    return prisma.$transaction(async (tx) => {
      // 1. Update Appointment Record
      await tx.appointment.update({
        where: { id },
        data: {
          ...(date && { date: newDate }),
          ...(time && { time: newTime }),
          clientName: client.name,
          clientPhone: client.phone,
          ...(notes !== undefined && { notes }),
          ...(status && { status: status as AppointmentStatus }),
          ...(dateOrTimeChanged || servicesOrWorkerChanged
            ? {
              price: new Prisma.Decimal(finalPrice),
              originalPrice: new Prisma.Decimal(originalTotal),
              discount: new Prisma.Decimal(discountAmount),
              duration: validationResult?.totalDuration || existing.duration,
              offerId: appliedOfferId,
            }
            : {}),
        },
      });

      // 2. Update AppointmentServices if services or workers changed
      if (servicesOrWorkerChanged || dateOrTimeChanged) {
        await tx.appointmentService.deleteMany({
          where: { appointmentId: id },
        });

        await tx.appointmentService.createMany({
          data: servicesToBook.map((s) => ({
            appointmentId: id,
            serviceId: s.serviceId,
            workerId: s.workerId || null,
            serviceName: s.serviceName,
            price: new Prisma.Decimal(s.price),
            duration: s.duration,
            quantity: s.quantity,
          })),
        });
      }

      // 3. Synchronize PublicBookedSlot
      const workerIds: string[] = Array.from(
        new Set(
          servicesToBook
            .map((s) => s.workerId)
            .filter((wid): wid is string => Boolean(wid)),
        ),
      );

      await tx.publicBookedSlot.updateMany({
        where: { appointmentId: id },
        data: {
          ...(date && { date: newDate }),
          ...(time && { time: newTime }),
          ...(status && { status: status as AppointmentStatus }),
          ...(dateOrTimeChanged || servicesOrWorkerChanged
            ? {
              duration: validationResult?.totalDuration || existing.duration,
              workerIds: workerIds as Prisma.InputJsonValue,
              services: servicesToBook as unknown as Prisma.InputJsonValue,
            }
            : {}),
        },
      });

      return tx.appointment.findUnique({
        where: { id },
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

  let appointmentResult: any = null;
  if (dateOrTimeChanged) {
    appointmentResult = await withBookingLock(
      businessId,
      newDate,
      newTime,
      executeUpdate,
    );
  } else {
    appointmentResult = await executeUpdate();
  }

  if (!appointmentResult) {
    return next(new appError("حدث خطأ أثناء تحديث الموعد", 500));
  }

  res.status(200).json({
    status: "success",
    message: "تم تحديث الموعد بنجاح",
    data: formatAppointment(appointmentResult),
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
    // let isQualifed = false;
    // const clientApp = await tx.appointment.findMany({
    //   where: {
    //     id: existing.clientId as string,
    //     status: "completed",
    //     date: existing.date,
    //   },
    // });

    // if (clientApp.length === 0) {
    //   isQualifed = true;
    // }

    if (existing) {
      if (
        status === "completed" &&
        previousStatus !== "completed" &&
        existing.clientId
      ) {
        const otherCompletedOnSameDay = await tx.appointment.findFirst({
          where: {
            businessId,
            clientId: existing.clientId,
            date: existing.date,
            status: "completed",
            id: { not: id },
          },
        });

        await tx.client.update({
          where: { id: existing.clientId },
          data: {
            ...(!otherCompletedOnSameDay && { visitCount: { increment: 1 } }),
            totalSpent: { increment: app.price },
            lastVisit: new Date(),
          },
        });
      }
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
    const targetRooms = new Set<string>();
    if (businessId) targetRooms.add(`join:${businessId}`);
    if (businessOwner?.ownerId)
      targetRooms.add(`join:${businessOwner.ownerId}`);

    for (const room of targetRooms) {
      io.to(room).emit(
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
    const targetRooms = new Set<string>();
    if (businessId) targetRooms.add(`join:${businessId}`);
    if (businessOwner?.ownerId)
      targetRooms.add(`join:${businessOwner.ownerId}`);

    for (const room of targetRooms) {
      io.to(room).emit("appointment:deleted", {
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
