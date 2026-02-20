import { create } from "zustand";
import { analyticsService } from "../services/analyticsService";

const useAnalyticsStore = create((set, get) => ({
  total: 0,
  AvgOrderValue: 0,
  userData: [],
  grouthPercent: 0,
  grouthMonthPercent: 0,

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
    set({
      AvgOrderValue:
        confirmedCount > 0 ? (total / confirmedCount).toFixed(2) : 0,
    });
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
      await analyticsService.updateTotal(key, data, uid);
      console.log("succes sending total to service");
    } catch (err) {
      console.log("failed to send total to service", err);
    }
  },

  fetchTotalUser: (uid) => {
    try {
      const unsub = analyticsService.fetchTotalUser(uid, (data) => {
        set({ userData: data });
      });

      return unsub;
    } catch (err) {
      console.log("failed to load total from service");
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
    const key = `${currentYear}-${currentMonth}`;

    const currentMonthRevenue = Number(userData.monthlyRevenu[key]) || 0;
    console.log("Current Month Revenue from Array[0]:", currentMonthRevenue);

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

    console.log("🚀 Success! Growth calculated:", finalPercentage);
    set({ grouthPercent: finalPercentage });
  },

  calcAppointmentsGrouth: (appointments) => {
    const date = new Date();
    const currentYear = date.getFullYear();
    const currentMonth = date.getMonth();

    const targetYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const targetMonth = currentMonth === 0 ? 11 : currentMonth - 1;

    if (!appointments) {
      console.log("no appointments yet");
      return;
    }

    const lastMonthAppointments = appointments.filter((app) => {
      return (
        new Date(app.date).getMonth() === targetMonth &&
        new Date(app.date).getFullYear() === targetYear
      );
    }).length;

    const currentMonthAppointements = appointments.filter((app) => {
      return (
        new Date(app.date).getMonth() === currentMonth &&
        new Date(app.date).getFullYear() === currentYear
      );
    }).length;

    let grouthPercentage = "0.00";
    if (lastMonthAppointments === 0) {
      grouthPercentage = currentMonthAppointements > 0 ? "100.00" : "0.00";
    } else {
      const calcPercentage =
        ((currentMonthAppointements - lastMonthAppointments) /
          lastMonthAppointments) *
        100;
      grouthPercentage = calcPercentage.toFixed(2);
    }

    set({ grouthMonthPercent: grouthPercentage });
  },
}));

export default useAnalyticsStore;
