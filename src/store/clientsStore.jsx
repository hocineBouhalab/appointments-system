import { create } from "zustand";
import { clientsService } from "../services/clientsService";

const useClientsStore = create((set, get) => ({
  clients: [],
  clientsFiltred: [],

  fetchClient: (uid) => {
    if (!uid) return;
    const unsub = clientsService.fetchClients(uid, (data) => {
      set({ clients: data, clientsFiltred: data });
    });
    return unsub;
  },

  searchClients: (client) => {
    const all = get().clients;
    if (client.trim()) {
      const filtredClient = all.filter((cl) =>
        cl.name.toLowerCase().includes(client.toLowerCase()),
      );
      set({ clientsFiltred: filtredClient });
    } else {
      set({ clientsFiltred: all });
    }
  },

  updateClientWithAppointment: async (info, user, now) => {
    await clientsService.updateClientWithAppointment(info, user, now);
  },

  calcNewClients: (clients) => {
    const date = new Date().getDate();
    const filter = clients.filter((app) => {
      return new Date(app.joinedAt).getDate() === date;
    });
    return filter.length;
  },

  deleteClient: async (clientId) => {
    try {
      await clientsService.deleteClient(clientId);
      console.log("succes sending id to delete");
    } catch (err) {
      console.log("failed to send id to delete");
    }
  },

  sortFiltredClients: (sortName = "Name") => {
    const Data = get().clientsFiltred;
    let sortedData;

    switch (sortName) {
      case "Name":
        sortedData = [...Data].sort((a, b) => {
          return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
        });
        break;
      case "Total Spent":
        sortedData = [...Data].sort((a, b) => {
          return b.totalSpent - a.totalSpent;
        });
        break;
      case "Appointments":
        sortedData = [...Data].sort((a, b) => {
          return b.appointments.length - a.appointments.length;
        });
        break;
      case "Last Vist":
        sortedData = [...Data].sort((a, b) => {
          return new Date(b.lastVisit) - new Date(a.lastVisit);
        });
        break;

      default:
        sortedData = Data;
    }
    set({ clientsFiltred: sortedData });
  },
}));

export default useClientsStore;
