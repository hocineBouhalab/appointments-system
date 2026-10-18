import { Router } from "express";
import {
  getAllWorkers,
  getWorkerById,
  createWorker,
  updateWorker,
  deleteWorker,
  toggleWorkerActive,
} from "../controllers/workerController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import {
  createWorkerSchema,
  updateWorkerSchema,
} from "../validations/workerValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

router
  .route("/")
  .get(asyncHandler(getAllWorkers))
  .post(validate(createWorkerSchema), asyncHandler(createWorker));

router
  .route("/:id")
  .get(asyncHandler(getWorkerById))
  .patch(validate(updateWorkerSchema), asyncHandler(updateWorker))
  .delete(asyncHandler(deleteWorker));

router.patch("/:id/toggle", asyncHandler(toggleWorkerActive));

export default router;
