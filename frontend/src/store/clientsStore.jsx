import { create } from "zustand";
import { clientsService } from "../services/clientsService";
import useLoyaltyStore from "./loyaltyStore";

const isPhoneMatch = (phone1, phone2) => {
  const p1 = String(phone1 || "").replace(/\D/g, "");
  const p2 = String(phone2 || "").replace(/\D/g, "");
  if (!p1 || !p2) return false;
  if (p1 === p2) return true;
  const core1 = p1.length >= 9 ? p1.slice(-9) : p1;
  const core2 = p2.length >= 9 ? p2.slice(-9) : p2;
  return core1 === core2 && core1.length >= 8;
};

const parseDateMillis = (val) => {
  if (!val) return 0;
  if (typeof val.toDate === "function") return val.toDate().getTime();
  const d = new Date(val);
  return isNaN(d.getTime()) ? 0 : d.getTime();
};

const filterLoyaltyClients = (clients, loyaltyConfig) => {
  if (!loyaltyConfig?.enabled || !loyaltyConfig?.tiers?.length) {
    return [];
  }
  const minBookings = Math.min(
    ...loyaltyConfig.tiers.map((tier) => tier.requiredBookings),
  );
  return clients.filter(
    (client) => Number(client.visitCount || 0) >= minBookings,
  );
};

const sortClientsList = (clients, sortName) => {
  switch (sortName) {
    case "Name":
      return [...clients].sort((a, b) => {
        const nameA = a.name || "";
        const nameB = b.name || "";
        return nameA.localeCompare(nameB, "en", { sensitivity: "base" });
      });

    case "Total Spent":
      return [...clients].sort(
        (a, b) => Number(b.totalSpent || 0) - Number(a.totalSpent || 0),
      );

    case "Appointments":
      return [...clients].sort(
        (a, b) => Number(b.visitCount || 0) - Number(a.visitCount || 0),
      );

    case "Last Visit":
    case "Last Vist":
      return [...clients].sort((a, b) => {
        return (
          parseDateMillis(b.lastVisit || b.joinedAt) -
          parseDateMillis(a.lastVisit || a.joinedAt)
        );
      });

    case "Date Added":
    default:
      return [...clients].sort(
        (a, b) => parseDateMillis(b.joinedAt) - parseDateMillis(a.joinedAt),
      );
  }
};

const useClientsStore = create((set, get) => ({
  clients: [],
  filteredClients: [],
  clientInfo: [],

  listenerCount: 0,
  unsubListeners: null,
  currentUid: null,

  fetchClient: (uid) => {
    if (!uid) return;

    let { listenerCount, unsubListeners, currentUid } = get();

    if (currentUid !== uid) {
      if (typeof unsubListeners === "function") unsubListeners();
      set({
        clients: [],
        filteredClients: [],
        listenerCount: 0,
        currentUid: uid,
        unsubListeners: null,
      });
      listenerCount = 0;
    }

    const newCount = listenerCount + 1;
    set({ listenerCount: newCount, currentUid: uid });

    if (newCount === 1) {
      const unsub = clientsService.fetchClients(uid, (data) => {
        const sortedData = sortClientsList(data || [], "Date Added");
        set({
          clients: sortedData,
          filteredClients: sortedData,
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
          if (typeof unsub === "function") unsub();
          set({ unsubListeners: null, listenerCount: 0, currentUid: null });
        }
      }, 10000);
    };
  },

  applyClientFilters: ({
    query = "",
    sortName = "Date Added",
    loyaltyOnly = false,
  } = {}) => {
    const all = get().clients;
    const loyaltyConfig = useLoyaltyStore.getState().loyaltyConfig;

    let baseClients = all;

    if (query.trim()) {
      baseClients = all.filter((client) => {
        const targetName = (client.name || "").toLowerCase();
        const targetPhone = String(client.phone || client.number || "");
        return (
          targetName.includes(query.toLowerCase()) ||
          targetPhone.includes(query)
        );
      });
    }

    const filteredBase = loyaltyOnly
      ? filterLoyaltyClients(baseClients, loyaltyConfig)
      : baseClients;

    set({ filteredClients: sortClientsList(filteredBase, sortName) });
  },

  deleteClient: async (clientId) => {
    const { clients, filteredClients } = get();
    set({
      clients: clients.filter((c) => c.id !== clientId),
      filteredClients: filteredClients.filter((c) => c.id !== clientId),
    });
    try {
      await clientsService.deleteClient(clientId);
    } catch (err) {
      console.error("failed to delete client", err);
    }
  },

  fetchClientInfo: (clientId) => {
    clientsService.fetchClientInfo(clientId, (data) => {
      set({ clientInfo: data });
    });
  },

  addClient: async (client, user) => {
    try {
      const now = new Date().toISOString();
      await clientsService.addClient(client, user, now);
      // Refresh list
      const uid = user?.businessUid || user?.authUid || user?.uid;
      if (uid) {
        get().fetchClient(uid);
      }
    } catch (err) {
      console.error("Store: failed to add client", err);
      throw err;
    }
  },
}));

export default useClientsStore;
