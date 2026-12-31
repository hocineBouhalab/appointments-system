import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { Prisma, UserRole } from "@prisma/client";

// Helper to format package output with frontend-compatible aliases
const formatPackage = (pkg: any) => {
  const services = pkg.services
    ? pkg.services.map((ps: any) => ps.service || ps)
    : [];
  const storedOriginalPrice = Number(pkg.originalPrice || 0);
  const originalPrice =
    storedOriginalPrice > 0
      ? storedOriginalPrice
      : services.reduce(
          (sum: number, service: any) => sum + Number(service.price || 0),
          0,
        );

  return {
    ...pkg,
    name_ar: pkg.nameAr || pkg.name,
    description_ar: pkg.descriptionAr || pkg.description || "",
    packagePrice: Number(pkg.price),
    totalOriginalPrice: originalPrice,
    originalPrice,
    totalDuration: Number(pkg.duration || services.reduce(
      (sum: number, service: any) => sum + Number(service.duration || 0),
      0,
    )),
    services,
  };
};

// Helper to extract service IDs from flexible input formats
const extractServiceIds = (body: any): string[] => {
  if (Array.isArray(body.serviceIds) && body.serviceIds.length > 0) {
    return body.serviceIds;
  }
  if (Array.isArray(body.services) && body.services.length > 0) {
    return body.services
      .map((s: any) => (typeof s === "string" ? s : s?.id))
      .filter(Boolean);
  }
  return [];
};

// @route   GET /api/v1/package
// @desc    Get all packages for business
export const getAllPackages = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { isActive, search } = req.query;
  const whereClause: Prisma.PackageWhereInput = { businessId };

  if (isActive !== undefined) {
    whereClause.isActive = isActive === "true";
  }

  if (search && typeof search === "string" && search.trim()) {
    const term = search.trim();
    whereClause.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { nameAr: { contains: term, mode: "insensitive" } },
    ];
  }

  const packages = await prisma.package.findMany({
    where: whereClause,
    include: {
      services: {
        include: {
          service: true,
        },
      },
    },
    orderBy: { order: "asc" },
  });

  res.status(200).json({
    status: "success",
    results: packages.length,
    data: packages.map(formatPackage),
  });
};

// @route   GET /api/v1/package/:id
// @desc    Get single package by ID
export const getPackageById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const pkg = await prisma.package.findFirst({
    where: { id, businessId },
    include: {
      services: {
        include: {
          service: true,
        },
      },
    },
  });

  if (!pkg) {
    return next(new appError("Package not found", 404));
  }

  res.status(200).json({
    status: "success",
    data: formatPackage(pkg),
  });
};

// @route   POST /api/v1/package
// @desc    Create new package with services
export const createPackage = async (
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
    packagePrice,
    price,
    totalOriginalPrice,
    originalPrice,
    totalDuration,
    duration,
    isActive = true,
    order = 0,
  } = req.body;

  const targetNameAr = nameAr || name_ar || null;
  const targetDescAr = descriptionAr || description_ar || null;
  const finalPrice = price !== undefined ? price : packagePrice || 0;

  const serviceIds = extractServiceIds(req.body);
  if (serviceIds.length === 0) {
    return next(new appError("Package must contain at least one service", 400));
  }

  // Fetch selected services to verify and compute defaults
  const validServices = await prisma.service.findMany({
    where: {
      id: { in: serviceIds },
      businessId,
    },
  });

  if (validServices.length !== serviceIds.length) {
    return next(
      new appError("One or more services do not belong to this business", 400),
    );
  }

  const computedOriginalPrice =
    originalPrice !== undefined
      ? originalPrice
      : totalOriginalPrice !== undefined
        ? totalOriginalPrice
        : validServices.reduce((sum, s) => sum + Number(s.price), 0);

  const computedDuration =
    duration !== undefined
      ? duration
      : totalDuration !== undefined
        ? totalDuration
        : validServices.reduce((sum, s) => sum + s.duration, 0);

  // Create Package and linked PackageService records in a transaction
  const createdPackage = await prisma.$transaction(async (tx) => {
    const pkg = await tx.package.create({
      data: {
        businessId,
        name,
        nameAr: targetNameAr,
        description: description || null,
        descriptionAr: targetDescAr,
        price: new Prisma.Decimal(finalPrice),
        originalPrice: new Prisma.Decimal(computedOriginalPrice),
        duration: computedDuration,
        isActive,
        order,
      },
    });

    await tx.packageService.createMany({
      data: serviceIds.map((sId) => ({
        packageId: pkg.id,
        serviceId: sId,
      })),
    });

    return tx.package.findUnique({
      where: { id: pkg.id },
      include: {
        services: {
          include: {
            service: true,
          },
        },
      },
    });
  });

  res.status(201).json({
    status: "success",
    message: "Package created successfully",
    data: formatPackage(createdPackage),
  });
};

// @route   PATCH /api/v1/package/:id
// @desc    Update existing package
export const updatePackage = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const existing = await prisma.package.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Package not found", 404));
  }

  const {
    name,
    name_ar,
    nameAr,
    description,
    description_ar,
    descriptionAr,
    packagePrice,
    price,
    totalOriginalPrice,
    originalPrice,
    totalDuration,
    duration,
    isActive,
    order,
  } = req.body;

  const targetNameAr = nameAr !== undefined ? nameAr : name_ar;
  const targetDescAr =
    descriptionAr !== undefined ? descriptionAr : description_ar;
  const finalPrice = price !== undefined ? price : packagePrice;
  const finalOrigPrice =
    originalPrice !== undefined ? originalPrice : totalOriginalPrice;
  const finalDuration = duration !== undefined ? duration : totalDuration;

  const serviceIds = extractServiceIds(req.body);

  const updatedPackage = await prisma.$transaction(async (tx) => {
    // If new serviceIds provided, replace associations
    if (serviceIds.length > 0) {
      const validServices = await tx.service.findMany({
        where: { id: { in: serviceIds }, businessId },
      });

      if (validServices.length !== serviceIds.length) {
        throw new appError("One or more services are invalid", 400);
      }

      await tx.packageService.deleteMany({
        where: { packageId: id },
      });

      await tx.packageService.createMany({
        data: serviceIds.map((sId) => ({
          packageId: id,
          serviceId: sId,
        })),
      });
    }

    const pkg = await tx.package.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(targetNameAr !== undefined && { nameAr: targetNameAr }),
        ...(description !== undefined && { description }),
        ...(targetDescAr !== undefined && { descriptionAr: targetDescAr }),
        ...(finalPrice !== undefined && {
          price: new Prisma.Decimal(finalPrice),
        }),
        ...(finalOrigPrice !== undefined && {
          originalPrice: new Prisma.Decimal(finalOrigPrice),
        }),
        ...(finalDuration !== undefined && { duration: finalDuration }),
        ...(isActive !== undefined && { isActive }),
        ...(order !== undefined && { order }),
      },
      include: {
        services: {
          include: {
            service: true,
          },
        },
      },
    });

    return pkg;
  });

  res.status(200).json({
    status: "success",
    message: "Package updated successfully",
    data: formatPackage(updatedPackage),
  });
};

// @route   DELETE /api/v1/package/:id
// @desc    Delete a package
export const deletePackage = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const user = req.user;
  const id = req.params.id as string;

  if (user?.role !== UserRole.admin || user?.businessId !== businessId) {
    return next(new appError("You are not authorized to delete packages", 403));
  }

  const existing = await prisma.package.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Package not found", 404));
  }

  await prisma.package.delete({
    where: { id },
  });

  res.status(200).json({
    status: "success",
    message: "Package deleted successfully",
  });
};

// @route   PATCH /api/v1/package/:id/toggle
// @desc    Toggle package active status
export const togglePackage = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const existing = await prisma.package.findFirst({
    where: { id, businessId },
  });

  if (!existing) {
    return next(new appError("Package not found", 404));
  }

  const newStatus =
    req.body.isActive !== undefined ? req.body.isActive : !existing.isActive;

  const updated = await prisma.package.update({
    where: { id },
    data: { isActive: newStatus },
  });

  res.status(200).json({
    status: "success",
    message: `Package ${updated.isActive ? "activated" : "deactivated"} successfully`,
    data: updated,
  });
};

// @route   PATCH /api/v1/package/reorder
// @desc    Update packages display order
export const reorderPackages = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { orderedPackages } = req.body;

  await prisma.$transaction(
    orderedPackages.map((item: { id: string; order: number }) =>
      prisma.package.updateMany({
        where: { id: item.id, businessId },
        data: { order: item.order },
      }),
    ),
  );

  res.status(200).json({
    status: "success",
    message: "Packages order updated successfully",
  });
};
