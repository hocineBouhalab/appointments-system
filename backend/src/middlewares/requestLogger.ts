import logger from "../lib/logger";
import pinoHttp from "pino-http";
import { Request, Response } from "express";

export const requestLogRedactions = {
  paths: [
    "req.headers.authorization",
    "req.headers.cookie",
    "req.headers['proxy-authorization']",
    "req.headers['x-api-key']",
    "res.headers['set-cookie']",
  ],
  censor: "[REDACTED]",
};

export const requestLogger = pinoHttp({
  logger,
  redact: requestLogRedactions,
  customSuccessMessage: (req: Request, res: Response) => {
    return `${req.method} ${req.url} completed successfully`;
  },
  customErrorMessage: (req: Request, res: Response) => {
    return `${req.method} ${req.url} failed`;
  },
});
