import apiClient from "./apiClient";

export const loyaltyApi = {
  // ── Program Config ───────────────────────────────────
  getConfig: async () => {
    const res = await apiClient.get("/loyalty");
    return res.data?.data ?? res.data;
  },

  updateConfig: async (data) => {
    const res = await apiClient.put("/loyalty", data);
    return res.data?.data ?? res.data;
  },

  toggle: async (enabled) => {
    const res = await apiClient.patch("/loyalty/toggle", { enabled });
    return res.data?.data ?? res.data;
  },

  // ── Discount Rules ───────────────────────────────────
  updateKidsDiscount: async (data) => {
    const res = await apiClient.patch("/loyalty/kids-discount", data);
    return res.data?.data ?? res.data;
  },

  updateApplyMode: async (data) => {
    const res = await apiClient.patch("/loyalty/apply-mode", data);
    return res.data?.data ?? res.data;
  },

  // ── Tiers CRUD ───────────────────────────────────────
  addTier: async (tierData) => {
    const res = await apiClient.post("/loyalty/tiers", tierData);
    return res.data?.data ?? res.data;
  },

  updateTier: async (tierId, tierData) => {
    const res = await apiClient.patch(`/loyalty/tiers/${tierId}`, tierData);
    return res.data?.data ?? res.data;
  },

  deleteTier: async (tierId) => {
    const res = await apiClient.delete(`/loyalty/tiers/${tierId}`);
    return res.data?.data ?? res.data;
  },

  // ── Client Status Check ──────────────────────────────
  getClientStatus: async (params) => {
    const res = await apiClient.get("/loyalty/status", { params });
    return res.data?.data ?? res.data;
  },
};

export default loyaltyApi;
