import { Router } from "express";
import {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController";
import { protect } from "../middlewares/protect";
import { validate } from "../middlewares/zodValidation";
import { categorySchema } from "../validations/serviceValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

router
  .route("/")
  .get(asyncHandler(getAllCategories))
  .post(validate(categorySchema), asyncHandler(createCategory));

router
  .route("/:id")
  .patch(validate(categorySchema), asyncHandler(updateCategory))
  .delete(asyncHandler(deleteCategory));

export default router;
