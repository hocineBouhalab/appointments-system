import { Router } from "express";
import {
  getPublicBusinessInfo,
  getPublicServices,
  getPublicPackages,
  getPublicWorkers,
  getPublicAvailableSlots,
  getPublicBookedSlots,
  getPublicAvailableWorkers,
  getPublicAdvertisement,
  createPublicBooking,
  getPublicLoyaltyStatus,
  getPublicOffers,
} from "../controllers/publicBookingController";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

// All routes here are PUBLIC (no JWT required)
// Prefixed with /api/v1/public/:businessId

// Business info for the public booking page
router.get("/:businessId/info", asyncHandler(getPublicBusinessInfo));

// Active services list
router.get("/:businessId/services", asyncHandler(getPublicServices));

// Active offers list
router.get("/:businessId/offers", asyncHandler(getPublicOffers));

// Active packages list
router.get("/:businessId/packages", asyncHandler(getPublicPackages));

// Active workers list with specializations
router.get("/:businessId/workers", asyncHandler(getPublicWorkers));

// Available time slots
router.get("/:businessId/available-slots", asyncHandler(getPublicAvailableSlots));

// Booked slots for a date
router.get("/:businessId/booked-slots", asyncHandler(getPublicBookedSlots));

// Available workers for a time slot
router.get("/:businessId/available-workers", asyncHandler(getPublicAvailableWorkers));

// Advertisement banner
router.get("/:businessId/advertisement", asyncHandler(getPublicAdvertisement));

// Client loyalty status for public booking
router.get("/:businessId/loyalty-status", asyncHandler(getPublicLoyaltyStatus));

// Create a public booking
router.post("/:businessId/book", asyncHandler(createPublicBooking));

export default router;
