import Redis from "ioredis";
import logger from "../lib/logger";

const redisUrl =
  process.env.REDIS_URL ||
  (process.env.NODE_ENV === "production"
    ? "redis://redis:6379"
    : "redis://localhost:6380");

export const queueRedisConnection = new Redis(redisUrl, {
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: false,
});

queueRedisConnection.on("error", (err) => {
  logger.error(err, "BullMQ Redis Connection Error");
});
