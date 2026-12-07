import { verifyAccessToken } from "../config/authentication";
import { Request, Response, NextFunction } from "express";
import appError from "../utils/appError";
import { prisma } from "../lib/prisma";
import logger from "../lib/logger";
import { redis } from "../lib/redis";
import { DecodedToken } from "../lib/socketio";

export const protect = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    let token = req.cookies?.access_token;
    if (!token && req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return next(
        new appError("You are not logged in. Please log in to get access.", 401),
      );
    }

    // Check if token was blacklisted/blocked via Redis
    try {
      const isTokenBlocked = await redis.exists(`blocked:${token}`);
      if (isTokenBlocked) {
        return next(
          new appError("Your session has expired. Please log in again.", 401),
        );
      }
    } catch (redisErr) {
      logger.warn({ redisErr }, "Redis check skipped or unavailable");
    }

    let decodedToken: DecodedToken;
    try {
      decodedToken = verifyAccessToken(token) as DecodedToken;
    } catch {
      throw new appError("Invalid or expired token. Please log in again.", 401);
    }

    const user = await prisma.user.findUnique({
      where: {
        id: decodedToken.userId,
      },
      include: {
        ownedBusiness: true,
        business: true,
      },
    });

    if (!user) {
      return next(
        new appError("User belonging to this token no longer exists.", 404),
      );
    }

    if (!user.isActive || user.accountStatus !== "active") {
      return next(
        new appError("This user account is suspended or inactive.", 403),
      );
    }

    const effectiveBusinessId = user.businessId || user.ownedBusiness?.id;
    req.user = { ...user, effectiveBusinessId };
    req.businessId = effectiveBusinessId;
    next();
  } catch (error: any) {
    if (error instanceof appError) {
      return next(error);
    }
    logger.error(error, "Error in protect middleware");
    return next(new appError("Authentication error", 401));
  }
};

export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new appError("You do not have permission to perform this action", 403),
      );
    }
    next();
  };
};