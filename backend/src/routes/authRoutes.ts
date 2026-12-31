import { Router } from "express";
import {
  register,
  login,
  logout,
  refreshToken,
  updateMe,
  changePassword,
  getMe,
} from "../controllers/authController";
import { protect } from "../middlewares/protect";
import { loginLimiter } from "../middlewares/rateLimiter";
import { validate } from "../middlewares/zodValidation";
import {
  registerSchema,
  loginSchema,
  updateMeSchema,
  changePasswordSchema,
} from "../validations/authValidation";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

// Public routes
router.post("/register", loginLimiter, validate(registerSchema), asyncHandler(register));
router.post("/login", loginLimiter, validate(loginSchema), asyncHandler(login));
router.post("/logout", asyncHandler(logout));
router.post("/refresh", asyncHandler(refreshToken));

// Protected routes
router.use(protect);
router.get("/me", asyncHandler(getMe));
router.patch("/me", validate(updateMeSchema), asyncHandler(updateMe));
router.patch(
  "/change-password",
  validate(changePasswordSchema),
  asyncHandler(changePassword),
);

export default router;
