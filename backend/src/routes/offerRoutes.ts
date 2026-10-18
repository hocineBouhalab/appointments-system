import { Router } from "express";
import {
  getAllOffers,
  getOfferById,
  createOffer,
  updateOffer,
  deleteOffer,
  toggleOffer,
  calculateDiscount,
} from "../controllers/offerController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  createOfferSchema,
  updateOfferSchema,
  checkOfferSchema,
} from "../validations/offerValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

// Pricing & Discount Engine Endpoint (Must be before /:id)
router.get(
  "/calculate-discount",
  validate(checkOfferSchema),
  asyncHandler(calculateDiscount),
);

// Offer List & Create
router
  .route("/")
  .get(asyncHandler(getAllOffers))
  .post(validate(createOfferSchema), asyncHandler(createOffer));

// Single Offer Operations
router
  .route("/:id")
  .get(asyncHandler(getOfferById))
  .patch(validate(updateOfferSchema), asyncHandler(updateOffer))
  .delete(asyncHandler(deleteOffer));

// Fast Active/Inactive Toggle
router.patch("/:id/toggle", asyncHandler(toggleOffer));

export default router;
