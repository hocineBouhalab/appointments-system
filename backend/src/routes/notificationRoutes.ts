import { Router } from "express";
import {
  getAllNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  clearAllNotifications,
} from "../controllers/notificationController";
import { protect } from "../middlewares/protect";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

// GET all notifications (with pagination & unread filter)
router.get("/", asyncHandler(getAllNotifications));

// Mark ALL as read (must be before /:id to avoid route conflict)
router.patch("/read-all", asyncHandler(markAllAsRead));

// Clear ALL notifications
router.delete("/clear", asyncHandler(clearAllNotifications));

// Mark single notification as read
router.patch("/:id/read", asyncHandler(markAsRead));

// Delete single notification
router.delete("/:id", asyncHandler(deleteNotification));

export default router;
