import apiClient from "./apiClient";

export const categoriesApi = {
  getAll: async () => {
    const res = await apiClient.get("/categories");
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/categories", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/categories/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/categories/${id}`);
    return res.data?.data ?? res.data;
  },
};

export default categoriesApi;
