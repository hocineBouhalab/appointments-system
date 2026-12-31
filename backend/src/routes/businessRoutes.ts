import { Router } from "express";
import {
  getBusinessProfile,
  updateBusinessProfile,
  updateBusinessSettings,
  updateWorkingHours,
  updateHolidays,
  updateSocialMedia,
  updateWhatsappTemplates,
  getAdvertisement,
  updateAdvertisement,
  getStaffAccounts,
  createStaffAccount,
  updateStaffAccount,
  deleteStaffAccount,
  resetTrialAccount,
} from "../controllers/businessController";
import { protect, restrictTo } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  updateBusinessProfileSchema,
  updateBusinessSettingsSchema,
  updateWorkingHoursSchema,
  updateHolidaysSchema,
  updateSocialMediaSchema,
  updateWhatsappTemplatesSchema,
  updateAdvertisementSchema,
  createStaffSchema,
  updateStaffSchema,
} from "../validations/businessValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

// Protect all business routes
router.use(protect);

// 1. Profile & Main Business Data
router.route("/").get(asyncHandler(getBusinessProfile));

router
  .route("/profile")
  .patch(
    validate(updateBusinessProfileSchema),
    asyncHandler(updateBusinessProfile),
  );

// 2. Operational Settings
router
  .route("/settings")
  .patch(
    validate(updateBusinessSettingsSchema),
    asyncHandler(updateBusinessSettings),
  );

// 3. Working Hours & Breaks
router
  .route("/working-hours")
  .patch(validate(updateWorkingHoursSchema), asyncHandler(updateWorkingHours));

// 4. Official Holidays
router
  .route("/holidays")
  .patch(validate(updateHolidaysSchema), asyncHandler(updateHolidays));

// 5. Social Media Links
router
  .route("/social-media")
  .patch(validate(updateSocialMediaSchema), asyncHandler(updateSocialMedia));

// 6. WhatsApp Templates
router
  .route("/whatsapp-templates")
  .patch(
    validate(updateWhatsappTemplatesSchema),
    asyncHandler(updateWhatsappTemplates),
  );

// 7. Announcement Banner / Advertisement
router
  .route("/advertisement")
  .get(asyncHandler(getAdvertisement))
  .patch(
    validate(updateAdvertisementSchema),
    asyncHandler(updateAdvertisement),
  );

// 9. Staff Accounts (Receptionists)
router
  .route("/staff")
  .get(asyncHandler(getStaffAccounts))
  .post(validate(createStaffSchema), asyncHandler(createStaffAccount));

router
  .route("/staff/:id")
  .patch(validate(updateStaffSchema), asyncHandler(updateStaffAccount))
  .delete(asyncHandler(deleteStaffAccount));

// 10. Reset Trial Data
router.post("/reset-trial", restrictTo("admin"), asyncHandler(resetTrialAccount));

export default router;
