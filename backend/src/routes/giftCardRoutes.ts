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
import { validate } from "../middlewares/zodValidation";
import {
  createGiftCardSchema,
  updateGiftCardStatusSchema,
  lookupGiftCardSchema,
} from "../validations/giftCardValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

// Public routes for gift card creation, lookup, and redemption
router.post("/", validate(createGiftCardSchema), asyncHandler(createGiftCard));

router.get(
  "/lookup",
  validate(lookupGiftCardSchema),
  asyncHandler(lookupGiftCardByPhone),
);

router.patch("/:id/redeem", asyncHandler(redeemGiftCard));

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

export default router;
