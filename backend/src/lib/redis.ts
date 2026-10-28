import Redis from "ioredis";
import logger from "./logger";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6380";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 5,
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
