import Redis from "ioredis";
import logger from "./logger";

const redisUrl =
  process.env.REDIS_URL ||
  (process.env.NODE_ENV === "production"
    ? ""
    : "redis://localhost:6380");

if (!redisUrl) {
  throw new Error("REDIS_URL must be set in production");
}

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 5,
  connectTimeout: 5000,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on("error", (err) => {
  logger.error(err, "Error with redis");
});

redis.on("connect", () => {
  console.log("Redis connected");
});
