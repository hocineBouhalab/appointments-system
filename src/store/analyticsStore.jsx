import { create } from "zustand";
import { analyticsService } from "../services/analyticsService";
import useUiStore from "./uiStore";
import { parseLocalDate } from "../services/timeUtils";

const useAnalyticsStore = create((set, get) => ({
  total: 0,
  AvgOrderValue: 0,
  userData: [],
  growthPercent: 0,
  growthMonthPercent: 0,
  growthMonthClPercent: 0,
  growthMonthlyAvg: 0,
  currentMonthRevenue: 0, // ✅ جديد: لحفظ الربح المحسوب حالياً
  currentMonthAppointments: [], // ✅ جديد: لحفظ المواعيد المحسوبة حالياً
  currentMonthClients: [], // ✅ جديد: لحفظ العملاء المحسوبين حالياً
  currentMonthAvg: 0,
  currency: "usd", // ✅ العملة الحالية للحساب


  revenueListenerCount: 0,
  unsubRevenue: null,
  currentUid: null,

  totalRevenu: (uid) => {
    if (!uid) return;

    let { revenueListenerCount, unsubRevenue, currentUid } = get();

    if (currentUid !== uid && currentUid !== null) {
      if (unsubRevenue) unsubRevenue();
      set({ total: 0, revenueListenerCount: 0, unsubRevenue: null });
      revenueListenerCount = 0;
    }

    const newCount = revenueListenerCount + 1;
    set({ revenueListenerCount: newCount, currentUid: uid });

    if (newCount === 1) {
      try {
        const unsub = analyticsService.fetchTotalRevenue(uid, (total) => {
          set({ total: total });
        });
        set({ unsubRevenue: unsub });
      } catch (err) {
        console.error("failed to fetch total revenue", err);
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().revenueListenerCount - 1;
        set({ revenueListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubRevenue;
          if (unsub) unsub();
          set({ unsubRevenue: null, revenueListenerCount: 0, currentUid: null });
        }
      }, 0);
    };
  },

  getAvgOrderValue: (appointments) => {
    const total = get().total;
    const confirmedCount = appointments.filter(
      (app) => app.status === "confirmed",
    ).length;

    let Avg;
    if (confirmedCount === 0) {
      Avg = 0;
    } else {
      Avg = (total / confirmedCount).toFixed(2);
    }
    set({ AvgOrderValue: Avg });
  },

  chartReport: (month, appointments) => {
    const currentYear = new Date().getFullYear();
    const filtreMonth = appointments.filter((app) => {
      const date = parseLocalDate(app.date);
      return (
        date.getMonth() === month &&
        currentYear === date.getFullYear() &&
        app.status === "confirmed"
      );
    });
    return filtreMonth.reduce((sum, item) => sum + Number(item.price), 0);
  },

  updateTotal: async (key, data, uid) => {
    try {
      const finalData = Number(data) === 0 ? 0 : Number(data);
      set({ currentMonthRevenue: finalData }); // ✅ تحديث الحالة محلياً
      await analyticsService.updateTotal(key, finalData, uid);
    } catch (err) {
      console.error("failed to send total to service", err);
      useUiStore.getState().showToast("Failed to update total revenue. Please try again.", "error");
    }
  },

  userListenerCount: 0,
  unsubUser: null,
  userUid: null,

  fetchTotalUser: (uid) => {
    if (!uid) return;

    let { userListenerCount, unsubUser, userUid } = get();

    if (userUid !== uid && userUid !== null) {
      if (unsubUser) unsubUser();
      set({ userData: [], currency: "usd", userListenerCount: 0, unsubUser: null });
      userListenerCount = 0;
    }

    const newCount = userListenerCount + 1;
    set({ userListenerCount: newCount, userUid: uid });

    if (newCount === 1) {
      try {
        const unsub = analyticsService.fetchTotalUser(uid, (data) => {
          set({ 
            userData: data,
            currency: data[0]?.currency || "usd" 
          });
        });
        set({ unsubUser: unsub });
      } catch (err) {
        console.error("failed to load total from service", err);
        useUiStore.getState().showToast("Failed to load user analytics.", "error");
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().userListenerCount - 1;
        set({ userListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubUser;
          if (unsub) unsub();
          set({ unsubUser: null, userListenerCount: 0, userUid: null });
        }
      }, 0);
    };
  },

  updateUserDataName: async (uid, newName) => {
    try {
      await analyticsService.updateUserDataName(uid, newName);
    } catch (err) {
      console.error("failed to update name in service", err);
      useUiStore.getState().showToast("Failed to update name.", "error");
    }
  },

  updateUserDataPhone: async (uid, newPhone) => {
    try {
      await analyticsService.updateUserDataPhone(uid, newPhone);
    } catch (err) {
      console.error("failed to update phone in service", err);
      useUiStore.getState().showToast("Failed to update phone number.", "error");
    }
  },

  updateUserDataLanguage: async (uid, newLanguage) => {
    try {
      await analyticsService.updateUserDataLanguage(uid, newLanguage);
    } catch (err) {
      console.error("failed to update language in service", err);
      useUiStore.getState().showToast("Failed to update language.", "error");
    }
  },

  updateUserDataCurrency: async (uid, newCurrency) => {
    try {
      await analyticsService.updateUserDataCurrency(uid, newCurrency);
    } catch (err) {
      console.error("failed to update currency in service", err);
      useUiStore.getState().showToast("Failed to update currency.", "error");
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      await analyticsService.updateUserDataNotifications(uid, notificationsEnabled);
    } catch (err) {
      console.error("failed to update notifications setting in service", err);
      useUiStore.getState().showToast("Failed to update notification settings.", "error");
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    try {
      await analyticsService.updateWorkingHours(uid, workingHours);
    } catch (err) {
      console.error("failed to update working hours in store", err);
      useUiStore.getState().showToast("Failed to update working hours.", "error");
    }
  },

  updateHolidays: async (uid, holidays) => {
    try {
      await analyticsService.updateHolidays(uid, holidays);
    } catch (err) {
      console.error("failed to update holidays in store", err);
      useUiStore.getState().showToast("Failed to update holidays.", "error");
    }
  },

  updateSlotInterval: async (uid, interval) => {
    try {
      await analyticsService.updateSlotInterval(uid, interval);
    } catch (err) {
      console.error("failed to update slot interval in store", err);
      useUiStore.getState().showToast("Failed to update slot interval.", "error");
    }
  },

  updateCapacity: async (uid, capacity) => {
    try {
      await analyticsService.updateCapacity(uid, capacity);
    } catch (err) {
      console.error("failed to update capacity in store", err);
      useUiStore.getState().showToast("Failed to update capacity.", "error");
    }
  },

  updateUseFixedInterval: async (uid, useFixedInterval) => {
    try {
      await analyticsService.updateUseFixedInterval(uid, useFixedInterval);
    } catch (err) {
      console.error("failed to update useFixedInterval in store", err);
      useUiStore.getState().showToast("Failed to update interval settings.", "error");
    }
  },

  updateUse12HourFormat: async (uid, use12HourFormat) => {
    try {
      await analyticsService.updateUse12HourFormat(uid, use12HourFormat);
    } catch (err) {
      console.error("failed to update use12HourFormat in store", err);
      useUiStore.getState().showToast("Failed to update time format settings.", "error");
    }
  },

  updateUseWorkerFilter: async (uid, useWorkerFilter) => {
    try {
      await analyticsService.updateUseWorkerFilter(uid, useWorkerFilter);
    } catch (err) {
      console.error("failed to update useWorkerFilter in store", err);
      useUiStore.getState().showToast("Failed to update worker filter settings.", "error");
    }
  },

  calcMonthlyAppointments: async (appointments, uid) => {
    const date = new Date();
    const month = date.getMonth();
    const year = date.getFullYear();
    const key = `${year}-${month}`;

    const filtredData = appointments.filter((app) => {
      return (
        parseLocalDate(app.date).getMonth() === month &&
        parseLocalDate(app.date).getFullYear() === year
      );
    });
    try {
      set({ currentMonthAppointments: filtredData }); // ✅ تحديث الحالة محلياً
      await analyticsService.updateCurrentAppointmens(uid, filtredData, key);
    } catch (err) {
      console.error("failed to send monthly appointments to service", err);
    }
  },

  calcMonthlyClients: async (clients, uid) => {
    console.info(clients);

    const date = new Date();
    const month = date.getMonth();
    const year = date.getFullYear();
    const key = `${year}-${month}`;

    const filtredClients = clients.filter((cl) => {
      return (
        new Date(cl.joinedAt).getMonth() === month &&
        new Date(cl.joinedAt).getFullYear() === year
      );
    });

    try {
      set({ currentMonthClients: filtredClients }); // ✅ تحديث الحالة محلياً
      await analyticsService.updateCurrentClients(uid, filtredClients, key);
    } catch (err) {
      console.error("failed to send monthly clients to service", err);
    }
  },

  calcMonthlyAvg: async (appointments, uid) => {

    const date = new Date();
    const month = date.getMonth();
    const year = date.getFullYear();
    const key = `${year}-${month}`;

    const filtredApp = appointments.filter((app) => {
      return (
        parseLocalDate(app.date).getMonth() === month &&
        parseLocalDate(app.date).getFullYear() === year &&
        app.status === "confirmed"
      );
    });

    const finalFiltrage = filtredApp.length === 0 ? [] : filtredApp;

    const avgRevenu = finalFiltrage.reduce((sum, item) => {
      return sum + Number(item.price);
    }, 0);

    let avg;
    if (filtredApp.length === 0) {
      avg = 0;
    } else {
      avg = avgRevenu / filtredApp.length;
    }

    const finalAvg = avg === 0 ? 0 : avg;
    console.info(finalAvg);

    try {
      set({ currentMonthAvg: finalAvg }); // ✅ تحديث الحالة محلياً
      await analyticsService.updateCurrentAvg(uid, finalAvg, key);
    } catch (err) {
      console.error("failed sending avgRevenu to service", err);
    }
  },

  calcGrowth: (appointments) => {
    if (!appointments) return;

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    // ✅ إيرادات الشهر الحالي (المواعيد المؤكدة فقط)
    const currentRevenue = appointments
      .filter((app) => {
        const appDate = parseLocalDate(app.date);
        return (
          appDate.getMonth() === currentMonth &&
          appDate.getFullYear() === currentYear &&
          app.status === "confirmed"
        );
      })
      .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    // إيرادات الشهر السابق
    const previousRevenue = appointments
      .filter((app) => {
        const appDate = parseLocalDate(app.date);
        return (
          appDate.getMonth() === previousMonth &&
          appDate.getFullYear() === previousYear &&
          app.status === "confirmed"
        );
      })
      .reduce((sum, item) => sum + (Number(item.price) || 0), 0);

    let finalPercentage = "0.00";
    if (previousRevenue === 0) {
      finalPercentage = currentRevenue > 0 ? "100.00" : "0.00";
    } else {
      finalPercentage = (((currentRevenue - previousRevenue) / previousRevenue) * 100).toFixed(2);
    }

    set({ growthPercent: finalPercentage });
  },

  calcAppointmentsGrowth: (appointments) => {
    if (!appointments) return;

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    // ✅ عدد مواعيد الشهر الحالي
    const currentCount = appointments.filter((app) => {
      const appDate = parseLocalDate(app.date);
      return appDate.getMonth() === currentMonth && appDate.getFullYear() === currentYear;
    }).length;

    // عدد مواعيد الشهر السابق
    const previousCount = appointments.filter((app) => {
      const appDate = parseLocalDate(app.date);
      return appDate.getMonth() === previousMonth && appDate.getFullYear() === previousYear;
    }).length;

    let growthPercentage = "0.00";
    if (previousCount === 0) {
      growthPercentage = currentCount > 0 ? "100.00" : "0.00";
    } else {
      growthPercentage = (((currentCount - previousCount) / previousCount) * 100).toFixed(2);
    }

    set({ growthMonthPercent: growthPercentage });
  },

  calcClientsGrowth: (clients) => {
    if (!clients) return;

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    // ✅ عدد عملاء الشهر الحالي
    const currentCount = clients.filter((cl) => {
      const joinDate = new Date(cl.joinedAt);
      return joinDate.getMonth() === currentMonth && joinDate.getFullYear() === currentYear;
    }).length;

    // عدد عملاء الشهر السابق
    const previousCount = clients.filter((cl) => {
      const joinDate = new Date(cl.joinedAt);
      return joinDate.getMonth() === previousMonth && joinDate.getFullYear() === previousYear;
    }).length;

    let growthPercentage = "0.00";
    if (previousCount === 0) {
      growthPercentage = currentCount > 0 ? "100.00" : "0.00";
    } else {
      growthPercentage = (((currentCount - previousCount) / previousCount) * 100).toFixed(2);
    }

    set({ growthMonthClPercent: growthPercentage });
  },

  calcAvgGrowth: (appointments) => {
    if (!appointments) return;

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const previousMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const previousYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    // ✅ متوسط سعر الشهر الحالي (المؤكدة فقط)
    const currentConfirmed = appointments.filter((app) => {
      const appDate = parseLocalDate(app.date);
      return (
        appDate.getMonth() === currentMonth &&
        appDate.getFullYear() === currentYear &&
        app.status === "confirmed"
      );
    });
    const currentTotal = currentConfirmed.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const currentAvg = currentConfirmed.length > 0 ? currentTotal / currentConfirmed.length : 0;

    // متوسط سعر الشهر السابق
    const previousConfirmed = appointments.filter((app) => {
      const appDate = parseLocalDate(app.date);
      return (
        appDate.getMonth() === previousMonth &&
        appDate.getFullYear() === previousYear &&
        app.status === "confirmed"
      );
    });
    const previousTotal = previousConfirmed.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const previousAvg = previousConfirmed.length > 0 ? previousTotal / previousConfirmed.length : 0;

    let avgPercentage = "0.00";
    if (previousAvg === 0) {
      avgPercentage = currentAvg > 0 ? "100.00" : "0.00";
    } else {
      avgPercentage = (((currentAvg - previousAvg) / previousAvg) * 100).toFixed(2);
    }

    set({ growthMonthlyAvg: avgPercentage });
  },

  updateUserDataPhoto: async (uid, photoURL) => {
    try {
      await analyticsService.updateUserDataPhoto(uid, photoURL);
    } catch (err) {
      console.error("failed to update photo in service", err);
      useUiStore.getState().showToast("Failed to update profile photo.", "error");
    }
  },

  updateUserSocialMedia: async (uid, socialMediaData) => {
    try {
      await analyticsService.updateUserSocialMedia(uid, socialMediaData);
    } catch (err) {
      console.error("failed to update social media in service", err);
      useUiStore.getState().showToast("Failed to update social media.", "error");
    }
  },

  updateUserOffers: async (uid, offers) => {
    try {
      await analyticsService.updateUserOffers(uid, offers);
    } catch (err) {
      console.error("failed to update offers in service", err);
      useUiStore.getState().showToast("Failed to update offers.", "error");
    }
  },

  updateUserCoverImage: async (uid, coverImageURL) => {
    try {
      await analyticsService.updateUserCoverImage(uid, coverImageURL);
      set((state) => ({
        user: state.user ? { ...state.user, coverImageURL } : null,
      }));
    } catch (err) {
      console.error("failed to update cover image in service", err);
      useUiStore.getState().showToast("Failed to update cover image.", "error");
    }
  },

  updateUserBrandDescription: async (uid, brandDescription) => {
    try {
      await analyticsService.updateUserBrandDescription(uid, brandDescription);
      set((state) => ({
        user: state.user ? { ...state.user, brandDescription } : null,
      }));
      useUiStore.getState().showToast("تم حفظ الوصف بنجاح", "success");
    } catch (err) {
      console.error("failed to update brand description in service", err);
      useUiStore.getState().showToast("Failed to update brand description.", "error");
    }
  },

  updateWhatsAppTemplates: async (uid, templates) => {
    try {
      await analyticsService.updateWhatsAppTemplates(uid, templates);
    } catch (err) {
      console.error("failed to update WhatsApp templates in store", err);
      useUiStore.getState().showToast("Failed to update WhatsApp templates.", "error");
    }
  },
}));

export default useAnalyticsStore;
