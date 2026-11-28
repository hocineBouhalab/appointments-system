import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { enqueueColorizeServicesJob } from "../queues/serviceQueue";

// Helper to format service for frontend compatibility
const formatService = (service: any) => {
  return {
    ...service,
    name_ar: service.nameAr,
    description_ar: service.descriptionAr,
    quantityLabel_ar: service.quantityLabelAr,
    category: service.categoryName || service.category?.categoryName || "",
    workers: service.workerSpecializations?.map((ws: any) => ws.worker) || [],
    workerIds:
      service.workerSpecializations?.map((ws: any) => ws.workerId) || [],
  };
};

// @route   GET /api/services
// @desc    Get all services for current business
export const getAllServices = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const [services, serviceBookingCounts] = await Promise.all([
    prisma.service.findMany({
      where: { businessId },
      include: {
        category: {
          select: { categoryName: true },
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
    }),
    prisma.appointmentService.groupBy({
      by: ["serviceId"],
      where: { appointment: { businessId } },
      _count: { id: true },
    }),
  ]);
  const bookingCountByService = new Map(
    serviceBookingCounts.map((row) => [row.serviceId, row._count.id]),
  );

  res.status(200).json({
    status: "success",
    results: services.length,
    data: services.map((service) =>
      formatService({
        ...service,
        totalBookingCount: bookingCountByService.get(service.id) || 0,
      }),
    ),
  });
};

// @route   GET /api/services/:id
// @desc    Get single service by ID
export const getServiceById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId as string;
  const { id } = req.params;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("No service ID provided", 400));
  }

  const service = await prisma.service.findFirst({
    where: { id: id as string, businessId },
    include: {
      category: true,
      workerSpecializations: {
        include: {
          worker: true,
        },
      },
    },
  });

  if (!service) {
    return next(new appError("Service not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: formatService(service),
  });
};

// @route   POST /api/services
// @desc    Create a new service
export const createService = async (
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
    name_ar,
    nameAr,
    description,
    description_ar,
    descriptionAr,
    price,
    duration,
    color,
    isActive,
    order,
    note,
    categoryId,
    category,
    capacity,
    capacityByDay,
    allowParallel,
    useQuantitySelector,
    quantityLabel,
    quantityLabel_ar,
    quantityLabelAr,
    minQuantity,
    maxQuantity,
    hasRest,
    restDuration,
    hasFixedSlots,
    fixedSlots,
    workerIds,
  } = req.body;

  // Determine category name & ID
  let resolvedCategoryId = categoryId;
  let resolvedCategoryName = category;

  if (category && !categoryId) {
    // Check if category exists by name for this business
    let existingCat = await prisma.category.findFirst({
      where: { businessId, categoryName: category },
    });
    if (!existingCat) {
      existingCat = await prisma.category.create({
        data: { businessId, categoryName: category },
      });
    }
    resolvedCategoryId = existingCat.id;
    resolvedCategoryName = existingCat.categoryName;
  } else if (categoryId && !category) {
    const existingCat = await prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (existingCat) {
      resolvedCategoryName = existingCat.categoryName;
    }
  }

  const createdService = await prisma.$transaction(async (tx) => {
    const newService = await tx.service.create({
      data: {
        businessId,
        name,
        nameAr: name_ar || nameAr || null,
        description: description || null,
        descriptionAr: description_ar || descriptionAr || null,
        price: price || 0,
        duration: duration || 30,
        color: color || "#3b82f6",
        isActive: isActive !== undefined ? isActive : false,
        order: order || 0,
        note: note || null,
        categoryId: resolvedCategoryId || null,
        categoryName: resolvedCategoryName || null,
        capacity: capacity || 1,
        capacityByDay: capacityByDay || null,
        allowParallel: allowParallel || false,
        useQuantitySelector: useQuantitySelector || false,
        quantityLabel: quantityLabel || null,
        quantityLabelAr: quantityLabel_ar || quantityLabelAr || null,
        minQuantity: minQuantity || 1,
        maxQuantity: maxQuantity || 10,
        hasRest: hasRest || false,
        restDuration: restDuration || 0,
        hasFixedSlots: hasFixedSlots || false,
        fixedSlots: fixedSlots || null,
      },
    });

    if (Array.isArray(workerIds) && workerIds.length > 0) {
      await tx.workerSpecialization.createMany({
        data: workerIds.map((wId: string) => ({
          serviceId: newService.id,
          workerId: wId,
        })),
        skipDuplicates: true,
      });
    }

    return await tx.service.findUnique({
      where: { id: newService.id },
      include: {
        category: true,
        workerSpecializations: {
          include: { worker: true },
        },
      },
    });
  });

  res.status(201).json({
    status: "success",
    data: formatService(createdService),
  });
};

// @route   PUT /api/services/:id
// @desc    Update a service
export const updateService = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId as string;
  const { id } = req.params as { id: string };
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("No service ID provided", 400));
  }

  const existing = await prisma.service.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Service not found", 404));
  }

  const {
    name,
    name_ar,
    nameAr,
    description,
    description_ar,
    descriptionAr,
    price,
    duration,
    color,
    isActive,
    order,
    note,
    categoryId,
    category,
    capacity,
    capacityByDay,
    allowParallel,
    useQuantitySelector,
    quantityLabel,
    quantityLabel_ar,
    quantityLabelAr,
    minQuantity,
    maxQuantity,
    hasRest,
    restDuration,
    hasFixedSlots,
    fixedSlots,
    workerIds,
  } = req.body;

  let resolvedCategoryId =
    categoryId !== undefined ? categoryId : existing.categoryId;
  let resolvedCategoryName =
    category !== undefined ? category : existing.categoryName;

  if (category && !categoryId) {
    let existingCat = await prisma.category.findFirst({
      where: { businessId, categoryName: category },
    });
    if (!existingCat) {
      existingCat = await prisma.category.create({
        data: { businessId, categoryName: category },
      });
    }
    resolvedCategoryId = existingCat.id;
    resolvedCategoryName = existingCat.categoryName;
  } else if (categoryId && !category) {
    const existingCat = await prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (existingCat) {
      resolvedCategoryName = existingCat.categoryName;
    } else {
      return next(new appError("Category not found", 404));
    }
  }

  const updatedService = await prisma.$transaction(async (tx) => {
    const updated = await tx.service.update({
      where: { id },
      data: {
        name: name !== undefined ? name : undefined,
        nameAr:
          name_ar !== undefined
            ? name_ar
            : nameAr !== undefined
              ? nameAr
              : undefined,
        description: description !== undefined ? description : undefined,
        descriptionAr:
          description_ar !== undefined
            ? description_ar
            : descriptionAr !== undefined
              ? descriptionAr
              : undefined,
        price: price !== undefined ? price : undefined,
        duration: duration !== undefined ? duration : undefined,
        color: color !== undefined ? color : undefined,
        isActive: isActive !== undefined ? isActive : undefined,
        order: order !== undefined ? order : undefined,
        note: note !== undefined ? note : undefined,
        categoryId: resolvedCategoryId,
        categoryName: resolvedCategoryName,
        capacity: capacity !== undefined ? capacity : undefined,
        capacityByDay: capacityByDay !== undefined ? capacityByDay : undefined,
        allowParallel: allowParallel !== undefined ? allowParallel : undefined,
        useQuantitySelector:
          useQuantitySelector !== undefined ? useQuantitySelector : undefined,
        quantityLabel: quantityLabel !== undefined ? quantityLabel : undefined,
        quantityLabelAr:
          quantityLabel_ar !== undefined
            ? quantityLabel_ar
            : quantityLabelAr !== undefined
              ? quantityLabelAr
              : undefined,
        minQuantity: minQuantity !== undefined ? minQuantity : undefined,
        maxQuantity: maxQuantity !== undefined ? maxQuantity : undefined,
        hasRest: hasRest !== undefined ? hasRest : undefined,
        restDuration: restDuration !== undefined ? restDuration : undefined,
        hasFixedSlots: hasFixedSlots !== undefined ? hasFixedSlots : undefined,
        fixedSlots: fixedSlots !== undefined ? fixedSlots : undefined,
      },
    });

    if (Array.isArray(workerIds)) {
      // Re-assign workers
      await tx.workerSpecialization.deleteMany({
        where: { serviceId: id },
      });
      if (workerIds.length > 0) {
        await tx.workerSpecialization.createMany({
          data: workerIds.map((wId: string) => ({
            serviceId: id,
            workerId: wId,
          })),
          skipDuplicates: true,
        });
      }
    }

    return await tx.service.findUnique({
      where: { id },
      include: {
        category: true,
        workerSpecializations: {
          include: { worker: true },
        },
      },
    });
  });

  res.status(200).json({
    status: "success",
    data: formatService(updatedService),
  });
};

// @route   DELETE /api/services/:id
// @desc    Delete a service
export const deleteService = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId as string;
  const { id } = req.params as { id: string };

  const existing = await prisma.service.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Service not found", 404));
  }

  await prisma.service.delete({
    where: { id },
  });

  res.status(200).json({
    status: "success",
    message: "Service deleted successfully",
  });
};

// @route   PATCH /api/services/reorder
// @desc    Reorder services
export const reorderServices = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { orders } = req.body;

  if (!Array.isArray(orders)) {
    return next(new appError("Orders array is required", 400));
  }

  await prisma.$transaction(
    orders.map((item: { id: string; order: number }) =>
      prisma.service.updateMany({
        where: { id: item.id, businessId },
        data: { order: item.order },
      }),
    ),
  );

  res.status(200).json({
    status: "success",
    message: "Services reordered successfully",
  });
};

// @route   PATCH /api/services/:id/toggle
// @desc    Toggle service active state
export const toggleServiceActive = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId as string;
  const { id } = req.params as { id: string };

  const existing = await prisma.service.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Service not found", 404));
  }

  const updated = await prisma.service.update({
    where: { id },
    data: { isActive: !existing.isActive },
  });

  res.status(200).json({
    status: "success",
    data: formatService(updated),
  });
};

// @route   POST /api/v1/service/colorize-services
// @desc    Dispatch background BullMQ job to assign distinct colors to services
export const triggerColorizeServicesJob = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { all = false, force = true } = req.body || {};

  // If user is admin and explicitly requests all=true, target all businesses
  const targetBusinessId = all && req.user?.role === "admin" ? undefined : businessId;

  const job = await enqueueColorizeServicesJob({
    businessId: targetBusinessId,
    forceOverwrite: Boolean(force),
  });

  res.status(202).json({
    status: "success",
    message: targetBusinessId
      ? "تم إرسال مهمة تلوين خدمات الصالون إلى الخلفية بنجاح"
      : "تم إرسال مهمة تلوين جميع خدمات المنصة إلى الخلفية بنجاح",
    data: {
      jobId: job.id,
      queueName: job.queueName,
      businessId: targetBusinessId || "all",
    },
  });
};

