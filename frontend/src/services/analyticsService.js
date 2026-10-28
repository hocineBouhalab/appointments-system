import { businessApi } from "../api/businessApi";
import { authApi } from "../api/authApi";
import { reportsApi } from "../api/reportsApi";

export const analyticsService = {
  // Fetch dashboard summary directly from backend
  fetchTotalRevenue: (uid, onData) => {
    let isSubscribed = true;

    reportsApi
      .getSummary()
      .then((res) => {
        if (!isSubscribed) return;
        const total = Number(res?.revenue?.total || res?.totalRevenue || 0);
        if (typeof onData === "function") {
          onData(total);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch total revenue from API:", err);
      });

    return () => {
      isSubscribed = false;
    };
  },

  // Fetch complete business and owner profile
  fetchTotalUser: (uid, onData) => {
    let isSubscribed = true;

    businessApi
      .getProfile()
      .then((business) => {
        if (!isSubscribed) return;

        const owner = business?.owner || {};

        const mergedData = {
          ...business,
          ...owner,
          id: business?.id || uid,
          uid: business?.id || uid,
          authUid: owner?.id || uid,
          businessUid: business?.id || uid,
          displayName: business?.name || owner?.displayName || "",
          phone: owner?.phone || business?.phone || "",
          phoneCountry: owner?.phoneCountry || business?.phoneCountry || "SA",
          language: owner?.language || business?.language || "ar",
          currency: owner?.currency || business?.currency || "SAR",
          notificationsEnabled: business?.notificationsEnabled ?? true,
          slotInterval: business?.slotInterval ?? 30,
          useFixedInterval: business?.useFixedInterval ?? false,
          use12HourFormat: business?.use12HourFormat ?? false,
          useWorkerFilter: business?.useWorkerFilter ?? false,
          workingHours: business?.workingHours || {},
          holidays: business?.holidays || [],
          socialMedia: business?.socialMedia || {},
          whatsappTemplates: business?.whatsappTemplates || {},
          loyaltyProgram: business?.loyaltyProgram || { enabled: false, tiers: [] },
          coverImageURL: business?.coverImageURL || "",
          brandDescription: business?.brandDescription || "",
          role: owner?.role || "admin",
          isActive: business?.isActive ?? true,
        };

        if (typeof onData === "function") {
          onData([mergedData]);
        }
      })
      .catch((err) => {
        console.error("Error in fetchTotalUser API:", err);
      });

    return () => {
      isSubscribed = false;
    };
  },

  // Legacy stubs (backend automatically computes reports on demand)
  updateTotal: async () => {},
  updateCurrentAppointmens: async () => {},
  updateCurrentClients: async () => {},
  updateCurrentAvg: async () => {},

  // User and Business profile updates (delegated directly to REST APIs)
  updateUserDataName: (uid, newName) => authApi.updateMe({ displayName: newName }),
  updateUserDataPhone: (uid, newPhone) => authApi.updateMe({ phone: newPhone }),
  updateUserDataPhoneCountry: (uid, newCountry) => authApi.updateMe({ phoneCountry: newCountry }),
  updateUserDataLanguage: (uid, newLanguage) => authApi.updateMe({ language: newLanguage }),
  updateUserDataCurrency: (uid, newCurrency) => authApi.updateMe({ currency: newCurrency }),
  updateUserDataPhoto: (uid, photoURL) => authApi.updateMe({ photoURL }),

  updateUserDataNotifications: (uid, notificationsEnabled) =>
    businessApi.updateSettings({ notificationsEnabled: Boolean(notificationsEnabled) }),
  updateWorkingHours: (uid, workingHours) =>
    businessApi.updateWorkingHours({ workingHours }),
  updateHolidays: (uid, holidays) =>
    businessApi.updateHolidays({ holidays }),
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
