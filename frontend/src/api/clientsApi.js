import apiClient from "./apiClient";

export const clientsApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/clients", { params });
    return res.data?.data ?? res.data;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/clients/${id}`);
    return res.data?.data ?? res.data;
  },

  lookupByPhone: async (phone) => {
    const res = await apiClient.get("/clients/lookup", { params: { phone } });
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/clients", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/clients/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/clients/${id}`);
    return res.data?.data ?? res.data;
  },
};

export default clientsApi;
