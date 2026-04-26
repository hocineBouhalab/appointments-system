import { create } from "zustand";
import { analyticsService } from "../services/analyticsService";

const useAnalyticsStore = create((set, get) => ({
  total: 0,
  AvgOrderValue: 0,
  userData: [],
  grouthPercent: 0,
  grouthMonthPercent: 0,
  grouthMonthClPercent: 0,
  grouthMonthlyAvg: 0,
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
    }
  },

  fetchTotalUser: (uid) => {
    try {
      const unsub = analyticsService.fetchTotalUser(uid, (data) => {
        set({ userData: data });
        console.log(data);
      });

      return unsub;
    } catch {
      console.log("failed to load total from service");
    }
  },
  
  updateUserDataName : async (uid, newName) => {
    try {
      await analyticsService.updateUserDataName(uid, newName);
    } catch {
      console.log("failed to update name in service");
    }
  },

  updateUserDataPhone : async (uid, newPhone) => {
    try {
      await analyticsService.updateUserDataPhone(uid, newPhone);
    } catch {
      console.log("failed to update phone in service");
    }
  },

  updateUserDataLanguage : async (uid, newLanguage) => {
    try {
      await analyticsService.updateUserDataLanguage(uid, newLanguage);
    } catch {
      console.log("failed to update language in service");
    }
  },

  updateUserDataCurrency : async (uid, newCurrency) => {
    try {
      await analyticsService.updateUserDataCurrency(uid, newCurrency);
    } catch {
      console.log("failed to update currency in service");
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      await analyticsService.updateUserDataNotifications(uid, notificationsEnabled);
    } catch {
      console.log("failed to update notifications setting in service");
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    try {
      await analyticsService.updateWorkingHours(uid, workingHours);
    } catch {
      console.log("failed to update working hours in store");
    }
  },

  updateHolidays: async (uid, holidays) => {
    try {
      await analyticsService.updateHolidays(uid, holidays);
    } catch {
      console.log("failed to update holidays in store");
    }
  },

  updateSlotInterval: async (uid, interval) => {
    try {
      await analyticsService.updateSlotInterval(uid, interval);
    } catch {
      console.log("failed to update slot interval in store");
    }
  },

  updateCapacity: async (uid, capacity) => {
    try {
      await analyticsService.updateCapacity(uid, capacity);
    } catch {
      console.log("failed to update capacity in store");
    }
  },

  updateUseFixedInterval: async (uid, useFixedInterval) => {
    try {
      await analyticsService.updateUseFixedInterval(uid, useFixedInterval);
    } catch {
      console.log("failed to update useFixedInterval in store");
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
    } catch {
      console.log("failed to send monthly appointments to service");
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
    } catch {
      console.log("failed to send monthly clients to service");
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
    } catch {
      console.log("failed sending avgRevenu to service");
    }
  },

  calcGrouth: (appointments) => {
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

    set({ grouthPercent: finalPercentage });
  },

  calcAppointmentsGrouth: (appointments) => {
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

    set({ grouthMonthPercent: grouthPercentage });
  },

  calcClientsGrouth: (clients) => {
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
    set({ grouthMonthClPercent: grouthPercentage });
  },

  calcAvgGrouth: (appointments) => {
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

    set({ grouthMonthlyAvg: avgPersentage });
  },
}));

export default useAnalyticsStore;
