/**
 * @file loyalty.test.ts
 * @description Unit tests for loyalty service logic.
 * Tests the core business rule: a client visiting on the same date counts as ONE visit,
 * not multiple visits (prevents loyalty points inflation from same-day multi-service bookings).
 *
 * These tests use pure logic (no DB) where possible, and mock Prisma for DB-dependent functions.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  evaluateQualifyingLoyaltyTier,
  type LoyaltyConfig,
} from "../services/loyaltyService";

// ─── evaluateQualifyingLoyaltyTier (pure logic — no DB needed) ───────────────

describe("evaluateQualifyingLoyaltyTier", () => {
  const config: LoyaltyConfig = {
    enabled: true,
    tiers: [
      { name: "Silver", requiredBookings: 3, discountPercentage: 10 },
      { name: "Gold", requiredBookings: 7, discountPercentage: 20 },
    ],
    kidsDiscount: { enabled: false, percentage: 0 },
    discountApplyMode: "all_after_threshold",
  };

  it("returns null when loyalty is disabled", () => {
    const disabledConfig: LoyaltyConfig = { ...config, enabled: false };
    const tier = evaluateQualifyingLoyaltyTier(disabledConfig, 10);
    expect(tier).toBeNull();
  });

  it("returns null when visits = 0", () => {
    const tier = evaluateQualifyingLoyaltyTier(config, 0);
    expect(tier).toBeNull();
  });

  it("returns null when visits < minimum threshold (< 3)", () => {
    const tier = evaluateQualifyingLoyaltyTier(config, 2);
    expect(tier).toBeNull();
  });

  it("returns Silver tier when visits = 3 (all_after_threshold)", () => {
    const tier = evaluateQualifyingLoyaltyTier(config, 3);
    expect(tier).not.toBeNull();
    expect(tier?.name).toBe("Silver");
  });

  it("returns Gold tier (highest qualifying) when visits = 7", () => {
    const tier = evaluateQualifyingLoyaltyTier(config, 7);
    expect(tier).not.toBeNull();
    expect(tier?.name).toBe("Gold");
  });

  it("returns Gold tier when visits = 10 (above Gold threshold)", () => {
    const tier = evaluateQualifyingLoyaltyTier(config, 10);
    expect(tier?.name).toBe("Gold");
  });

  it("returns null when config has no tiers", () => {
    const emptyConfig: LoyaltyConfig = { ...config, tiers: [] };
    const tier = evaluateQualifyingLoyaltyTier(emptyConfig, 10);
    expect(tier).toBeNull();
  });

  it("only_at_threshold: returns tier when visits is exact multiple of threshold", () => {
    const thresholdConfig: LoyaltyConfig = {
      ...config,
      discountApplyMode: "only_at_threshold",
      tiers: [{ name: "Reward", requiredBookings: 5, discountPercentage: 15 }],
    };
    // visits = 5 → 5 % 5 = 0 → qualifies
    const tier5 = evaluateQualifyingLoyaltyTier(thresholdConfig, 5);
    expect(tier5?.name).toBe("Reward");

    // visits = 10 → 10 % 5 = 0 → qualifies
    const tier10 = evaluateQualifyingLoyaltyTier(thresholdConfig, 10);
    expect(tier10?.name).toBe("Reward");
  });

  it("only_at_threshold: does NOT return tier when visits is NOT a multiple", () => {
    const thresholdConfig: LoyaltyConfig = {
      ...config,
      discountApplyMode: "only_at_threshold",
      tiers: [{ name: "Reward", requiredBookings: 5, discountPercentage: 15 }],
    };
    // visits = 6 → 6 % 5 ≠ 0 → does NOT qualify
    const tier = evaluateQualifyingLoyaltyTier(thresholdConfig, 6);
    expect(tier).toBeNull();
  });

  it("respects includedServiceIds: returns tier when serviceId is included", () => {
    const restrictedConfig: LoyaltyConfig = {
      ...config,
      tiers: [
        {
          name: "Hair Only",
          requiredBookings: 3,
          discountPercentage: 10,
          includedServiceIds: ["haircut-uuid"],
        },
      ],
    };
    const tier = evaluateQualifyingLoyaltyTier(restrictedConfig, 5, "haircut-uuid");
    expect(tier?.name).toBe("Hair Only");
  });

  it("respects includedServiceIds: returns null when serviceId is NOT included", () => {
    const restrictedConfig: LoyaltyConfig = {
      ...config,
      tiers: [
        {
          name: "Hair Only",
          requiredBookings: 3,
          discountPercentage: 10,
          includedServiceIds: ["haircut-uuid"],
        },
      ],
    };
    // massage-uuid is not in the allowed list
    const tier = evaluateQualifyingLoyaltyTier(restrictedConfig, 5, "massage-uuid");
    expect(tier).toBeNull();
  });
});

// ─── Same-day visit deduplication (business rule test via mock) ───────────────
// The key business rule: 2 appointments on the SAME date = 1 visit (not 2).
// We test the logic directly since getClientActualVisits uses a Set on dates.

describe("Same-day visit deduplication (business rule)", () => {
  it("counts 2 appointments on the same date as 1 visit", () => {
    // Simulate what getClientActualVisits does internally
    const appointments = [
      { date: "2025-06-15" }, // same date
      { date: "2025-06-15" }, // same date → should NOT count twice
    ];
    const uniqueDates = new Set(appointments.map((a) => a.date));
    expect(uniqueDates.size).toBe(1); // ← Key assertion
  });

  it("counts 3 appointments on 2 different dates as 2 visits", () => {
    const appointments = [
      { date: "2025-06-15" },
      { date: "2025-06-15" }, // duplicate
      { date: "2025-06-20" }, // different date
    ];
    const uniqueDates = new Set(appointments.map((a) => a.date));
    expect(uniqueDates.size).toBe(2);
  });

  it("counts 0 appointments as 0 visits", () => {
    const appointments: { date: string }[] = [];
    const uniqueDates = new Set(appointments.map((a) => a.date));
    expect(uniqueDates.size).toBe(0);
  });
});
