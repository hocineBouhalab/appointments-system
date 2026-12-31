import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const prefixes: string[] = [];
  return {
    prefixes,
    rateLimit: vi.fn((options) => options),
    redisStore: vi.fn(function (options: { prefix: string }) {
      prefixes.push(options.prefix);
      return options;
    }),
    redisCall: vi.fn(),
  };
});

vi.mock("express-rate-limit", () => ({
  default: mocks.rateLimit,
}));

vi.mock("rate-limit-redis", () => ({
  RedisStore: mocks.redisStore,
}));

vi.mock("../lib/redis", () => ({
  redis: { call: mocks.redisCall },
}));

import "../middlewares/rateLimiter";

describe("rate limiter Redis namespaces", () => {
  it("keeps global, login, and gift-card counters separate", () => {
    expect(mocks.prefixes).toEqual([
      "rl:global:",
      "rl:login:",
      "rl:public-gift-card:",
    ]);
  });
});
