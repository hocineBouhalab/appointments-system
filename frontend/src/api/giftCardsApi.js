import apiClient from "./apiClient";

export const giftCardsApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/gift-cards", { params });
    return res.data?.data ?? res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/gift-cards/${id}`);
    return res.data?.data ?? res.data;
  },

  lookupByPhone: async (phone, providerId = null) => {
    const params = { phone };
    if (providerId) {
      params.providerId = providerId;
      params.businessId = providerId;
    }
    const res = await apiClient.get("/gift-cards/lookup", { params });
    return res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/gift-cards", data);
    return res.data?.data ?? res.data;
  },

  updateStatus: async (id, statusData) => {
    const res = await apiClient.patch(`/gift-cards/${id}/status`, statusData);
    return res.data?.data ?? res.data;
  },

  redeem: async (id, data = {}) => {
    const res = await apiClient.patch(`/gift-cards/${id}/redeem`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/gift-cards/${id}`);
    return res.data?.data ?? res.data;
  },
};

export default giftCardsApi;
