import { create } from "zustand";
import { analyticsService } from "../services/analyticsService";
import { reportsApi } from "../api/reportsApi";
import useUiStore from "./uiStore";
import { parseLocalDate } from "../services/timeUtils";

const getComparisonMonths = () => {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;
  return { currentMonth, currentYear, previousMonth, previousYear };
};

const calcPercentDiff = (current, previous) => {
  if (previous === 0) return current > 0 ? "100.00" : "0.00";
  return (((current - previous) / previous) * 100).toFixed(2);
};

const updateUserDataState = (set, partial) => {
  set((state) => {
    const current = state.userData[0] || {};
    const updated = { ...current, ...partial };
    return {
      userData: [updated],
      currency: updated.currency || state.currency,
    };
  });
};

const useAnalyticsStore = create((set, get) => ({
  total: 0,
  AvgOrderValue: 0,
  userData: [],
  growthPercent: 0,
  growthMonthPercent: 0,
  growthMonthClPercent: 0,
  growthMonthlyAvg: 0,
  currentMonthRevenue: 0,
  currentMonthAppointments: [],
  currentMonthClients: [],
  currentMonthAvg: 0,
  totalAppointments: 0,
  totalClients: 0,
  newClientsToday: 0,
  growthClientsPercent: 0,
  statusBreakdown: {},
  isLoadingSummary: true,
  summaryError: null,
  weeklyAppointments: [],
  currency: "SAR",
  currentUid: null,

  // ── Backend Summary Fetch ─────────────────────────────────────
  fetchSummaryReport: async () => {
    set({ isLoadingSummary: true, summaryError: null });
    try {
      const summary = await reportsApi.getSummary();
      if (summary) {
        set({
          isLoadingSummary: false,
          summaryError: null,
          total: Number(summary.totalRevenue || 0),
          currentMonthRevenue: Number(summary.currentMonthRevenue || 0),
          AvgOrderValue: Number(summary.avgOrderValue || 0),
          totalAppointments: Number(summary.totalAppointments || 0),
          totalClients: Number(summary.totalClients || 0),
          newClientsToday: Number(summary.newClientsToday || 0),
          growthClientsPercent: summary.growthClients || 0,
          statusBreakdown: summary.statusBreakdown || {},
          weeklyAppointments: summary.weeklyAppointments || [],
          growthPercent: summary.growthRevenue || 0,
          growthMonthPercent: summary.growthAppointments || 0,
          growthMonthlyAvg: summary.growthAvgOrderValue || 0,
        });
      } else {
        set({ isLoadingSummary: false, summaryError: null });
      }
    } catch (err) {
      console.warn("Failed to fetch backend summary report:", err);
      set({
        isLoadingSummary: false,
        summaryError:
          err?.userMessage ||
          err?.message ||
          "Failed to load dashboard summary.",
      });
    }
  },

  // ── Client-side Helpers (kept for instant reactive UI) ────────
  computeTotalFromAppointments: (appointments) => {
    if (!appointments || !Array.isArray(appointments)) {
      set({ total: 0 });
      return;
    }
    const confirmedData = appointments.filter((item) => item.status === "confirmed");
    const total = confirmedData.reduce((sum, item) => sum + Number(item.price || 0), 0);
    set({ total });
  },

  getAvgOrderValue: (appointments) => {
    const total = get().total;
    const confirmedCount = (appointments || []).filter((app) => app.status === "confirmed").length;
    set({ AvgOrderValue: confirmedCount > 0 ? (total / confirmedCount).toFixed(2) : 0 });
  },

  chartReport: (month, appointments) => {
    const currentYear = new Date().getFullYear();
    const filtreMonth = (appointments || []).filter((app) => {
      const date = parseLocalDate(app.date);
      return (
        date.getMonth() === month &&
        currentYear === date.getFullYear() &&
        app.status === "confirmed"
      );
    });
    return filtreMonth.reduce((sum, item) => sum + Number(item.price || 0), 0);
  },

  updateTotal: async (key, data) => {
    set({ currentMonthRevenue: Number(data) || 0 });
  },

  // ── Business Profile Fetching ─────────────────────────────────
  userListenerCount: 0,
  unsubUser: null,
  userUid: null,

  fetchTotalUser: (uid) => {
    if (!uid) return () => { };

    let cancelled = false;

    const load = async () => {
      try {
        set({ userListenerCount: 1, userUid: uid });
        const data = await analyticsService.fetchTotalUser(uid);
        if (cancelled) return;
        set({
          userData: data || [],
          currency: data?.[0]?.currency || "SAR",
          userListenerCount: 0,
          unsubUser: null,
        });
      } catch (err) {
        if (cancelled) return;
        console.error("failed to load user profile in analyticsStore:", err);
        set({ userListenerCount: 0, unsubUser: null });
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  },

  // ── Settings Updates (REST API + Local State Synchronization) ──
  updateUserDataName: async (uid, newName) => {
    try {
      await analyticsService.updateUserDataName(uid, newName);
      updateUserDataState(set, { displayName: newName });
    } catch {
      useUiStore.getState().showToast("Failed to update name.", "error");
    }
  },

  updateBusinessName: async (uid, name) => {
    try {
      const business = await analyticsService.updateBusinessName(uid, name);
      updateUserDataState(set, { name: business.name, slug: business.slug });
      return true;
    } catch (error) {
      console.error("Failed to update salon name:", error);
      useUiStore.getState().showToast("Failed to update salon name.", "error");
      return false;
    }
  },

  updateBusinessGoogleMapsUrl: async (uid, googleMapsUrl) => {
    try {
      const business = await analyticsService.updateBusinessGoogleMapsUrl(
        uid,
        googleMapsUrl,
      );
      updateUserDataState(set, {
        googleMapsUrl: business.googleMapsUrl || googleMapsUrl || "",
      });
      return true;
    } catch (error) {
      console.error("Failed to update Google Maps URL:", error);
      useUiStore
        .getState()
        .showToast("Failed to update Google Maps location.", "error");
      return false;
    }
  },

  updateBusinessAddress: async (uid, address) => {
    try {
      const business = await analyticsService.updateBusinessAddress(uid, address);
      updateUserDataState(set, { address: business.address || "" });
      return true;
    } catch (error) {
      console.error("Failed to update salon address:", error);
      useUiStore
        .getState()
        .showToast("Failed to update salon address.", "error");
      return false;
    }
  },

  updateUserDataPhone: async (uid, newPhone) => {
    try {
      await analyticsService.updateUserDataPhone(uid, newPhone);
      updateUserDataState(set, { phone: newPhone });
      return true;
    } catch {
      useUiStore.getState().showToast("Failed to update phone number.", "error");
      return false;
    }
  },

  updateUserDataPhoneCountry: async (uid, newCountry) => {
    try {
      await analyticsService.updateUserDataPhoneCountry(uid, newCountry);
      updateUserDataState(set, { phoneCountry: newCountry });
    } catch {
      useUiStore.getState().showToast("Failed to update phone country.", "error");
    }
  },

  updateUserDataLanguage: async (uid, newLanguage) => {
    try {
      await analyticsService.updateUserDataLanguage(uid, newLanguage);
      updateUserDataState(set, { language: newLanguage });
    } catch {
      useUiStore.getState().showToast("Failed to update language.", "error");
    }
  },

  updateUserDataCurrency: async (uid, newCurrency) => {
    try {
      await analyticsService.updateUserDataCurrency(uid, newCurrency);
      updateUserDataState(set, { currency: newCurrency });
    } catch {
      useUiStore.getState().showToast("Failed to update currency.", "error");
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      await analyticsService.updateUserDataNotifications(uid, notificationsEnabled);
      updateUserDataState(set, { notificationsEnabled });
    } catch {
      useUiStore.getState().showToast("Failed to update notification settings.", "error");
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    await analyticsService.updateWorkingHours(uid, workingHours);
    updateUserDataState(set, { workingHours });
  },

  updateHolidays: async (uid, holidays) => {
    try {
      await analyticsService.updateHolidays(uid, holidays);
      updateUserDataState(set, { holidays });
    } catch {
      useUiStore.getState().showToast("Failed to update holidays.", "error");
    }
  },

  updateSlotInterval: async (uid, interval) => {
    try {
      await analyticsService.updateSlotInterval(uid, interval);
      updateUserDataState(set, { slotInterval: Number(interval) });
    } catch {
      useUiStore.getState().showToast("Failed to update slot interval.", "error");
    }
  },

  updateCapacity: async (uid, capacity) => {
    try {
      await analyticsService.updateCapacity(uid, capacity);
      updateUserDataState(set, { capacity: Number(capacity) });
    } catch {
      useUiStore.getState().showToast("Failed to update capacity.", "error");
    }
  },

  updateUseFixedInterval: async (uid, useFixedInterval) => {
    try {
      await analyticsService.updateUseFixedInterval(uid, useFixedInterval);
      updateUserDataState(set, { useFixedInterval });
    } catch {
      useUiStore.getState().showToast("Failed to update interval settings.", "error");
    }
  },

  updateUse12HourFormat: async (uid, use12HourFormat) => {
    try {
      await analyticsService.updateUse12HourFormat(uid, use12HourFormat);
      updateUserDataState(set, { use12HourFormat });
    } catch {
      useUiStore.getState().showToast("Failed to update time format settings.", "error");
    }
  },

  updateUseWorkerFilter: async (uid, useWorkerFilter) => {
    try {
      await analyticsService.updateUseWorkerFilter(uid, useWorkerFilter);
      updateUserDataState(set, { useWorkerFilter });
    } catch {
      useUiStore.getState().showToast("Failed to update worker filter settings.", "error");
    }
  },

  updatePromoCodeEnabled: async (uid, promoCodeEnabled) => {
    try {
      await analyticsService.updatePromoCodeEnabled(uid, promoCodeEnabled);
      updateUserDataState(set, { promoCodeEnabled });
      return true;
    } catch {
      useUiStore.getState().showToast("Failed to update promo code settings.", "error");
      return false;
    }
  },

  updateUserDataPhoto: async (uid, photoURL) => {
    try {
      await analyticsService.updateUserDataPhoto(uid, photoURL);
      updateUserDataState(set, { photoURL });
      return true;
    } catch {
      useUiStore.getState().showToast("Failed to update profile photo.", "error");
      return false;
    }
  },

  updateUserSocialMedia: async (uid, socialMediaData) => {
    try {
      await analyticsService.updateUserSocialMedia(uid, socialMediaData);
      updateUserDataState(set, { socialMedia: socialMediaData });
    } catch {
      useUiStore.getState().showToast("Failed to update social media.", "error");
    }
  },

  updateUserCoverImage: async (uid, coverImageURL) => {
    try {
      await analyticsService.updateUserCoverImage(uid, coverImageURL);
      updateUserDataState(set, { coverImageURL });
      return true;
    } catch {
      useUiStore.getState().showToast("Failed to update cover image.", "error");
      return false;
    }
  },

  updateUserBrandDescription: async (uid, brandDescription) => {
    try {
      await analyticsService.updateUserBrandDescription(uid, brandDescription);
      updateUserDataState(set, { brandDescription });
      return true;
    } catch {
      useUiStore.getState().showToast("Failed to update brand description.", "error");
      return false;
    }
  },

  updateWhatsAppTemplates: async (uid, templates) => {
    try {
      await analyticsService.updateWhatsAppTemplates(uid, templates);
      updateUserDataState(set, { whatsappTemplates: templates });
    } catch {
      useUiStore.getState().showToast("Failed to update WhatsApp templates.", "error");
    }
  },

  // ── Growth Calculations (Instant Local Helpers) ───────────────
  calcMonthlyAppointments: (appointments) => {
    set({ currentMonthAppointments: appointments || [] });
  },

  calcMonthlyClients: (clients) => {
    set({ currentMonthClients: clients || [] });
  },

  calcMonthlyAvg: (appointments) => {
    const list = appointments || [];
    const confirmed = list.filter((a) => a.status === "confirmed");
    const rev = confirmed.reduce((sum, item) => sum + Number(item.price || 0), 0);
    const avg = confirmed.length > 0 ? rev / confirmed.length : 0;
    set({ currentMonthAvg: avg });
  },

  calcGrowth: (appointments) => {
    if (!appointments) return;
    const { currentMonth, currentYear, previousMonth, previousYear } = getComparisonMonths();
    const sumRevenue = (m, y) =>
      appointments
        .filter((app) => {
          const appDate = parseLocalDate(app.date);
          return appDate.getMonth() === m && appDate.getFullYear() === y && app.status === "confirmed";
        })
        .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    const currentRevenue = sumRevenue(currentMonth, currentYear);
    const previousRevenue = sumRevenue(previousMonth, previousYear);
    set({ growthPercent: calcPercentDiff(currentRevenue, previousRevenue) });
  },

  calcAppointmentsGrowth: (appointments) => {
    if (!appointments) return;
    const { currentMonth, currentYear, previousMonth, previousYear } = getComparisonMonths();
    const countApp = (m, y) =>
      appointments.filter((app) => {
        const appDate = parseLocalDate(app.date);
        return appDate.getMonth() === m && appDate.getFullYear() === y;
      }).length;

    set({
      growthMonthPercent: calcPercentDiff(countApp(currentMonth, currentYear), countApp(previousMonth, previousYear)),
    });
  },

  calcClientsGrowth: (clients) => {
    if (!clients) return;
    const { currentMonth, currentYear, previousMonth, previousYear } = getComparisonMonths();
    const countClients = (m, y) =>
      clients.filter((cl) => {
        const joinDate = new Date(cl.joinedAt || cl.createdAt);
        return joinDate.getMonth() === m && joinDate.getFullYear() === y;
      }).length;

    set({
      growthMonthClPercent: calcPercentDiff(countClients(currentMonth, currentYear), countClients(previousMonth, previousYear)),
    });
  },

  calcAvgGrowth: (appointments) => {
    if (!appointments) return;
    const { currentMonth, currentYear, previousMonth, previousYear } = getComparisonMonths();
    const getAvg = (m, y) => {
      const confirmed = appointments.filter((app) => {
        const appDate = parseLocalDate(app.date);
        return appDate.getMonth() === m && appDate.getFullYear() === y && app.status === "confirmed";
      });
      const total = confirmed.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
      return confirmed.length > 0 ? total / confirmed.length : 0;
    };

    set({
      growthMonthlyAvg: calcPercentDiff(getAvg(currentMonth, currentYear), getAvg(previousMonth, previousYear)),
    });
  },
}));

export default useAnalyticsStore;
