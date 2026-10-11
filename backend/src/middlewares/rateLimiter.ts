import rateLimit from "express-rate-limit";
import rateLimitRedis from "rate-limit-redis";
import { redis } from "../lib/redis";

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  store: new rateLimitRedis({
    // @ts-ignore
    sendCommand: (...args: any[]) => redis.call(args),
  }),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message:
    "Too many login attempts from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  store: new rateLimitRedis({
    // @ts-ignore
    sendCommand: (...args: any[]) => redis.call(args),
  }),
});
