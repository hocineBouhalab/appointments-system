import apiClient from "./apiClient";

export const workersApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/workers", { params });
    return res.data?.data ?? res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/workers/${id}`);
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/workers", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/workers/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/workers/${id}`);
    return res.data?.data ?? res.data;
  },

  toggleActive: async (id) => {
    const res = await apiClient.patch(`/workers/${id}/toggle`);
    return res.data?.data ?? res.data;
  },
};

export default workersApi;
