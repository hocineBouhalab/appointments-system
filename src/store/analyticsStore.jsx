import { create } from "zustand";
import { analyticsService } from "../services/analyticsService";
import useUiStore from "./uiStore";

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
  currentMonthAvg: 0, // ✅ جديد: لحفظ المتوسط المحسوب حالياً


  totalRevenu: (uid) => {
    if (!uid) return;
    const unsub = analyticsService.fetchTotalRevenue(uid, (total) => {
      set({ total: total });
    });
    return unsub;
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
      const date = new Date(app.date);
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
      console.log("failed to send total to service", err);
      useUiStore.getState().showToast("Failed to update total revenue. Please try again.", "error");
    }
  },

  fetchTotalUser: (uid) => {
    try {
      const unsub = analyticsService.fetchTotalUser(uid, (data) => {
        set({ userData: data });
        console.log(data);
      });

      return unsub;
    } catch (err) {
      console.log("failed to load total from service", err);
      useUiStore.getState().showToast("Failed to load user analytics.", "error");
    }
  },
  
  updateUserDataName : async (uid, newName) => {
    try {
      await analyticsService.updateUserDataName(uid, newName);
    } catch (err) {
      console.log("failed to update name in service", err);
      useUiStore.getState().showToast("Failed to update name.", "error");
    }
  },

  updateUserDataPhone : async (uid, newPhone) => {
    try {
      await analyticsService.updateUserDataPhone(uid, newPhone);
    } catch (err) {
      console.log("failed to update phone in service", err);
      useUiStore.getState().showToast("Failed to update phone number.", "error");
    }
  },

  updateUserDataLanguage : async (uid, newLanguage) => {
    try {
      await analyticsService.updateUserDataLanguage(uid, newLanguage);
    } catch (err) {
      console.log("failed to update language in service", err);
      useUiStore.getState().showToast("Failed to update language.", "error");
    }
  },

  updateUserDataCurrency : async (uid, newCurrency) => {
    try {
      await analyticsService.updateUserDataCurrency(uid, newCurrency);
    } catch (err) {
      console.log("failed to update currency in service", err);
      useUiStore.getState().showToast("Failed to update currency.", "error");
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      await analyticsService.updateUserDataNotifications(uid, notificationsEnabled);
    } catch (err) {
      console.log("failed to update notifications setting in service", err);
      useUiStore.getState().showToast("Failed to update notification settings.", "error");
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    try {
      await analyticsService.updateWorkingHours(uid, workingHours);
    } catch (err) {
      console.log("failed to update working hours in store", err);
      useUiStore.getState().showToast("Failed to update working hours.", "error");
    }
  },

  updateHolidays: async (uid, holidays) => {
    try {
      await analyticsService.updateHolidays(uid, holidays);
    } catch (err) {
      console.log("failed to update holidays in store", err);
      useUiStore.getState().showToast("Failed to update holidays.", "error");
    }
  },

  updateSlotInterval: async (uid, interval) => {
    try {
      await analyticsService.updateSlotInterval(uid, interval);
    } catch (err) {
      console.log("failed to update slot interval in store", err);
      useUiStore.getState().showToast("Failed to update slot interval.", "error");
    }
  },

  updateCapacity: async (uid, capacity) => {
    try {
      await analyticsService.updateCapacity(uid, capacity);
    } catch (err) {
      console.log("failed to update capacity in store", err);
      useUiStore.getState().showToast("Failed to update capacity.", "error");
    }
  },

  updateUseFixedInterval: async (uid, useFixedInterval) => {
    try {
      await analyticsService.updateUseFixedInterval(uid, useFixedInterval);
    } catch (err) {
      console.log("failed to update useFixedInterval in store", err);
      useUiStore.getState().showToast("Failed to update interval settings.", "error");
    }
  },

  calcMonthlyAppointments: async (appointments, uid) => {
    const date = new Date();
    const month = date.getMonth();
    const year = date.getFullYear();
    const key = `${year}-${month}`;

    const filtredData = appointments.filter((app) => {
      return (
        new Date(app.date).getMonth() === month &&
        new Date(app.date).getFullYear() === year
      );
    });
    try {
      set({ currentMonthAppointments: filtredData }); // ✅ تحديث الحالة محلياً
      await analyticsService.updateCurrentAppointmens(uid, filtredData, key);
    } catch (err) {
      console.log("failed to send monthly appointments to service", err);
    }
  },

  calcMonthlyClients: async (clients, uid) => {
    console.log(clients);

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
      console.log("failed to send monthly clients to service", err);
    }
  },

  calcMonthlyAvg: async (appointments, uid) => {

    const date = new Date();
    const month = date.getMonth();
    const year = date.getFullYear();
    const key = `${year}-${month}`;

    const filtredApp = appointments.filter((app) => {
      return (
        new Date(app.date).getMonth() === month &&
        new Date(app.date).getFullYear() === year &&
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
    console.log(finalAvg);

    try {
      set({ currentMonthAvg: finalAvg }); // ✅ تحديث الحالة محلياً
      await analyticsService.updateCurrentAvg(uid, finalAvg, key);
    } catch (err) {
      console.log("failed sending avgRevenu to service", err);
    }
  },

  calcGrowth: (appointments) => {
    const rawData = get().userData;

    const userData =
      Array.isArray(rawData) && rawData.length > 0 ? rawData[0] : null;

    if (!userData || !userData.monthlyRevenu) {
      console.log("Calculation skipped: monthlyRevenu not found inside Array");
      return;
    }

    const date = new Date();
    const currentMonth = date.getMonth();
    const currentYear = date.getFullYear();
    const currentMonthRevenue = get().currentMonthRevenue; // ✅ استخدام الحالة المحلية بدلاً من الداتابيس

    const targetMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const targetYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    const filterAppointments = appointments.filter((app) => {
      const appDate = new Date(app.date);
      return (
        appDate.getMonth() === targetMonth &&
        appDate.getFullYear() === targetYear &&
        app.status === "confirmed"
      );
    });

    const totalLastMonth = filterAppointments.reduce((sum, item) => {
      return sum + (Number(item.price) || 0);
    }, 0);

    let finalPercentage = "0.00";
    if (totalLastMonth === 0) {
      finalPercentage = currentMonthRevenue > 0 ? "100.00" : "0.00";
    } else {
      const calcPercentage =
        ((currentMonthRevenue - totalLastMonth) / totalLastMonth) * 100;
      finalPercentage = calcPercentage.toFixed(2);
    }

    set({ growthPercent: finalPercentage });
  },

  calcAppointmentsGrowth: (appointments) => {
    const userData = get().userData;

    const date = new Date();
    const currentYear = date.getFullYear();
    const currentMonth = date.getMonth();
    console.log(`${currentYear}-${currentMonth}`);

    const targetYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const targetMonth = currentMonth === 0 ? 11 : currentMonth - 1;

    if (!appointments || userData.length === 0) {
      console.log("no appointments yet");
      return;
    }

    const lastMonthAppointments = appointments.filter((app) => {
      return (
        new Date(app.date).getMonth() === targetMonth &&
        new Date(app.date).getFullYear() === targetYear
      );
    }).length;

    if (!userData || userData.length === 0) {
      console.log("no data yet");
      return;
    }
    if (!userData[0]?.monthlyAppointments) {
      return;
    }
    const currentMonthAppointements = get().currentMonthAppointments; // ✅ استخدام الحالة المحلية

    let grouthPercentage = "0.00";
    if (lastMonthAppointments === 0) {
      grouthPercentage =
        currentMonthAppointements.length > 0 ? "100.00" : "0.00";
    } else {
      const calcPercentage =
        ((currentMonthAppointements.length - lastMonthAppointments) /
          lastMonthAppointments) *
        100;
      grouthPercentage = calcPercentage.toFixed(2);
    }

    set({ growthMonthPercent: grouthPercentage });
  },

  calcClientsGrowth: (clients) => {
    const userData = get().userData;

    if (!userData) {
      console.log("no data yet");
      return;
    }
    console.log(userData);

    const date = new Date();
    const currentYear = date.getFullYear();
    const currentMonth = date.getMonth();
    const targetMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const targetYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    const lastMonthClients = clients.filter((cl) => {
      return (
        new Date(cl.joinedAt).getMonth() === targetMonth &&
        new Date(cl.joinedAt).getFullYear === targetYear
      );
    }).length;

    if (!userData[0]?.monthlyClients) {
      return;
    }

    const currentMonthlyClients = get().currentMonthClients; // ✅ استخدام الحالة المحلية
    console.log(currentMonthlyClients);
    

    let grouthPercentage;

    if (lastMonthClients === 0) {
      grouthPercentage = currentMonthlyClients.length > 0 ? "100.00" : "0.00";
    } else {
      const calcPercentage =
        ((currentMonthlyClients.length - lastMonthClients) / lastMonthClients) * 100;
      grouthPercentage = calcPercentage.toFixed(2);
    }
    set({ growthMonthClPercent: grouthPercentage });
  },

  calcAvgGrowth: (appointments) => {
    const userData = get().userData;

    if (!userData) {
      console.log("no data yet");
      return;
    }

    const date = new Date();
    const month = date.getMonth();
    const year = date.getFullYear();
    const targetMonth = month === 0 ? 11 : month - 1;
    const targetyear = month === 0 ? year - 1 : year;

    const LastfiltredApp = appointments.filter((app) => {
      return (
        new Date(app.date).getMonth() === targetMonth &&
        new Date(app.date).getFullYear() === targetyear &&
        app.status === "confirmed"
      );
    });

    const finalFiltrage = LastfiltredApp.length === 0 ? [] : LastfiltredApp;

    const LastAvgRevenu = finalFiltrage.reduce((sum, item) => {
      return sum + Number(item.price);
    }, 0);

    const currentAvg = get().currentMonthAvg; // ✅ استخدام الحالة المحلية

    let avgPersentage;

    if (LastAvgRevenu === 0) {
      avgPersentage = currentAvg > 0 ? "100.00" : "0.00";
    } else {
      const calcPersentage = (currentAvg - LastAvgRevenu) / LastAvgRevenu;
      avgPersentage = calcPersentage.toFixed(2);
    }

    set({ growthMonthlyAvg: avgPersentage });
  },
}));

export default useAnalyticsStore;
