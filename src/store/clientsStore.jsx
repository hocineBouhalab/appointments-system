import { create } from "zustand";
import { clientsService } from "../services/clientsService";
import useAppointmentsStore from "./appointmentsStore";
import useLoyaltyStore from "./loyaltyStore";

const isSameDay = (firstDate, secondDate) =>
  firstDate.getFullYear() === secondDate.getFullYear() &&
  firstDate.getMonth() === secondDate.getMonth() &&
  firstDate.getDate() === secondDate.getDate();

const getConfirmedCountForClient = (client, appointments) => {
  return appointments.filter((app) => {
    const p1 = String(app.number || "").trim();
    const p2 = String(client.number || "").trim();
    const norm1 = p1.replace(/\D/g, "");
    const norm2 = p2.replace(/\D/g, "");
    return (p1 === p2 || (norm1 && norm2 && norm1 === norm2)) && app.status === "confirmed";
  }).length;
};

const getAppointmentsCountForClient = (client, appointments) => {
  return appointments.filter((app) => {
    const p1 = String(app.number || "").trim();
    const p2 = String(client.number || "").trim();
    const norm1 = p1.replace(/\D/g, "");
    const norm2 = p2.replace(/\D/g, "");
    return p1 === p2 || (norm1 && norm2 && norm1 === norm2);
  }).length;
};

const getSpentForClient = (client, appointments) => {
  return appointments
    .filter((app) => {
      const p1 = String(app.number || "").trim();
      const p2 = String(client.number || "").trim();
      const norm1 = p1.replace(/\D/g, "");
      const norm2 = p2.replace(/\D/g, "");
      return (p1 === p2 || (norm1 && norm2 && norm1 === norm2)) && app.status === "confirmed";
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

    case "Last Visit":
    case "Last Vist":
    default:
      return [...clients].sort((a, b) => {
        const dateA = a.lastVisit ? new Date(a.lastVisit) : new Date(0);
        const dateB = b.lastVisit ? new Date(b.lastVisit) : new Date(0);
        return dateB - dateA;
      });
  }
};

const useClientsStore = create((set, get) => ({
  clients: [],
  filteredClients: [],
  clientsFiltred: [],
  clientInfo: [],

  fetchClient: (uid) => {
    if (!uid) return;
    const unsub = clientsService.fetchClients(uid, (data) => {
      set({ clients: data });

      const currentSort = localStorage.getItem("clients-sort-option") || "Last Visit";
      const currentQuery = localStorage.getItem("clients-search-query") || "";
      const loyaltyOnly = localStorage.getItem("clients-loyalty-only") === "true";

      get().applyClientFilters({
        query: currentQuery,
        sortName: currentSort,
        loyaltyOnly,
      });
    });
    return unsub;
  },

  applyClientFilters: ({ query = "", sortName = "Last Visit", loyaltyOnly = false } = {}) => {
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
    const currentSort = localStorage.getItem("clients-sort-option") || "Last Visit";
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
      const p1 = String(appointment.number || "").trim();
      const p2 = String(number || "").trim();
      if (p1 === p2) return true;
      const norm1 = p1.replace(/\D/g, "");
      const norm2 = p2.replace(/\D/g, "");
      return norm1 && norm2 && norm1 === norm2;
    });
  },
  fetchClientbyNum: (number, appointments) => {
    return get().fetchClientByNumber(number, appointments);
  },
}));

export default useClientsStore;
