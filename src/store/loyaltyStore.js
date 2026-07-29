import { create } from "zustand";
import { loyaltyService } from "../services/loyaltyService";
import useUiStore from "./uiStore";
import i18n from "../i18n/i18n";

const useLoyaltyStore = create((set, get) => ({
  loyaltyConfig: { enabled: false, tiers: [] },
  isLoading: false,

  fetchLoyaltyConfig: (uid) => {
    try {
      const unsub = loyaltyService.fetchLoyaltyConfig(uid, (data) => {
        set({ loyaltyConfig: data });
      });
      return unsub;
    } catch (err) {
      console.error("Store error:", err);
    }
  },

  updateLoyaltyConfig: async (uid, updatedConfig) => {
    set({ isLoading: true });
    try {
      await loyaltyService.updateLoyaltyConfig(uid, updatedConfig);
      useUiStore.getState().showToast(i18n.t("loyalty.saveSuccess", "Loyalty settings saved successfully"), "success");
    } catch (err) {
      console.error("Store error:", err);
      useUiStore.getState().showToast(i18n.t("loyalty.saveError", "Failed to save loyalty settings"), "error");
    } finally {
      set({ isLoading: false });
    }
  },

  addTier: async (uid, tier) => {
    const currentConfig = get().loyaltyConfig;
    const newTiers = [...(currentConfig.tiers || []), { ...tier, id: crypto.randomUUID() }];
    await get().updateLoyaltyConfig(uid, { ...currentConfig, tiers: newTiers });
  },

  updateTier: async (uid, tierId, updatedTierData) => {
    const currentConfig = get().loyaltyConfig;
    const newTiers = (currentConfig.tiers || []).map(t => 
      t.id === tierId ? { ...t, ...updatedTierData } : t
    );
    await get().updateLoyaltyConfig(uid, { ...currentConfig, tiers: newTiers });
  },

  deleteTier: async (uid, tierId) => {
    const currentConfig = get().loyaltyConfig;
    const newTiers = (currentConfig.tiers || []).filter(t => t.id !== tierId);
    await get().updateLoyaltyConfig(uid, { ...currentConfig, tiers: newTiers });
  },

  toggleLoyaltyProgram: async (uid, enabled) => {
    const currentConfig = get().loyaltyConfig;
    await get().updateLoyaltyConfig(uid, { ...currentConfig, enabled });
  },

  updateKidsDiscount: async (uid, kidsDiscountConfig) => {
    const currentConfig = get().loyaltyConfig;
    await get().updateLoyaltyConfig(uid, { ...currentConfig, kidsDiscount: kidsDiscountConfig });
  },

  updateDiscountApplyMode: async (uid, mode) => {
    const currentConfig = get().loyaltyConfig;
    await get().updateLoyaltyConfig(uid, { ...currentConfig, discountApplyMode: mode });
  }
}));

export default useLoyaltyStore;
