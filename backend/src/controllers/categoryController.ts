import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { getIo } from "../lib/socketio";

// @route   GET /api/categories
// @desc    Get all categories for business
export const getAllCategories = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const categories = await prisma.category.findMany({
    where: { businessId },
    include: {
      _count: {
        select: { services: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  res.status(200).json({
    status: "success",
    results: categories.length,
    data: categories,
  });
};

// @route   POST /api/categories
// @desc    Create a new category
export const createCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { categoryName } = req.body;
  if (!categoryName || !categoryName.trim()) {
    return next(new appError("Category name is required", 400));
  }

  const trimmed = categoryName.trim();

  // Check if exists
  const existing = await prisma.category.findFirst({
    where: { businessId, categoryName: trimmed },
  });

  if (existing) {
    return res.status(200).json({
      status: "success",
      data: existing,
    });
  }

  const category = await prisma.category.create({
    data: {
      businessId,
      categoryName: trimmed,
    },
  });

  try {
    const io = getIo();
    const targetRooms = new Set<string>();
    if (businessId) targetRooms.add(`join:${businessId}`);

    for (const room of targetRooms) {
      io.to(room).emit("category:created", category);
    }
  } catch (error) {
    console.log(error);
  }

  res.status(201).json({
    status: "success",
    data: category,
  });
};

// @route   PUT /api/categories/:id
// @desc    Update category
export const updateCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { id } = req.params;
  const { categoryName } = req.body;

  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  if (!id) {
    return next(new appError("Category ID is required", 400));
  }

  if (!categoryName || !categoryName.trim()) {
    return next(new appError("Category name is required", 400));
  }

  const existing = await prisma.category.findFirst({
    where: { id: id as string, businessId: businessId as string },
  });

  if (!existing) {
    return next(new appError("Category not found", 404));
  }

  const updated = await prisma.category.update({
    where: { id: id as string },
    data: { categoryName: categoryName.trim() },
  });

  try {
    const io = getIo();
    const targetRooms = new Set<string>();
    if (businessId) targetRooms.add(`join:${businessId}`);

    for (const room of targetRooms) {
      io.to(room).emit("category:updated", updated);
    }
  } catch (error) {
    console.log(error);
  }

  res.status(200).json({
    status: "success",
    data: updated,
  });
};

// @route   DELETE /api/categories/:id
// @desc    Delete category
export const deleteCategory = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const { id } = req.params;

  const existing = await prisma.category.findFirst({
    where: { id: id as string, businessId: businessId as string },
  });

  if (!existing) {
    return next(new appError("Category not found", 404));
  }

  await prisma.category.delete({
    where: { id: id as string },
  });

  try {
    const io = getIo();
    const targetRooms = new Set<string>();
    if (businessId) targetRooms.add(`join:${businessId}`);

    for (const room of targetRooms) {
      io.to(room).emit("category:deleted", id);
    }
  } catch (error) {
    console.log(error);
  }

  res.status(200).json({
    status: "success",
    message: "Category deleted successfully",
  });
};
