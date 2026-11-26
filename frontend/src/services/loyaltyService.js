import loyaltyApi from "../api/loyaltyApi";

export const loyaltyService = {
  /**
   * Fetch loyalty config for the authenticated business.
   * Uses a one-time fetch so the page remains compatible with the existing store contract.
   */
  fetchLoyaltyConfig: async (uid, onData) => {
    try {
      const config = await loyaltyApi.getConfig();
      const normalized = {
        enabled: Boolean(config?.enabled),
        tiers: Array.isArray(config?.tiers) ? config.tiers : [],
        kidsDiscount: config?.kidsDiscount || {
          enabled: false,
          percentage: 0,
          label: "",
        },
        discountApplyMode: config?.discountApplyMode || "all_after_threshold",
      };
      if (typeof onData === "function") {
        onData(normalized);
      }
      return normalized;
    } catch (err) {
      console.error("Error in fetchLoyaltyConfig service:", err);
      const fallback = {
        enabled: false,
        tiers: [],
        kidsDiscount: { enabled: false, percentage: 0, label: "" },
        discountApplyMode: "all_after_threshold",
      };
      if (typeof onData === "function") {
        onData(fallback);
      }
      return fallback;
    }
  },

  updateLoyaltyConfig: async (uid, loyaltyProgramData) => {
    try {
      await loyaltyApi.updateConfig(loyaltyProgramData);
      return true;
    } catch (err) {
      console.error("Failed to update loyalty config", err);
      throw err;
    }
  },
};
