import logger from "../lib/logger";
import pinoHttp from "pino-http";
import { Request, Response } from "express";

export const requestLogger = pinoHttp({
  logger,
  customSuccessMessage: (req: Request, res: Response) => {
    return `${req.method} ${req.url} completed successfully`;
  },
  customErrorMessage: (req: Request, res: Response) => {
    return `${req.method} ${req.url} failed`;
  },
});
