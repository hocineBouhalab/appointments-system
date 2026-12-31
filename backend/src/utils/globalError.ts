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
  const isProduction = process.env.NODE_ENV === "production";
  const publicMessage =
    isProduction && statusCode >= 500
      ? "Internal Server Error"
      : err.message || "Internal Server Error";

  logger.error(
    {
      err,
      reqId: req.id,
      url: req.originalUrl,
      method: req.method,
      statusCode,
    },
    `[Error] ${err.message || "Internal Server Error"}`,
  );

  res.status(statusCode).json({
    status,
    message: publicMessage,
    statusCode,
    stack:
      process.env.NODE_ENV === "development"
        ? err.stack
        : "No stack trace available in production",
  });
};
