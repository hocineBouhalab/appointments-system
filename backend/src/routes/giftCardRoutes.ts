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

router.post("/", validate(createGiftCardSchema), asyncHandler(createGiftCard));


router.use(protect);

// Lookup unused confirmed card by recipient phone (Must be before /:id)
router.get(
  "/lookup",
  validate(lookupGiftCardSchema),
  asyncHandler(lookupGiftCardByPhone),
);

// List all gift cards
router
  .route("/")
  .get(asyncHandler(getAllGiftCards))

// Single card operations
router
  .route("/:id")
  .get(asyncHandler(getGiftCardById))
  .delete(asyncHandler(deleteGiftCard));

// Status update & redemption
router.patch(
  "/:id/status",
  validate(updateGiftCardStatusSchema),
  asyncHandler(updateGiftCardStatus),
);

router.patch("/:id/redeem", asyncHandler(redeemGiftCard));

export default router;
