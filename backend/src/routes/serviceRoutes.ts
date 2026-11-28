import { Router } from "express";
import {
  getAllServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
  reorderServices,
  toggleServiceActive,
  triggerColorizeServicesJob,
} from "../controllers/serviceController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  createServiceSchema,
  updateServiceSchema,
  reorderServicesSchema,
} from "../validations/serviceValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

router
  .route("/")
  .get(asyncHandler(getAllServices))
  .post(validate(createServiceSchema), asyncHandler(createService));

router.post("/colorize-services", asyncHandler(triggerColorizeServicesJob));

router.patch(
  "/reorder",
  validate(reorderServicesSchema),
  asyncHandler(reorderServices),
);

router
  .route("/:id")
  .get(asyncHandler(getServiceById))
  .patch(validate(updateServiceSchema), asyncHandler(updateService))
  .delete(asyncHandler(deleteService));

router.patch("/:id/toggle", asyncHandler(toggleServiceActive));

export default router;
