import useUiStore from "../store/uiStore";
import publicBookingApi from "../api/publicBookingApi";

export const publicBookingService = {
  // Fetch the business owner's profile info (name, working hours, etc.)
  fetchProviderInfo: async (uid) => {
    try {
      if (!uid) throw new Error("No UID provided in URL");
      const data = await publicBookingApi.getBusinessInfo(uid);
      if (!data) return null;

      return {
        ...data,
        id: data.id,
        name: data.name,
        displayName: data.displayName || data.name || "Business Name",
        brandDescription: data.brandDescription || "",
        googleMapsUrl: data.googleMapsUrl || "",
        currency: data.currency || "SAR",
        workingHours: data.workingHours || {},
        holidays: data.holidays || [],
        slotInterval: data.slotInterval || 30,
        capacity: data.capacity ?? 1,
        useFixedInterval: data.useFixedInterval ?? true,
        use12HourFormat: data.use12HourFormat ?? false,
        useWorkerFilter: data.useWorkerFilter ?? false,
        promoCodeEnabled: data.promoCodeEnabled ?? true,
        photoURL: data.photoURL || data.logoURL || null,
        coverImageURL: data.coverImageURL || null,
        socialMedia: data.socialMedia || null,
        loyaltyProgram: data.loyaltyProgram || { enabled: false, tiers: [] },
        offers: Array.isArray(data.offers) ? data.offers : [],
      };
    } catch (err) {
      console.error("Critical error in fetchProviderInfo:", err);
      useUiStore
        .getState()
        .showToast("Failed to load provider information.", "error");
      throw err;
    }
  },

  // Fetch only active services for this provider
  fetchProviderServices: async (uid) => {
    const services = await publicBookingApi.getServices(uid);
    if (!Array.isArray(services)) {
      throw new Error("Invalid services response from server");
    }
    return services;
  },

  fetchBookedSlots: async (uid, date) => {
    try {
      const slots = await publicBookingApi.getBookedSlots(uid, date);
      return slots;
    } catch (err) {
      console.error("Failed to fetch booked slots:", err);
      return [];
    }
  },

  // Fetch backend-computed slot availability for public booking.
  // This is now the single source of truth for business rules.
  fetchAvailableSlots: async (
    uid,
    { date, serviceIds = [], packageId = null, excludeAppointmentId = null } = {},
  ) => {
    if (!uid || !date) {
      throw new Error("Business ID and date are required to load available slots");
    }

    const response = await publicBookingApi.getAvailableSlots(uid, {
      date,
      serviceIds: Array.isArray(serviceIds)
        ? serviceIds
        : [serviceIds].filter(Boolean),
      packageId,
      excludeAppointmentId,
    });

    const payload = Array.isArray(response)
      ? response
      : response?.availableSlots || response?.data;

    if (!Array.isArray(payload)) {
      throw new Error("Invalid available slots response from server");
    }
    return payload;
  },

  // Fetch active workers for a specific provider (public booking page)
  fetchPublicWorkers: async (uid) => {
    try {
      const workers = await publicBookingApi.getWorkers(uid);
      return workers;
    } catch (err) {
      console.error("Failed to fetch public workers:", err);
      return [];
    }
  },

  checkLoyaltyStatus: async (uid, phone) => {
    try {
      if (!uid || !phone) return null;
      return await publicBookingApi.getLoyaltyStatus(uid, phone);
    } catch (err) {
      console.warn("Failed to check public loyalty status:", err);
      return null;
    }
  },

  fetchPublicReviews: async (uid) => {
    try {
      return await publicBookingApi.getReviews(uid);
    } catch (err) {
      console.warn("Failed to fetch public reviews:", err);
      return { rating: 0, count: 0, reviews: [] };
    }
  },

  checkEligibleReview: async (uid, phone) => {
    try {
      return await publicBookingApi.getEligibleReview(uid, phone);
    } catch (err) {
      console.warn("Failed to check eligible review:", err);
      return { eligible: false, appointment: null, workers: [] };
    }
  },

  createPublicReview: async (uid, reviewData) => {
    return await publicBookingApi.createReview(uid, reviewData);
  },

  // Calculate authoritative price preview directly from backend
  getPricePreview: async (uid, previewData) => {
    try {
      if (!uid || !previewData) return null;
      return await publicBookingApi.getPricePreview(uid, previewData);
    } catch (err) {
      console.warn("Failed to fetch public price preview:", err);
      return null;
    }
  },

  createAppointment: async (appointmentData, uid) => {
    try {
      if (
        !appointmentData ||
        !appointmentData.date ||
        !appointmentData.time ||
        !appointmentData.name ||
        !appointmentData.number
      ) {
        return {
          success: false,
          message: "تفاصيل الحجز غير كاملة. الرجاء إعادة المحاولة.",
        };
      }

      const payload = {
        date: appointmentData.date,
        time: appointmentData.time,
        clientName: appointmentData.name,
        clientPhone: appointmentData.number,
        notes: appointmentData.customerNote || appointmentData.notes || "",
        serviceId: appointmentData.serviceId,
        workerId: appointmentData.workerId,
        services: Array.isArray(appointmentData.services)
          ? appointmentData.services.map((s) => ({
            ...s,
            serviceId: s.serviceId || s.id,
            quantity: s.quantity || s.selectedQuantity || 1,
          }))
          : appointmentData.services,
        packageId: appointmentData.packageId || undefined,
        packageWorkers: appointmentData.packageWorkers || {},
        promoCode: appointmentData.promoCode,
        giftCardId: appointmentData.giftCardId || undefined,
        giftCardServiceIndexes: appointmentData.giftCardServiceIndexes,
      };

      const res = await publicBookingApi.createBooking(uid, payload);
      return { success: true, id: res.data?.id || res.id };
    } catch (err) {
      console.error("Booking error:", err);
      const message =
        err.userMessage ||
        err.response?.data?.message ||
        "حدث خطأ غير متوقع أثناء إتمام الحجز. يرجى المحاولة مرة أخرى.";
      return { success: false, message };
    }
  },
};

export default publicBookingService;
