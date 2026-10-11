import Redis from "ioredis";
import logger from "./logger";

export const redis = new Redis({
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
