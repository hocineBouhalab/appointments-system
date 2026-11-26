import apiClient from "./apiClient";

export const reportsApi = {
  getSummary: async (params = {}) => {
    const res = await apiClient.get("/reports/summary", { params });
    return res.data?.data ?? res.data;
  },

  getMonthly: async (params = {}) => {
    const res = await apiClient.get("/reports/monthly", { params });
    return res.data?.data ?? res.data;
  },

  getTopServices: async (params = {}) => {
    const res = await apiClient.get("/reports/top-services", { params });
    return res.data?.data ?? res.data;
  },

  getServiceBreakdown: async (params = {}) => {
    const res = await apiClient.get("/reports/service-breakdown", { params });
    return res.data?.data ?? res.data;
  },
};

export default reportsApi;
