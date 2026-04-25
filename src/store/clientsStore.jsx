import { create } from "zustand";
import { clientsService } from "../services/clientsService";

const isSameDay = (firstDate, secondDate) =>
  firstDate.getFullYear() === secondDate.getFullYear() &&
  firstDate.getMonth() === secondDate.getMonth() &&
  firstDate.getDate() === secondDate.getDate();

const useClientsStore = create((set, get) => ({
  clients: [],
  filteredClients: [],
  clientsFiltred: [],
  clientInfo: [],

  fetchClient: (uid) => {
    if (!uid) return;
    const unsub = clientsService.fetchClients(uid, (data) => {
      set({ clients: data, filteredClients: data, clientsFiltred: data });
    });
    return unsub;
  },

  searchClients: (clientQuery) => {
    const all = get().clients;
    if (clientQuery.trim()) {
      const filteredClients = all.filter((client) => {
        const targetName = (client.name || "").toLowerCase();
        return targetName.includes(clientQuery.toLowerCase());
      });
      set({ filteredClients, clientsFiltred: filteredClients });
    } else {
      set({ filteredClients: all, clientsFiltred: all });
    }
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
    const data = get().filteredClients;
    let sortedData;

    switch (sortName) {
      case "Name":
        sortedData = [...data].sort((a, b) => {
          const nameA = a.name || "";
          const nameB = b.name || "";
          return nameA.localeCompare(nameB, "en", { sensitivity: "base" });
        });
        break;
      case "Total Spent":
        sortedData = [...data].sort((a, b) => {
          return (b.totalSpent || 0) - (a.totalSpent || 0);
        });
        break;
      case "Appointments":
        sortedData = [...data].sort((a, b) => {
          return (b.appointments?.length || 0) - (a.appointments?.length || 0);
        });
        break;
      case "Last Visit":
      case "Last Vist":
        sortedData = [...data].sort((a, b) => {
          const dateA = a.lastVisit ? new Date(a.lastVisit) : new Date(0);
          const dateB = b.lastVisit ? new Date(b.lastVisit) : new Date(0);
          return dateB - dateA;
        });
        break;

      default:
        sortedData = data;
    }
    set({ filteredClients: sortedData, clientsFiltred: sortedData });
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
    return appointments.filter((appointment) => 
      String(appointment.number || "").trim() === String(number || "").trim()
    );
  },
  fetchClientbyNum: (number, appointments) => {
    return get().fetchClientByNumber(number, appointments);
  },
}));

export default useClientsStore;
