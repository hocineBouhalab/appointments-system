import { Router } from "express";
import {
  getLoyaltyConfig,
  updateLoyaltyConfig,
  toggleLoyalty,
  addTier,
  updateTier,
  deleteTier,
  updateKidsDiscount,
  updateDiscountApplyMode,
  getClientLoyaltyStatus,
} from "../controllers/loyaltyController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  updateLoyaltyConfigSchema,
  toggleLoyaltySchema,
  addTierSchema,
  updateTierSchema,
  updateKidsDiscountSchema,
  updateDiscountApplyModeSchema,
  checkLoyaltyStatusSchema,
} from "../validations/loyaltyValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

// 1. Client qualification check (must be defined before /tiers/:tierId)
router.get(
  "/status",
  validate(checkLoyaltyStatusSchema),
  asyncHandler(getClientLoyaltyStatus),
);

// 2. Program level config & toggle
router
  .route("/")
  .get(asyncHandler(getLoyaltyConfig))
  .put(validate(updateLoyaltyConfigSchema), asyncHandler(updateLoyaltyConfig));

router.patch(
  "/toggle",
  validate(toggleLoyaltySchema),
  asyncHandler(toggleLoyalty),
);

// 3. Discount rules & modes
router.patch(
  "/kids-discount",
  validate(updateKidsDiscountSchema),
  asyncHandler(updateKidsDiscount),
);

router.patch(
  "/apply-mode",
  validate(updateDiscountApplyModeSchema),
  asyncHandler(updateDiscountApplyMode),
);

// 4. Reward Tiers CRUD
router.post(
  "/tiers",
  validate(addTierSchema),
  asyncHandler(addTier),
);

router
  .route("/tiers/:tierId")
  .patch(validate(updateTierSchema), asyncHandler(updateTier))
  .delete(asyncHandler(deleteTier));

export default router;
