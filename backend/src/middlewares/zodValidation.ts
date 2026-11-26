import { Request, Response, NextFunction } from "express";
import { ZodSchema, ZodError } from "zod";
import appError from "../utils/appError";
import logger from "../lib/logger";

export const validate = (schema: ZodSchema) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      next();
    } catch (error: ZodError | any) {
      const zodError = error as ZodError;
      const errors = zodError.issues.map((issue) => ({
        message: issue.message,
        field: issue.path.join("."),
      }));
      logger.error({ err: errors });
      const errorDetails = errors.map((e) => `${e.field}: ${e.message}`).join(", ");
      next(new appError(`Validation error: ${errorDetails}`, 400));
    }
  };
};
