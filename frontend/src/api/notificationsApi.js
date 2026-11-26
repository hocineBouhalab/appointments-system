import apiClient from "./apiClient";

export const notificationsApi = {
  getAll: async (params = {}) => {
    const res = await apiClient.get("/notifications", { params });
    return res.data?.data ?? res.data;
  },

  markAsRead: async (id) => {
    const res = await apiClient.patch(`/notifications/${id}/read`);
    return res.data?.data ?? res.data;
  },

  markAllAsRead: async () => {
    const res = await apiClient.patch("/notifications/read-all");
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/notifications/${id}`);
    return res.data?.data ?? res.data;
  },

  clearAll: async () => {
    const res = await apiClient.delete("/notifications/clear");
    return res.data?.data ?? res.data;
  },
};

export default notificationsApi;
