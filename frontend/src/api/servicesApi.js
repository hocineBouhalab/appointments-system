import apiClient from "./apiClient";

export const servicesApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/services", { params });
    return res.data?.data ?? res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/services/${id}`);
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/services", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/services/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/services/${id}`);
    return res.data?.data ?? res.data;
  },

  reorder: async (orderedIds) => {
    const res = await apiClient.patch("/services/reorder", { orderedIds });
    return res.data?.data ?? res.data;
  },

  toggleActive: async (id) => {
    const res = await apiClient.patch(`/services/${id}/toggle`);
    return res.data?.data ?? res.data;
  },
};

export default servicesApi;
