import { create } from "zustand";
import { clientsService } from "../services/clientsService";
import useAppointmentsStore from "./appointmentsStore";
import useLoyaltyStore from "./loyaltyStore";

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
    
    // Re-apply the current sort/filter option
    const currentSort = localStorage.getItem("clients-sort-option") || "Last Visit";
    get().sortFilteredClients(currentSort);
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
      case "Total Spent": {
        const appointments = useAppointmentsStore.getState().allDataForAnalytics || [];
        sortedData = [...data].sort((a, b) => {
          const spentA = appointments.filter(app => {
            const p1 = String(app.number || "").trim();
            const p2 = String(a.number || "").trim();
            const norm1 = p1.replace(/\D/g, "");
            const norm2 = p2.replace(/\D/g, "");
            return (p1 === p2 || (norm1 && norm2 && norm1 === norm2)) && app.status === 'confirmed';
          }).reduce((sum, app) => sum + Number(app.price || 0), 0);

          const spentB = appointments.filter(app => {
            const p1 = String(app.number || "").trim();
            const p2 = String(b.number || "").trim();
            const norm1 = p1.replace(/\D/g, "");
            const norm2 = p2.replace(/\D/g, "");
            return (p1 === p2 || (norm1 && norm2 && norm1 === norm2)) && app.status === 'confirmed';
          }).reduce((sum, app) => sum + Number(app.price || 0), 0);

          return spentB - spentA;
        });
        break;
      }
      case "Appointments": {
        const appointments = useAppointmentsStore.getState().allDataForAnalytics || [];
        sortedData = [...data].sort((a, b) => {
          const countA = appointments.filter(app => {
            const p1 = String(app.number || "").trim();
            const p2 = String(a.number || "").trim();
            const norm1 = p1.replace(/\D/g, "");
            const norm2 = p2.replace(/\D/g, "");
            return p1 === p2 || (norm1 && norm2 && norm1 === norm2);
          }).length;

          const countB = appointments.filter(app => {
            const p1 = String(app.number || "").trim();
            const p2 = String(b.number || "").trim();
            const norm1 = p1.replace(/\D/g, "");
            const norm2 = p2.replace(/\D/g, "");
            return p1 === p2 || (norm1 && norm2 && norm1 === norm2);
          }).length;

          return countB - countA;
        });
        break;
      }
      case "Last Visit":
      case "Last Vist":
        sortedData = [...data].sort((a, b) => {
          const dateA = a.lastVisit ? new Date(a.lastVisit) : new Date(0);
          const dateB = b.lastVisit ? new Date(b.lastVisit) : new Date(0);
          return dateB - dateA;
        });
        break;

      case "VIP": {
        const appointments = useAppointmentsStore.getState().allDataForAnalytics || [];
        const loyaltyConfig = useLoyaltyStore.getState().loyaltyConfig;
        
        if (!loyaltyConfig?.enabled || !loyaltyConfig?.tiers?.length) {
          sortedData = [];
        } else {
          // Find the minimum required bookings across all tiers
          const minBookings = Math.min(...loyaltyConfig.tiers.map(t => t.requiredBookings));
          
          sortedData = [...get().clients].filter(client => {
            const confirmedCount = appointments.filter(app => {
              const p1 = String(app.number || "").trim();
              const p2 = String(client.number || "").trim();
              const norm1 = p1.replace(/\D/g, "");
              const norm2 = p2.replace(/\D/g, "");
              return (p1 === p2 || (norm1 && norm2 && norm1 === norm2)) && app.status === 'confirmed';
            }).length;
            
            return confirmedCount >= minBookings;
          });
          
          // If there is an active search query, filter the VIPs further
          const searchQuery = localStorage.getItem("clients-search-query") || "";
          if (searchQuery.trim()) {
            sortedData = sortedData.filter((client) => {
              const targetName = (client.name || "").toLowerCase();
              return targetName.includes(searchQuery.toLowerCase());
            });
          }
        }
        break;
      }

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
