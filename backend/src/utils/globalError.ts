import { Request, Response, NextFunction } from "express";
import logger from "../lib/logger";
import appError from "./appError";

export const globalError = (
  err: appError,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const statusCode = err.statusCode || 500;
  const status = err.status || "error";
  const message = err.message || "Internal Server Error";

  logger.error(
    {
      err,
      reqId: req.id,
      url: req.originalUrl,
      method: req.method,
      statusCode,
    },
    `[Error] ${message}`,
  );

  res.status(statusCode).json({
    status,
    message,
    statusCode,
    stack:
      process.env.NODE_ENV === "development"
        ? err.stack
        : "No stack trace available in production",
  });
};
