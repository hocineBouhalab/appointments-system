import { redis } from "../lib/redis";
import logger from "../lib/logger";
import appError from "./appError";

/**
 * Acquire distributed lock using Redis SET with NX and PX (milliseconds TTL)
 */
export const acquireBookingLock = async (
  businessId: string,
  date: string,
  time: string,
  ttlMs = 7000,
): Promise<string | null> => {
  const lockKey = `lock:booking:${businessId}:${date}:${time}`;
  const token = Math.random().toString(36).substring(2) + Date.now().toString(36);

  try {
    const result = await redis.set(lockKey, token, "PX", ttlMs, "NX");
    if (result === "OK") {
      return token;
    }
    return null;
  } catch (error) {
    logger.error({ error, lockKey }, "Error acquiring Redis booking lock");
    // If Redis is temporarily unreachable, allow graceful continuation so booking is not blocked
    return "redis_fallback_token";
  }
};

/**
 * Release distributed lock safely using Lua script to verify token ownership
 */
export const releaseBookingLock = async (
  businessId: string,
  date: string,
  time: string,
  token: string,
): Promise<void> => {
  if (token === "redis_fallback_token") return;

  const lockKey = `lock:booking:${businessId}:${date}:${time}`;
  const luaScript = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;

  try {
    await redis.eval(luaScript, 1, lockKey, token);
  } catch (error) {
    logger.error({ error, lockKey }, "Error releasing Redis booking lock");
  }
};

/**
 * Helper to wrap any async operation inside a distributed Redis lock with auto-release
 */
export const withBookingLock = async <T>(
  businessId: string,
  date: string,
  time: string,
  operation: () => Promise<T>,
): Promise<T> => {
  const token = await acquireBookingLock(businessId, date, time);

  if (!token) {
    throw new appError(
      "هذا التوقيت يتم حجزه حالياً بواسطة مستخدم آخر. يرجى المحاولة بعد لحظات.",
      409,
    );
  }

  try {
    return await operation();
  } finally {
    await releaseBookingLock(businessId, date, time, token);
  }
};
