import apiClient from "./apiClient";

export const publicBookingApi = {
  /**
   * Fetch business profile (name, cover, working hours, holidays, slot interval)
   */
  getBusinessInfo: async (businessId) => {
    const res = await apiClient.get(`/public/${businessId}/info`);
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch active services for public booking page
   */
  getServices: async (businessId) => {
    const res = await apiClient.get(`/public/${businessId}/services`);
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch active packages for public booking page
   */
  getPackages: async (businessId) => {
    const res = await apiClient.get(`/public/${businessId}/packages`);
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch active offers for public booking page
   */
  getOffers: async (businessId) => {
    const res = await apiClient.get(`/public/${businessId}/offers`);
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch active workers with specializations for public booking page
   */
  getWorkers: async (businessId) => {
    const res = await apiClient.get(`/public/${businessId}/workers`);
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch computed available time slots for a given date
   */
  getAvailableSlots: async (
    businessId,
    { date, serviceIds = [], packageId, excludeAppointmentId },
  ) => {
    const params = { date };
    if (serviceIds.length > 0) {
      params.serviceIds = serviceIds.join(",");
    }
    if (packageId) {
      params.packageId = packageId;
    }
    if (excludeAppointmentId) {
      params.excludeAppointmentId = excludeAppointmentId;
    }
    const res = await apiClient.get(`/public/${businessId}/available-slots`, {
      params,
    });
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch booked slots for a date (for UI schedule checking)
   */
  getBookedSlots: async (businessId, date) => {
    const res = await apiClient.get(`/public/${businessId}/booked-slots`, {
      params: { date },
    });
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch available workers for a specific slot and service
   */
  getAvailableWorkers: async (
    businessId,
    { date, time, serviceId, duration },
  ) => {
    const params = { date, time, serviceId };
    if (duration) params.duration = duration;
    const res = await apiClient.get(`/public/${businessId}/available-workers`, {
      params,
    });
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch announcement banner
   */
  getAdvertisement: async (businessId) => {
    const res = await apiClient.get(`/public/${businessId}/advertisement`);
    return res.data?.data ?? res.data;
  },

  /**
   * Fetch client loyalty tier and qualification for public booking page
   */
  getLoyaltyStatus: async (businessId, phone) => {
    const res = await apiClient.get(`/public/${businessId}/loyalty-status`, {
      params: { phone },
    });
    return res.data?.data ?? res.data;
  },

  /**
   * Preview booking price calculation with discounts, loyalty, and offers
   */
  getPricePreview: async (businessId, previewData) => {
    const res = await apiClient.post(
      `/public/${businessId}/price-preview`,
      previewData,
    );
    return res.data?.data ?? res.data;
  },

  /**
   * Create public appointment
   */
  createBooking: async (businessId, bookingData) => {
    const res = await apiClient.post(`/public/${businessId}/book`, bookingData);
    return res.data?.data ?? res.data;
  },
};

export default publicBookingApi;
