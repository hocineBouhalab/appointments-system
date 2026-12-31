import { Router } from "express";
import {
  getAllGiftCards,
  getGiftCardById,
  createGiftCard,
  updateGiftCardStatus,
  redeemGiftCard,
  lookupGiftCardByPhone,
  deleteGiftCard,
} from "../controllers/giftCardController";
import { protect } from "../middlewares/protect";
import { publicGiftCardLimiter } from "../middlewares/rateLimiter";
import { validate } from "../middlewares/zodValidation";
import {
  createGiftCardSchema,
  updateGiftCardStatusSchema,
  lookupGiftCardSchema,
} from "../validations/giftCardValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

// Public routes for gift card creation and lookup
router.post(
  "/",
  publicGiftCardLimiter,
  validate(createGiftCardSchema),
  asyncHandler(createGiftCard),
);

router.get(
  "/lookup",
  publicGiftCardLimiter,
  validate(lookupGiftCardSchema),
  asyncHandler(lookupGiftCardByPhone),
);

// Protected admin routes below
router.use(protect);

// List all gift cards
router
  .route("/")
  .get(asyncHandler(getAllGiftCards));

// Single card operations
router
  .route("/:id")
  .get(asyncHandler(getGiftCardById))
  .delete(asyncHandler(deleteGiftCard));

// Status update
router.patch(
  "/:id/status",
  validate(updateGiftCardStatusSchema),
  asyncHandler(updateGiftCardStatus),
);

router.patch("/:id/redeem", asyncHandler(redeemGiftCard));

export default router;
