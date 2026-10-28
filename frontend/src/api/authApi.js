import apiClient from "./apiClient";

export const authApi = {
  login: async (credentials) => {
    const res = await apiClient.post("/auth/login", credentials);
    return res.data?.data ?? res.data;
  },

  register: async (userData) => {
    const res = await apiClient.post("/auth/register", userData);
    return res.data?.data ?? res.data;
  },

  logout: async () => {
    const res = await apiClient.post("/auth/logout");
    return res.data?.data ?? res.data;
  },

  getMe: async () => {
    const res = await apiClient.get("/auth/me");
    return res.data?.data ?? res.data;
  },

  updateMe: async (updateData) => {
    const res = await apiClient.patch("/auth/me", updateData);
    return res.data?.data ?? res.data;
  },

  changePassword: async (passwordData) => {
    const res = await apiClient.patch("/auth/change-password", passwordData);
    return res.data?.data ?? res.data;
  },
};

export default authApi;
