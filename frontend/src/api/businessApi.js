import apiClient from "./apiClient";

export const businessApi = {
  // ── Profile ──────────────────────────────────────────
  getProfile: async () => {
    const res = await apiClient.get("/business");
    return res.data?.data ?? res.data;
  },

  updateProfile: async (data) => {
    const res = await apiClient.patch("/business/profile", data);
    return res.data?.data ?? res.data;
  },

  // ── Settings ─────────────────────────────────────────
  updateSettings: async (data) => {
    const res = await apiClient.patch("/business/settings", data);
    return res.data?.data ?? res.data;
  },

  // ── Working Hours ────────────────────────────────────
  updateWorkingHours: async (data) => {
    const res = await apiClient.patch("/business/working-hours", data);
    return res.data?.data ?? res.data;
  },

  // ── Holidays ─────────────────────────────────────────
  updateHolidays: async (data) => {
    const res = await apiClient.patch("/business/holidays", data);
    return res.data?.data ?? res.data;
  },

  // ── Social Media ─────────────────────────────────────
  updateSocialMedia: async (data) => {
    const res = await apiClient.patch("/business/social-media", data);
    return res.data?.data ?? res.data;
  },

  // ── WhatsApp Templates ───────────────────────────────
  updateWhatsappTemplates: async (data) => {
    const res = await apiClient.patch("/business/whatsapp-templates", data);
    return res.data?.data ?? res.data;
  },

  // ── Advertisement Banner ─────────────────────────────
  getAdvertisement: async () => {
    const res = await apiClient.get("/business/advertisement");
    return res.data?.data ?? res.data;
  },

  updateAdvertisement: async (data) => {
    const res = await apiClient.patch("/business/advertisement", data);
    return res.data?.data ?? res.data;
  },

  // ── Staff Accounts ───────────────────────────────────
  getStaff: async () => {
    const res = await apiClient.get("/business/staff");
    return res.data?.data ?? res.data;
  },

  createStaff: async (data) => {
    const res = await apiClient.post("/business/staff", data);
    return res.data?.data ?? res.data;
  },

  updateStaff: async (id, data) => {
    const res = await apiClient.patch(`/business/staff/${id}`, data);
    return res.data?.data ?? res.data;
  },

  deleteStaff: async (id) => {
    const res = await apiClient.delete(`/business/staff/${id}`);
    return res.data?.data ?? res.data;
  },

  // ── Reset Trial Data ─────────────────────────────────
  resetTrialAccount: async () => {
    const res = await apiClient.post("/business/reset-trial");
    return res.data?.data ?? res.data;
  },
};

export default businessApi;
