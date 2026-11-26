import { prisma } from "../lib/prisma";
import { extractPhoneCore } from "../utils/phoneUtils";

export interface LoyaltyTier {
  id?: string;
  name: string;
  requiredBookings: number;
  discountPercentage: number;
  includedServiceIds?: string[];
}

export interface LoyaltyConfig {
  enabled: boolean;
  tiers: LoyaltyTier[];
  kidsDiscount: {
    enabled: boolean;
    percentage: number;
    label?: string;
  };
  discountApplyMode: "all_after_threshold" | "only_at_threshold";
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyConfig = {
  enabled: false,
  tiers: [],
  kidsDiscount: { enabled: false, percentage: 0, label: "" },
  discountApplyMode: "all_after_threshold",
};

/**
 * Safely fetch and normalize loyalty configuration for a business
 */
export const getBusinessLoyaltyConfig = async (
  businessId: string,
): Promise<LoyaltyConfig | null> => {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { loyaltyProgram: true },
  });

  if (!business) return null;

  const rawConfig: any = business.loyaltyProgram || {};
  return {
    enabled: Boolean(rawConfig.enabled),
    tiers: Array.isArray(rawConfig.tiers) ? rawConfig.tiers : [],
    kidsDiscount: rawConfig.kidsDiscount || {
      enabled: false,
      percentage: 0,
      label: "",
    },
    discountApplyMode: rawConfig.discountApplyMode || "all_after_threshold",
  };
};

/**
 * Smart lookup for client by ID or phone (with phone core matching)
 */
export const findClientByPhoneOrId = async (
  businessId: string,
  identifiers: { clientId?: string | null; phone?: string | null },
) => {
  const { clientId, phone } = identifiers;
  if (clientId) {
    return prisma.client.findFirst({
      where: { id: clientId, businessId },
    });
  }
  if (phone) {
    const core = extractPhoneCore(phone);
    return prisma.client.findFirst({
      where: {
        businessId,
        OR: [
          { phone },
          ...(core ? [{ phoneCore: core }] : []),
        ],
      },
    });
  }
  return null;
};

/**
 * Accurately compute client visit count by checking actual non-cancelled appointments on distinct dates.
 * A client cannot accumulate multiple visits on the same day.
 */
export const getClientActualVisits = async (
  businessId: string,
  client: any,
): Promise<number> => {
  if (!client) return 0;

  const appointments = await prisma.appointment.findMany({
    where: {
      businessId,
      clientId: client.id,
      status: { in: ["completed", "confirmed"] },
    },
    select: { date: true },
  });

  const uniqueDates = new Set(appointments.map((a) => a.date));
  return uniqueDates.size;
};

/**
 * Central evaluation of qualifying loyalty tier based on visit count and service eligibility
 */
export const evaluateQualifyingLoyaltyTier = (
  config: LoyaltyConfig | null,
  visits: number,
  serviceId?: string,
  itemType: "service" | "package" = "service",
): LoyaltyTier | null => {
  if (
    !config ||
    !config.enabled ||
    !Array.isArray(config.tiers) ||
    config.tiers.length === 0 ||
    !visits ||
    visits <= 0 // Zero or negative visits CANNOT qualify for any loyalty discount!
  ) {
    return null;
  }

  const mode = config.discountApplyMode || "all_after_threshold";

  // Sort descending to check the highest qualifying tier first
  const sortedTiers = [...config.tiers].sort(
    (a, b) => Number(b.requiredBookings) - Number(a.requiredBookings),
  );

  for (const tier of sortedTiers) {
    const target = Number(tier.requiredBookings || 0);
    if (target <= 0) continue;

    let isQualifying = false;

    if (mode === "all_after_threshold") {
      // All bookings after reaching target (visits >= target)
      if (visits >= target) {
        isQualifying = true;
      }
    } else if (mode === "only_at_threshold") {
      // Applied only once after reaching threshold multiples (e.g. at visits target, 2*target, etc.)
      if (visits % target === 0) {
        isQualifying = true;
      }
    }

    if (isQualifying) {
      // If serviceId is provided, verify tier includes this service
      if (serviceId && itemType === "service") {
        const tierServices = Array.isArray(tier.includedServiceIds)
          ? tier.includedServiceIds
          : [];
        if (tierServices.length > 0 && !tierServices.includes(serviceId)) {
          continue;
        }
      }
      return tier;
    }
  }

  return null;
};

/**
 * Determine the next upcoming loyalty tier and how many visits needed
 */
export const getNextLoyaltyTier = (
  config: LoyaltyConfig | null,
  visits: number,
): { nextTier: LoyaltyTier | null; visitsNeeded: number } => {
  if (!config || !Array.isArray(config.tiers) || config.tiers.length === 0) {
    return { nextTier: null, visitsNeeded: 0 };
  }

  const ascendingTiers = [...config.tiers].sort(
    (a, b) => Number(a.requiredBookings) - Number(b.requiredBookings),
  );

  const mode = config.discountApplyMode || "all_after_threshold";

  if (mode === "only_at_threshold") {
    const lowestTier = ascendingTiers[0];
    const target = Number(lowestTier.requiredBookings || 0);
    if (target <= 0) return { nextTier: null, visitsNeeded: 0 };

    const remainder = visits % target;
    const visitsNeeded = remainder === 0 ? target : target - remainder;
    return { nextTier: lowestTier, visitsNeeded };
  }

  const nextTier =
    ascendingTiers.find((t) => Number(t.requiredBookings) > visits) || null;

  const visitsNeeded = nextTier
    ? Math.max(0, Number(nextTier.requiredBookings) - visits)
    : 0;

  return { nextTier, visitsNeeded };
};
