import { Router } from "express";
import {
  getAvailableSlotsController,
  getAvailableWorkersController,
  createAppointment,
  getAllAppointments,
  getAppointmentById,
  updateAppointment,
  updateAppointmentStatus,
  deleteAppointment,
} from "../controllers/appointmentController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  availableSlotsQuerySchema,
  availableWorkersQuerySchema,
  createAppointmentSchema,
  updateAppointmentSchema,
  updateAppointmentStatusSchema,
} from "../validations/appointmentValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

// 1. Stage 1: Get available time slots for selected service(s) / package on a date
router.get(
  "/available-slots",
  validate(availableSlotsQuerySchema),
  asyncHandler(getAvailableSlotsController),
);

// 2. Stage 2: Get available specialized workers for the selected slot time
router.get(
  "/available-workers",
  validate(availableWorkersQuerySchema),
  asyncHandler(getAvailableWorkersController),
);

// 3. Appointment List & Unified Creation (Normal, Package, Gift Card) with Distributed Lock
router
  .route("/")
  .get(asyncHandler(getAllAppointments))
  .post(validate(createAppointmentSchema), asyncHandler(createAppointment));

// 4. Single Appointment Operations
router
  .route("/:id")
  .get(asyncHandler(getAppointmentById))
  .patch(validate(updateAppointmentSchema), asyncHandler(updateAppointment))
  .delete(asyncHandler(deleteAppointment));

// 5. Update Status & Synchronize Public Booked Slot
router.patch(
  "/:id/status",
  validate(updateAppointmentStatusSchema),
  asyncHandler(updateAppointmentStatus),
);

export default router;
