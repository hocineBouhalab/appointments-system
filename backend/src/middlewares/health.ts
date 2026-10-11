import { Request, Response, NextFunction } from "express";
import { redis } from "../lib/redis";
import { Router } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

router.get("/health", async (req: Request, res: Response) => {
  const healthcheck = {
    uptime: process.uptime(),
    message: "OK",
    timestamp: new Date().toISOString(),
    status: "OK",
    services: {
      database: "UNKNOWN",
      redis: "UNKNOWN",
    },
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    healthcheck.services.database = "UP";
  } catch (error) {
    healthcheck.status = "DEGRADED";
    healthcheck.services.database = "DOWN";
  }

  try {
    await redis.ping();
    healthcheck.services.redis = "UP";
  } catch (error) {
    healthcheck.status = "DEGRADED";
    healthcheck.services.redis = "DOWN";
  }

  const statusCode = healthcheck.status === "OK" ? 200 : 503;
  res.status(statusCode).json(healthcheck);
});

export default router;
