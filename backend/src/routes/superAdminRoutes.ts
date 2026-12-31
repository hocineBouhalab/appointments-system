import { Router } from "express";
import {
  getPlatformAccountDetails,
  getPlatformAccounts,
  getPlatformAuditLog,
  getPlatformOverview,
  updatePlatformAccountStatus,
  updatePlatformLandingVisibility,
  updatePlatformSubscription,
} from "../controllers/superAdminController";
import { protect, restrictTo } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  accountLandingSchema,
  accountStatusSchema,
  accountSubscriptionSchema,
  accountsQuerySchema,
  auditQuerySchema,
  businessIdParamsSchema,
} from "../validations/superAdminValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect, restrictTo("superAdmin"));

router.get("/overview", asyncHandler(getPlatformOverview));
router.get(
  "/accounts",
  validate(accountsQuerySchema),
  asyncHandler(getPlatformAccounts),
);
router.get(
  "/accounts/:businessId",
  validate(businessIdParamsSchema),
  asyncHandler(getPlatformAccountDetails),
);
router.patch(
  "/accounts/:businessId/status",
  validate(accountStatusSchema),
  asyncHandler(updatePlatformAccountStatus),
);
router.patch(
  "/accounts/:businessId/subscription",
  validate(accountSubscriptionSchema),
  asyncHandler(updatePlatformSubscription),
);
router.patch(
  "/accounts/:businessId/landing",
  validate(accountLandingSchema),
  asyncHandler(updatePlatformLandingVisibility),
);
router.get(
  "/audit",
  validate(auditQuerySchema),
  asyncHandler(getPlatformAuditLog),
);

export default router;
