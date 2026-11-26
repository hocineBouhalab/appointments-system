import apiClient from "./apiClient";

export const appointmentsApi = {
  // ── List & CRUD ──────────────────────────────────────
  getAll: async (params = {}) => {
    const res = await apiClient.get("/appointments", { params });
    const list = res.data?.data ?? res.data;
    if (Array.isArray(list)) {
      list.total = res.data?.total ?? list.length;
      list.page = res.data?.page ?? 1;
      list.totalPages = res.data?.totalPages ?? 1;
    }
    return list;
  },

  getById: async (id) => {
    const res = await apiClient.get(`/appointments/${id}`);
    return res.data?.data ?? res.data;
  },

  create: async (data) => {
    const res = await apiClient.post("/appointments", data);
    return res.data?.data ?? res.data;
  },

  update: async (id, data) => {
    const res = await apiClient.patch(`/appointments/${id}`, data);
    return res.data?.data ?? res.data;
  },

  delete: async (id) => {
    const res = await apiClient.delete(`/appointments/${id}`);
    return res.data?.data ?? res.data;
  },

  // ── Status Update ────────────────────────────────────
  updateStatus: async (id, statusData) => {
    const res = await apiClient.patch(`/appointments/${id}/status`, statusData);
    return res.data?.data ?? res.data;
  },

  // ── Slot & Worker Availability (Dashboard) ───────────
  getAvailableSlots: async (params) => {
    const res = await apiClient.get("/appointments/available-slots", { params });
    return res.data?.data ?? res.data;
  },

  getAvailableWorkers: async (params) => {
    const res = await apiClient.get("/appointments/available-workers", { params });
    return res.data?.data ?? res.data;
  },
};

export default appointmentsApi;
