import rateLimit from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import { redis } from "../lib/redis";

const createRedisStore = (prefix = "rl:") =>
  new RedisStore({
    // @ts-expect-error - rate-limit-redis types don't perfectly match ioredis
    sendCommand: (...args: string[]) => redis.call(...args),
    prefix,
  });

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "development" ? 5000 : 1000,
  message: "Too many requests from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore("rl:global:"),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "development" ? 9999 : 50,
  message:
    "Too many login attempts from this IP, please try again after 15 minutes",
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore("rl:login:"),
});

export const publicGiftCardLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max:
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test"
      ? 1000
      : 20,
  message: "Too many gift card requests from this IP, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
  store: createRedisStore("rl:public-gift-card:"),
});
