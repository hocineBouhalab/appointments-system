import loyaltyApi from "../api/loyaltyApi";

export const loyaltyService = {
  /**
   * Fetch loyalty config for the authenticated business.
   * Replaces Firestore onSnapshot with a one-time fetch.
   */
  fetchLoyaltyConfig: async (uid, onData) => {
    try {
      const config = await loyaltyApi.getConfig();
      onData(config || { enabled: false, tiers: [] });
      return () => {}; // no-op unsubscribe for API compat
    } catch (err) {
      console.error("Error in fetchLoyaltyConfig service:", err);
      onData({ enabled: false, tiers: [] });
      return () => {};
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
