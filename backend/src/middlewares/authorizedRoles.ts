import { Request, Response, NextFunction } from "express";
import asyncHandler from "../utils/assyncWrapper";
import { AuthenticatedUser } from "../types/express";
import appError from "../utils/appError";

export const authorizedRoles = (...roles: string[]) => {
  return asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const user = req.user as AuthenticatedUser;
      if (!user) {
        return next(new appError("User not found", 404));
      }
      if (!roles.includes(user.role)) {
        return next(new appError("User not authorized", 403));
      }
      next();
    },
  );
};
