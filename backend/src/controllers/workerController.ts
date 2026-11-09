import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import { UserRole } from "@prisma/client";
import appError from "../utils/appError";

const formatWorker = (worker: any) => {
  const serviceList = worker.specializations?.map((s: any) => s.service) || [];
  const serviceIds = worker.specializations?.map((s: any) => s.serviceId) || [];
  return {
    ...worker,
    name_en: worker.nameEn,
    services: serviceList,
    specializations: serviceIds,
  };
};

// @route   GET /api/workers
// @desc    Get all workers for current business
export const getAllWorkers = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const workers = await prisma.worker.findMany({
    where: { businessId },
    include: {
      specializations: {
        include: {
          service: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  res.status(200).json({
    status: "success",
    results: workers.length,
    data: workers.map(formatWorker),
  });
};

// @route   GET /api/workers/:id
// @desc    Get worker by ID
export const getWorkerById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { id } = req.params as { id: string };

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("Worker ID is required", 400));
  }

  const worker = await prisma.worker.findFirst({
    where: { id, businessId },
    include: {
      specializations: {
        include: {
          service: true,
        },
      },
    },
  });

  if (!worker) {
    return next(new appError("Worker not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: formatWorker(worker),
  });
};

// @route   POST /api/workers
// @desc    Create a new worker
export const createWorker = async (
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
    name_en,
    nameEn,
    phone,
    photo,
    isActive,
    workingDays,
    specializations,
  } = req.body;

  const createdWorker = await prisma.$transaction(async (tx) => {
    const newWorker = await tx.worker.create({
      data: {
        businessId,
        name,
        nameEn: name_en || nameEn || null,
        phone: phone || null,
        photo: photo || null,
        isActive: isActive !== undefined ? isActive : true,
        workingDays: workingDays || null,
      },
    });

    if (Array.isArray(specializations) && specializations.length > 0) {
      await tx.workerSpecialization.createMany({
        data: specializations.map((serviceId: string) => ({
          workerId: newWorker.id,
          serviceId,
        })),
        skipDuplicates: true,
      });
    }

    return await tx.worker.findUnique({
      where: { id: newWorker.id },
      include: {
        specializations: {
          include: { service: true },
        },
      },
    });
  });

  res.status(201).json({
    status: "success",
    data: formatWorker(createdWorker),
  });
};

// @route   PUT /api/workers/:id
// @desc    Update worker
export const updateWorker = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { id } = req.params as { id: string };

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("Worker ID is required", 400));
  }

  const existing = await prisma.worker.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Worker not found", 404));
  }

  const {
    name,
    name_en,
    nameEn,
    phone,
    photo,
    isActive,
    workingDays,
    specializations,
  } = req.body;

  const updatedWorker = await prisma.$transaction(async (tx) => {
    await tx.worker.update({
      where: { id },
      data: {
        name: name !== undefined ? name : undefined,
        nameEn:
          name_en !== undefined
            ? name_en
            : nameEn !== undefined
              ? nameEn
              : undefined,
        phone: phone !== undefined ? phone : undefined,
        photo: photo !== undefined ? photo : undefined,
        isActive: isActive !== undefined ? isActive : undefined,
        workingDays: workingDays !== undefined ? workingDays : undefined,
      },
    });

    if (Array.isArray(specializations)) {
      await tx.workerSpecialization.deleteMany({
        where: { workerId: id },
      });
      if (specializations.length > 0) {
        await tx.workerSpecialization.createMany({
          data: specializations.map((serviceId: string) => ({
            workerId: id,
            serviceId,
          })),
          skipDuplicates: true,
        });
      }
    }

    return await tx.worker.findUnique({
      where: { id },
      include: {
        specializations: {
          include: { service: true },
        },
      },
    });
  });

  res.status(200).json({
    status: "success",
    data: formatWorker(updatedWorker),
  });
};

// @route   DELETE /api/workers/:id
// @desc    Delete worker
export const deleteWorker = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const user = req.user;
  const { id } = req.params as { id: string };

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("Worker ID is required", 400));
  }

  if (user?.role !== UserRole.admin || user?.businessId !== businessId) {
    return next(new appError("You are not authorized to delete workers", 403));
  }

  const existing = await prisma.worker.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Worker not found", 404));
  }

  await prisma.worker.delete({
    where: { id },
  });

  res.status(200).json({
    status: "success",
    message: "Worker deleted successfully",
  });
};

// @route   PATCH /api/workers/:id/toggle
// @desc    Toggle worker active status
export const toggleWorkerActive = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { id } = req.params as { id: string };

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("Worker ID is required", 400));
  }

  const existing = await prisma.worker.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Worker not found", 404));
  }

  const updated = await prisma.worker.update({
    where: { id },
    data: { isActive: !existing.isActive },
    include: {
      specializations: {
        include: { service: true },
      },
    },
  });

  res.status(200).json({
    status: "success",
    data: formatWorker(updated),
  });
};
