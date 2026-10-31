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
    config.tiers.length === 0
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
    let isQualifying = false;

    if (mode === "all_after_threshold") {
      if (visits >= target) isQualifying = true;
    } else if (mode === "only_at_threshold") {
      // In 'only_at_threshold', discount applies when the current upcoming booking reaches target multiples
      // e.g. target = 5 means visits 5, 10, 15, etc. qualify. (visits + 1) represents this upcoming visit.
      if (target > 0 && (visits + 1) % target === 0) {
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

  const nextTier =
    ascendingTiers.find((t) => Number(t.requiredBookings) > visits) || null;

  const visitsNeeded = nextTier
    ? Math.max(0, Number(nextTier.requiredBookings) - visits)
    : 0;

  return { nextTier, visitsNeeded };
};
