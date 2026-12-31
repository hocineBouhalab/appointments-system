import { businessApi } from "../api/businessApi";
import { authApi } from "../api/authApi";
import { reportsApi } from "../api/reportsApi";

export const analyticsService = {
  // Fetch dashboard summary directly from backend
  fetchTotalRevenue: async (uid, onData) => {
    try {
      const res = await reportsApi.getSummary();
      const total = Number(res?.revenue?.total || res?.totalRevenue || 0);
      if (typeof onData === "function") {
        onData(total);
      }
      return total;
    } catch (err) {
      console.error("Failed to fetch total revenue from API:", err);
      if (typeof onData === "function") {
        onData(0);
      }
      return 0;
    }
  },

  // Fetch complete business and owner profile
  fetchTotalUser: async (uid, onData) => {
    try {
      const business = await businessApi.getProfile();
      const owner = business?.owner || {};

      const mergedData = {
        ...business,
        ...owner,
        id: business?.id || uid,
        uid: business?.id || uid,
        authUid: owner?.id || uid,
        businessUid: business?.id || uid,
        email: owner?.email || business?.email || business?.owner?.email || "",
        displayName: owner?.displayName || business?.displayName || business?.name || "",
        phone: owner?.phone || business?.phone || "",
        phoneCountry: owner?.phoneCountry || business?.phoneCountry || "SA",
        language: owner?.language || business?.language || "ar",
        currency: owner?.currency || business?.currency || "SAR",
        notificationsEnabled: business?.notificationsEnabled ?? true,
        slotInterval: business?.slotInterval ?? 30,
        useFixedInterval: business?.useFixedInterval ?? false,
        use12HourFormat: business?.use12HourFormat ?? false,
        useWorkerFilter: business?.useWorkerFilter ?? false,
        promoCodeEnabled: business?.promoCodeEnabled ?? true,
        workingHours: business?.workingHours || {},
        holidays: business?.holidays || [],
        socialMedia: business?.socialMedia || {},
        whatsappTemplates: business?.whatsappTemplates || {},
        loyaltyProgram: {
          enabled: Boolean(business?.loyaltyProgram?.enabled),
          tiers: Array.isArray(business?.loyaltyProgram?.tiers)
            ? business.loyaltyProgram.tiers
            : [],
          kidsDiscount: business?.loyaltyProgram?.kidsDiscount || {
            enabled: false,
            percentage: 0,
            label: "",
          },
          discountApplyMode:
            business?.loyaltyProgram?.discountApplyMode ||
            "all_after_threshold",
        },
        coverImageURL: business?.coverImageURL || "",
        brandDescription: business?.brandDescription || "",
        slug: business?.slug || "",
        role: owner?.role || "admin",
        isActive: business?.isActive ?? true,
      };

      if (typeof onData === "function") {
        onData([mergedData]);
      }

      return [mergedData];
    } catch (err) {
      console.error("Error in fetchTotalUser API:", err);
      if (typeof onData === "function") {
        onData([]);
      }
      return [];
    }
  },

  // User and Business profile updates (delegated directly to REST APIs)
  updateUserDataName: (uid, newName) =>
    authApi.updateMe({ displayName: newName }),
  updateBusinessName: (uid, name) => businessApi.updateProfile({ name }),
  updateBusinessGoogleMapsUrl: (uid, googleMapsUrl) =>
    businessApi.updateProfile({ googleMapsUrl }),
  updateBusinessAddress: (uid, address) =>
    businessApi.updateProfile({ address }),
  updateUserDataPhone: (uid, newPhone) => authApi.updateMe({ phone: newPhone }),
  updateUserDataPhoneCountry: (uid, newCountry) =>
    authApi.updateMe({ phoneCountry: newCountry }),
  updateUserDataLanguage: (uid, newLanguage) =>
    authApi.updateMe({ language: newLanguage }),
  updateUserDataCurrency: (uid, newCurrency) =>
    authApi.updateMe({ currency: newCurrency }),
  updateUserDataPhoto: (uid, photoURL) => authApi.updateMe({ photoURL }),

  updateUserDataNotifications: (uid, notificationsEnabled) =>
    businessApi.updateSettings({
      notificationsEnabled: Boolean(notificationsEnabled),
    }),
  updateWorkingHours: (uid, workingHours) =>
    businessApi.updateWorkingHours({ workingHours }),
  updateHolidays: (uid, holidays) => businessApi.updateHolidays({ holidays }),
  updateSlotInterval: (uid, interval) =>
    businessApi.updateSettings({ slotInterval: Number(interval) }),
  updateCapacity: (uid, capacity) =>
    businessApi.updateSettings({ capacity: Number(capacity) }),
  updateUseFixedInterval: (uid, useFixedInterval) =>
    businessApi.updateSettings({ useFixedInterval: Boolean(useFixedInterval) }),
  updateUse12HourFormat: (uid, use12HourFormat) =>
    businessApi.updateSettings({ use12HourFormat: Boolean(use12HourFormat) }),
  updateUseWorkerFilter: (uid, useWorkerFilter) =>
    businessApi.updateSettings({ useWorkerFilter: Boolean(useWorkerFilter) }),
  updatePromoCodeEnabled: (uid, promoCodeEnabled) =>
    businessApi.updateSettings({ promoCodeEnabled: Boolean(promoCodeEnabled) }),
  updateUserSocialMedia: (uid, socialMediaData) =>
    businessApi.updateSocialMedia({ socialMedia: socialMediaData }),
  updateWhatsAppTemplates: (uid, templates) =>
    businessApi.updateWhatsappTemplates({ whatsappTemplates: templates }),
  updateUserCoverImage: (uid, coverImageURL) =>
    businessApi.updateProfile({ coverImageURL }),
  updateUserBrandDescription: (uid, brandDescription) =>
    businessApi.updateProfile({ brandDescription }),
};

export default analyticsService;
