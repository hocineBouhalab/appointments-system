import { Router } from "express";
import {
  getAllPackages,
  getPackageById,
  createPackage,
  updatePackage,
  deletePackage,
  togglePackage,
  reorderPackages,
} from "../controllers/packageController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  createPackageSchema,
  updatePackageSchema,
  togglePackageSchema,
  reorderPackagesSchema,
} from "../validations/packageValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

// Reorder packages (must be placed before /:id)
router.patch(
  "/reorder",
  validate(reorderPackagesSchema),
  asyncHandler(reorderPackages),
);

// Package list & create
router
  .route("/")
  .get(asyncHandler(getAllPackages))
  .post(validate(createPackageSchema), asyncHandler(createPackage));

// Single package operations
router
  .route("/:id")
  .get(asyncHandler(getPackageById))
  .patch(validate(updatePackageSchema), asyncHandler(updatePackage))
  .delete(asyncHandler(deletePackage));

// Toggle active/inactive
router.patch(
  "/:id/toggle",
  validate(togglePackageSchema),
  asyncHandler(togglePackage),
);

export default router;
