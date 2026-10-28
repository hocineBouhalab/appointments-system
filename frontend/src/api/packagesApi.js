import apiClient from "./apiClient";

export const packagesApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/packages", { params });
    return res.data?.data ?? res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/packages/${id}`);
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/packages", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/packages/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/packages/${id}`);
    return res.data?.data ?? res.data;
  },

  toggle: async (id, data) => {
    const res = await apiClient.patch(`/packages/${id}/toggle`, data);
    return res.data?.data ?? res.data;
  },

  reorder: async (orderedIds) => {
    const res = await apiClient.patch("/packages/reorder", { orderedIds });
    return res.data?.data ?? res.data;
  },
};

export default packagesApi;
