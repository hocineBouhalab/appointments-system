import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { Prisma } from "@prisma/client";

// @route   GET /api/v1/notification
// @desc    Get all notifications for the business (with pagination)
export const getAllNotifications = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const {
    page = "1",
    limit = "30",
    unreadOnly,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
  const take = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 30));
  const skip = (pageNum - 1) * take;

  const whereClause: Prisma.NotificationWhereInput = { businessId };

  if (unreadOnly === "true") {
    whereClause.isRead = false;
  }

  const [totalCount, notifications, unreadCount] = await Promise.all([
    prisma.notification.count({ where: whereClause }),
    prisma.notification.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip,
      take,
    }),
    prisma.notification.count({
      where: { businessId, isRead: false },
    }),
  ]);

  res.status(200).json({
    status: "success",
    results: notifications.length,
    total: totalCount,
    unreadCount,
    page: pageNum,
    totalPages: Math.ceil(totalCount / take),
    data: notifications,
  });
};

// @route   PATCH /api/v1/notification/:id/read
// @desc    Mark a single notification as read
export const markAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const notification = await prisma.notification.findFirst({
    where: { id, businessId },
  });

  if (!notification) {
    return next(new appError("الإشعار غير موجود", 404));
  }

  const updated = await prisma.notification.update({
    where: { id },
    data: { isRead: true },
  });

  res.status(200).json({
    status: "success",
    data: updated,
  });
};

// @route   PATCH /api/v1/notification/read-all
// @desc    Mark all notifications as read for this business
export const markAllAsRead = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const result = await prisma.notification.updateMany({
    where: { businessId, isRead: false },
    data: { isRead: true },
  });

  res.status(200).json({
    status: "success",
    message: `تم تعليم ${result.count} إشعار كمقروء`,
    updatedCount: result.count,
  });
};

// @route   DELETE /api/v1/notification/:id
// @desc    Delete a single notification
export const deleteNotification = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  const id = req.params.id as string;

  const notification = await prisma.notification.findFirst({
    where: { id, businessId },
  });

  if (!notification) {
    return next(new appError("الإشعار غير موجود", 404));
  }

  await prisma.notification.delete({ where: { id } });

  res.status(200).json({
    status: "success",
    message: "تم حذف الإشعار بنجاح",
  });
};

// @route   DELETE /api/v1/notification/clear
// @desc    Delete all notifications for this business
export const clearAllNotifications = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const result = await prisma.notification.deleteMany({
    where: { businessId },
  });

  res.status(200).json({
    status: "success",
    message: `تم حذف ${result.count} إشعار`,
    deletedCount: result.count,
  });
};

// Helper: Create a notification (used internally by other modules)
export const createNotification = async (params: {
  businessId: string;
  title: string;
  clientName?: string;
  amount?: string;
  time?: string;
  icon?: string;
  type?: string;
}) => {
  return prisma.notification.create({
    data: {
      businessId: params.businessId,
      title: params.title,
      clientName: params.clientName || null,
      amount: params.amount || null,
      time: params.time || null,
      icon: params.icon || "📌",
      type: params.type || "general",
    },
  });
};
