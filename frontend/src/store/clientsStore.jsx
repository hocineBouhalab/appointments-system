import { create } from "zustand";
import { clientsService } from "../services/clientsService";
import useAppointmentsStore from "./appointmentsStore";
import useLoyaltyStore from "./loyaltyStore";

const isSameDay = (firstDate, secondDate) =>
  firstDate.getFullYear() === secondDate.getFullYear() &&
  firstDate.getMonth() === secondDate.getMonth() &&
  firstDate.getDate() === secondDate.getDate();

const getConfirmedCountForClient = (client, appointments) => {
  const uniqueDates = new Set();
  appointments.forEach((app) => {
    const p1 = String(app.number || "").replace(/\D/g, "");
    const p2 = String(client.number || "").replace(/\D/g, "");
    if (!p1 || !p2) return;
    
    let isMatch = false;
    if (p1 === p2) {
      isMatch = true;
    } else {
      const core1 = p1.length >= 9 ? p1.slice(-9) : p1;
      const core2 = p2.length >= 9 ? p2.slice(-9) : p2;
      isMatch = (core1 === core2 && core1.length >= 8);
    }
    
    if (isMatch && (app.status === "confirmed" || app.status === "completed")) {
      const dateKey = app.date || (app.createdAt ? new Date(app.createdAt).toISOString().split('T')[0] : null);
      if (dateKey) uniqueDates.add(dateKey);
    }
  });
  return uniqueDates.size;
};

const getAppointmentsCountForClient = (client, appointments) => {
  return appointments.filter((app) => {
    const p1 = String(app.number || "").replace(/\D/g, "");
    const p2 = String(client.number || "").replace(/\D/g, "");
    if (!p1 || !p2) return false;
    if (p1 === p2) return true;
    
    const core1 = p1.length >= 9 ? p1.slice(-9) : p1;
    const core2 = p2.length >= 9 ? p2.slice(-9) : p2;
    return core1 === core2 && core1.length >= 8;
  }).length;
};

const getSpentForClient = (client, appointments) => {
  return appointments
    .filter((app) => {
      const p1 = String(app.number || "").replace(/\D/g, "");
      const p2 = String(client.number || "").replace(/\D/g, "");
      if (!p1 || !p2) return false;
      if (p1 === p2) return app.status === "confirmed";
      
      const core1 = p1.length >= 9 ? p1.slice(-9) : p1;
      const core2 = p2.length >= 9 ? p2.slice(-9) : p2;
      return core1 === core2 && core1.length >= 8 && app.status === "confirmed";
    })
    .reduce((sum, app) => sum + Number(app.price || 0), 0);
};

const filterLoyaltyClients = (clients, appointments, loyaltyConfig) => {
  if (!loyaltyConfig?.enabled || !loyaltyConfig?.tiers?.length) {
    return [];
  }

  const minBookings = Math.min(...loyaltyConfig.tiers.map((tier) => tier.requiredBookings));
  return clients.filter((client) => getConfirmedCountForClient(client, appointments) >= minBookings);
};

const sortClientsList = (clients, sortName, appointments) => {
  switch (sortName) {
    case "Name":
      return [...clients].sort((a, b) => {
        const nameA = a.name || "";
        const nameB = b.name || "";
        return nameA.localeCompare(nameB, "en", { sensitivity: "base" });
      });

    case "Total Spent":
      return [...clients].sort(
        (a, b) => getSpentForClient(b, appointments) - getSpentForClient(a, appointments),
      );

    case "Appointments":
      return [...clients].sort(
        (a, b) => getAppointmentsCountForClient(b, appointments) - getAppointmentsCountForClient(a, appointments),
      );

    case "Date Added":
      return [...clients].sort((a, b) => {
        const getTime = (val) => {
          if (!val) return 0;
          if (typeof val.toDate === 'function') return val.toDate().getTime();
          const d = new Date(val);
          return isNaN(d.getTime()) ? 0 : d.getTime();
        };
        return getTime(b.joinedAt) - getTime(a.joinedAt);
      });

    case "Last Visit":
    case "Last Vist":
      return [...clients].sort((a, b) => {
        const getTime = (val1, val2) => {
          const val = val1 || val2;
          if (!val) return 0;
          if (typeof val.toDate === 'function') return val.toDate().getTime();
          const d = new Date(val);
          return isNaN(d.getTime()) ? 0 : d.getTime();
        };
        return getTime(b.lastVisit, b.joinedAt) - getTime(a.lastVisit, a.joinedAt);
      });
      
    default:
      return [...clients].sort((a, b) => {
        const getTime = (val) => {
          if (!val) return 0;
          if (typeof val.toDate === 'function') return val.toDate().getTime();
          const d = new Date(val);
          return isNaN(d.getTime()) ? 0 : d.getTime();
        };
        return getTime(b.joinedAt) - getTime(a.joinedAt);
      });
  }
};

const useClientsStore = create((set, get) => ({
  clients: [],
  filteredClients: [],
  clientsFiltred: [],
  clientInfo: [],

  listenerCount: 0,
  unsubListeners: null,
  currentUid: null,

  fetchClient: (uid) => {
    if (!uid) return;
    
    let { listenerCount, unsubListeners, currentUid } = get();

    // Reset if user changes
    if (currentUid !== uid) {
      if (unsubListeners) unsubListeners();
      set({ clients: [], filteredClients: [], clientsFiltred: [], listenerCount: 0, currentUid: uid, unsubListeners: null });
      listenerCount = 0;
    }

    const newCount = listenerCount + 1;
    set({ listenerCount: newCount, currentUid: uid });

    if (newCount === 1) {
      const unsub = clientsService.fetchClients(uid, (data) => {
        set({ clients: data });

        const currentSort = localStorage.getItem("clients-sort-option") || "Date Added";
        const currentQuery = localStorage.getItem("clients-search-query") || "";
        const loyaltyOnly = localStorage.getItem("clients-loyalty-only") === "true";

        get().applyClientFilters({
          query: currentQuery,
          sortName: currentSort,
          loyaltyOnly,
        });
      });

      set({ unsubListeners: unsub });
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().listenerCount - 1;
        set({ listenerCount: Math.max(0, currentCount) });
        
        if (currentCount <= 0) {
          const unsub = get().unsubListeners;
          if (unsub) unsub();
          set({ unsubListeners: null, listenerCount: 0, currentUid: null });
        }
      }, 10000); // 10 seconds delay to prevent re-fetching on rapid navigation
    };
  },

  applyClientFilters: ({ query = "", sortName = "Date Added", loyaltyOnly = false } = {}) => {
    const all = get().clients;
    const appointments = useAppointmentsStore.getState().allDataForAnalytics || [];
    const loyaltyConfig = useLoyaltyStore.getState().loyaltyConfig;

    let baseClients = all;

    if (query.trim()) {
      baseClients = all.filter((client) => {
        const targetName = (client.name || "").toLowerCase();
        return targetName.includes(query.toLowerCase());
      });
    }

    const filteredBase = loyaltyOnly
      ? filterLoyaltyClients(baseClients, appointments, loyaltyConfig)
      : baseClients;

    const safeSortName = sortName === "VIP" ? "Last Visit" : sortName;
    const sortedData = sortClientsList(filteredBase, safeSortName, appointments);

    set({
      filteredClients: sortedData,
      clientsFiltred: filteredBase,
    });
  },

  searchClients: (clientQuery) => {
    const currentSort = localStorage.getItem("clients-sort-option") || "Date Added";
    const loyaltyOnly = localStorage.getItem("clients-loyalty-only") === "true";
    get().applyClientFilters({
      query: clientQuery,
      sortName: currentSort,
      loyaltyOnly,
    });
  },

  updateClientWithAppointment: async (info, user, now) => {
    await clientsService.updateClientWithAppointment(info, user, now);
  },

  calcNewClients: (clients) => {
    const today = new Date();
    const filteredClients = clients.filter((client) => {
      if (!client?.joinedAt) return false;
      return isSameDay(new Date(client.joinedAt), today);
    });
    return filteredClients.length;
  },

  deleteClient: async (clientId) => {
    await clientsService.deleteClient(clientId);
  },

  sortFilteredClients: (sortName = "Name") => {
    const currentQuery = localStorage.getItem("clients-search-query") || "";
    const loyaltyOnly = localStorage.getItem("clients-loyalty-only") === "true" || sortName === "VIP";
    get().applyClientFilters({
      query: currentQuery,
      sortName,
      loyaltyOnly,
    });
  },
  sortFiltredClients: (sortName = "Name") => {
    get().sortFilteredClients(sortName);
  },

  fetchClientInfo: async (clientId) => {
    try {
      await clientsService.fetchClientInfo(clientId, (data) => {
        set({ clientInfo: data });
      });
    } catch {
      set({ clientInfo: [] });
    }
  },

  fetchClientByNumber: (number, appointments) => {
    if (!Array.isArray(appointments)) return [];
    return appointments.filter((appointment) => {
      const p1 = String(appointment.number || "").replace(/\D/g, "");
      const p2 = String(number || "").replace(/\D/g, "");
      if (!p1 || !p2) return false;
      if (p1 === p2) return true;
      
      const core1 = p1.length >= 9 ? p1.slice(-9) : p1;
      const core2 = p2.length >= 9 ? p2.slice(-9) : p2;
      return core1 === core2 && core1.length >= 8;
    });
  },
  fetchClientbyNum: (number, appointments) => {
    return get().fetchClientByNumber(number, appointments);
  },
}));

export default useClientsStore;
