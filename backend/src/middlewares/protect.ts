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
    const token = req.cookies.access_token;
    if (!token) {
      throw new appError("You are not logged in", 401);
    }
    const isTokenBlocked = await redis.exists(`blocked:${token}`);
    if (isTokenBlocked) {
      throw new appError("Your session has expired", 401);
    }

    let decodedToken: DecodedToken;
    try {
      decodedToken = verifyAccessToken(token) as DecodedToken;
    } catch (error) {
      throw new appError("Invalid token", 401);
    }
    const user = await prisma.user.findUnique({
      where: {
        id: decodedToken.userId,
      },
    });
    if (!user) {
      throw new appError("User not found", 404);
    }
    req.user = user;
    next();
  } catch (error) {
    logger.error(error, "Error in protect middleware");
    next(new appError("Authentication error", 401));
  }
};
