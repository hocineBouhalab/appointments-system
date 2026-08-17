import { create } from "zustand";
import { loyaltyService } from "../services/loyaltyService";
import useUiStore from "./uiStore";
import i18n from "../i18n/i18n";

const useLoyaltyStore = create((set, get) => ({
  loyaltyConfig: { enabled: false, tiers: [] },
  isLoading: false,

  loyaltyListenerCount: 0,
  unsubLoyalty: null,
  currentUid: null,

  fetchLoyaltyConfig: (uid) => {
    if (!uid) return;

    let { loyaltyListenerCount, unsubLoyalty, currentUid } = get();

    if (currentUid !== uid) {
      if (unsubLoyalty) unsubLoyalty();
      set({ loyaltyConfig: { enabled: false, tiers: [] }, loyaltyListenerCount: 0, currentUid: uid, unsubLoyalty: null });
      loyaltyListenerCount = 0;
    }

    const newCount = loyaltyListenerCount + 1;
    set({ loyaltyListenerCount: newCount, currentUid: uid });

    if (newCount === 1) {
      try {
        const unsub = loyaltyService.fetchLoyaltyConfig(uid, (data) => {
          set({ loyaltyConfig: data });
        });
        set({ unsubLoyalty: unsub });
      } catch (err) {
        console.error("Store error:", err);
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().loyaltyListenerCount - 1;
        set({ loyaltyListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubLoyalty;
          if (unsub) unsub();
          set({ unsubLoyalty: null, loyaltyListenerCount: 0, currentUid: null });
        }
      }, 0);
    };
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
