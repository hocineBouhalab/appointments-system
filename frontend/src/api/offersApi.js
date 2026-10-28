import apiClient from "./apiClient";

export const offersApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/offers", { params });
    return res.data?.data ?? res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/offers/${id}`);
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/offers", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/offers/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/offers/${id}`);
    return res.data?.data ?? res.data;
  },

  toggle: async (id) => {
    const res = await apiClient.patch(`/offers/${id}/toggle`);
    return res.data?.data ?? res.data;
  },

  calculateDiscount: async (params) => {
    const res = await apiClient.get("/offers/calculate-discount", { params });
    return res.data?.data ?? res.data;
  },
};

export default offersApi;
