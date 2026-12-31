import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import { redis } from "../lib/redis";
import logger from "../lib/logger";
import appError from "../utils/appError";
import {
  hashPassword,
  comparePasswords,
  generateTokens,
  verifyRefreshToken,
} from "../config/authentication";
import { DecodedToken } from "../lib/socketio";
import { defaultWorkingHours } from "../config/defaultWorkingHours";
import { createAvailableSlug } from "../services/businessSlugService";

const setTokenCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
) => {
  const isProduction = process.env.NODE_ENV === "production";
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: (isProduction ? "none" : "lax") as "none" | "lax",
  };

  res.cookie("access_token", accessToken, {
    ...cookieOptions,
    maxAge: 15 * 60 * 1000, // 15 mins
  });

  res.cookie("refresh_token", refreshToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

const clearTokenCookies = (res: Response) => {
  const isProduction = process.env.NODE_ENV === "production";
  const cookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: (isProduction ? "none" : "lax") as "none" | "lax",
  };

  res.clearCookie("access_token", cookieOptions);
  res.clearCookie("refresh_token", cookieOptions);
};

// @route   POST /api/auth/register
// @desc    Register a new admin user and initialize their business
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { email, password, displayName, businessName, phone, phoneCountry } =
    req.body;

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    return next(new appError("An account with this email already exists", 409));
  }

  const hashedPassword = await hashPassword(password);
  const subscriptionExpiresAt = new Date(
    Date.now() + 30 * 24 * 60 * 60 * 1000,
  );

  // Create user and business together in a transaction
  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        password: hashedPassword,
        displayName: displayName || normalizedEmail.split("@")[0],
        phone,
        phoneCountry: phoneCountry || "SA",
        role: "admin",
        subscriptionPlan: "trial",
        subscriptionExpiresAt,
      },
    });

    const business = await tx.business.create({
      data: {
        ownerId: user.id,
        name: businessName || displayName || "صالوني",
        workingHours: defaultWorkingHours,
      },
    });

    // Generate and set the booking slug
    const slug = await createAvailableSlug(tx, business.name, business.id);
    const updatedBusiness = await tx.business.update({
      where: { id: business.id },
      data: { slug },
    });

    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: { businessId: business.id },
    });

    return { user: updatedUser, business: updatedBusiness };
  });

  const { accessToken, refreshToken } = generateTokens(
    result.user.id,
    result.user.role,
    result.user.email,
  );

  setTokenCookies(res, accessToken, refreshToken);

  const { password: _, ...safeUser } = result.user;

  res.status(201).json({
    status: "success",
    data: {
      user: safeUser,
      business: result.business,
    },
  });
};

// @route   POST /api/auth/login
// @desc    Log in an existing user
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { email, password } = req.body;

  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: {
      ownedBusiness: true,
      business: true,
    },
  });

  if (!user) {
    return next(new appError("Invalid email or password", 401));
  }

  const isPasswordValid = await comparePasswords(password, user.password);
  if (!isPasswordValid) {
    return next(new appError("Invalid email or password", 401));
  }

  if (!user.isActive || user.accountStatus !== "active") {
    return next(
      new appError("This account has been disabled or suspended", 403),
    );
  }

  const { accessToken, refreshToken } = generateTokens(
    user.id,
    user.role,
    user.email,
  );
  setTokenCookies(res, accessToken, refreshToken);

  const { password: _, ...safeUser } = user;
  const activeBusiness = user.business || user.ownedBusiness;

  res.status(200).json({
    status: "success",
    data: {
      user: safeUser,
      business: activeBusiness,
    },
  });
};

// @route   POST /api/auth/logout
// @desc    Log out and blacklist tokens
export const logout = async (req: Request, res: Response) => {
  let token = req.cookies?.access_token;
  if (!token && req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (token) {
    try {
      // Blacklist access token in Redis for 15 minutes (token lifetime)
      await redis.set(`blocked:${token}`, "true", "EX", 15 * 60);
    } catch (redisErr) {
      logger.warn({ redisErr }, "Failed to blacklist token in Redis");
    }
  }

  const refreshTok = req.cookies?.refresh_token || req.body?.refreshToken;
  if (refreshTok) {
    try {
      // Blacklist refresh token in Redis for 7 days (token lifetime)
      await redis.set(`blocked:${refreshTok}`, "true", "EX", 7 * 24 * 60 * 60);
    } catch (redisErr) {
      logger.warn({ redisErr }, "Failed to blacklist refresh token in Redis");
    }
  }

  clearTokenCookies(res);

  res.status(200).json({
    status: "success",
    message: "Logged out successfully",
  });
};

// @route   POST /api/auth/refresh
// @desc    Refresh access token using refresh token
export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const token = req.cookies?.refresh_token || req.body?.refreshToken;

  if (!token) {
    return next(new appError("Refresh token missing", 401));
  }

  try {
    const isBlocked = await redis.exists(`blocked:${token}`);
    if (isBlocked) {
      return next(new appError("Refresh token has been revoked", 401));
    }
  } catch (redisErr) {
    logger.warn({ redisErr }, "Redis check skipped for refresh token");
  }

  let decoded: DecodedToken;
  try {
    decoded = verifyRefreshToken(token) as DecodedToken;
  } catch {
    return next(new appError("Invalid or expired refresh token", 401));
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
  });

  if (!user || !user.isActive || user.accountStatus !== "active") {
    return next(new appError("User not found or account inactive", 401));
  }

  try {
    await redis.set(`blocked:${token}`, "true", "EX", 7 * 24 * 60 * 60);
  } catch (redisErr) {
    logger.warn({ redisErr }, "Failed to rotate old refresh token in Redis");
  }

  const tokens = generateTokens(user.id, user.role, user.email);
  setTokenCookies(res, tokens.accessToken, tokens.refreshToken);

  res.status(200).json({
    status: "success",
    data: "refreshed token successfully",
  });
};

// @route   GET /api/auth/me
// @desc    Get currently authenticated user & business profile
export const getMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.user) {
    return next(new appError("Not authenticated", 401));
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: {
      ownedBusiness: true,
      business: true,
    },
  });

  if (!user) {
    return next(new appError("User not found", 404));
  }

  const { password: _, ...safeUser } = user;
  const activeBusiness = user.business || user.ownedBusiness;

  res.status(200).json({
    status: "success",
    data: {
      user: safeUser,
      business: activeBusiness,
    },
  });
};

// @route   PATCH /api/auth/me
// @desc    Update current user profile
export const updateMe = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.user) {
    return next(new appError("Not authenticated", 401));
  }

  const { displayName, phone, phoneCountry, photoURL, language, currency } =
    req.body;

  const updatedUser = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      displayName: displayName !== undefined ? displayName : undefined,
      phone: phone !== undefined ? phone : undefined,
      phoneCountry: phoneCountry !== undefined ? phoneCountry : undefined,
      photoURL: photoURL !== undefined ? photoURL : undefined,
      language: language !== undefined ? language : undefined,
      currency: currency !== undefined ? currency : undefined,
    },
  });

  // Keep business logoURL in sync with profile photo
  if (photoURL !== undefined) {
    await prisma.business.updateMany({
      where: { ownerId: req.user.id },
      data: { logoURL: photoURL || null },
    });
  }

  const { password: _, ...safeUser } = updatedUser;

  res.status(200).json({
    status: "success",
    data: {
      user: safeUser,
    },
  });
};

// @route   PATCH /api/auth/change-password
// @desc    Change user password
export const changePassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!req.user) {
    return next(new appError("Not authenticated", 401));
  }

  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
  });

  if (!user) {
    return next(new appError("User not found", 404));
  }

  const isMatch = await comparePasswords(currentPassword, user.password);
  if (!isMatch) {
    return next(new appError("Current password is incorrect", 400));
  }

  const hashedPassword = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id: req.user.id },
    data: { password: hashedPassword },
  });

  // Revoke current access and refresh tokens and issue fresh ones
  let currentAccessToken = req.cookies?.access_token;
  if (!currentAccessToken && req.headers.authorization?.startsWith("Bearer ")) {
    currentAccessToken = req.headers.authorization.split(" ")[1];
  }
  const currentRefreshToken = req.cookies?.refresh_token || req.body?.refreshToken;
  try {
    if (currentAccessToken) {
      await redis.set(`blocked:${currentAccessToken}`, "true", "EX", 15 * 60);
    }
    if (currentRefreshToken) {
      await redis.set(
        `blocked:${currentRefreshToken}`,
        "true",
        "EX",
        7 * 24 * 60 * 60,
      );
    }
  } catch (redisErr) {
    logger.warn({ redisErr }, "Failed to blacklist old tokens on password change");
  }

  const newTokens = generateTokens(user.id, user.role, user.email);
  setTokenCookies(res, newTokens.accessToken, newTokens.refreshToken);

  res.status(200).json({
    status: "success",
    message: "Password updated successfully",
  });
};
