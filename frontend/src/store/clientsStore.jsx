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
    (client) =>
      Number(client.loyaltyVisitCount ?? client.visitCount ?? 0) >= minBookings,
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
        (a, b) =>
          Number(b.appointmentsCount ?? b.visitCount ?? 0) -
          Number(a.appointmentsCount ?? a.visitCount ?? 0),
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

const filterAndSortClients = (clients, filters, loyaltyConfig) => {
  const { query = "", sortName = "Date Added", loyaltyOnly = false } = filters;
  let filtered = clients;

  if (query.trim()) {
    filtered = filtered.filter((client) => {
      const targetName = (client.name || "").toLowerCase();
      const targetPhone = String(client.phone || client.number || "");
      return (
        targetName.includes(query.toLowerCase()) ||
        targetPhone.includes(query)
      );
    });
  }

  if (loyaltyOnly) {
    filtered = filterLoyaltyClients(filtered, loyaltyConfig);
  }

  return sortClientsList(filtered, sortName);
};

let clientInfoRequestId = 0;

const useClientsStore = create((set, get) => ({
  clients: [],
  filteredClients: [],
  clientInfo: [],
  totalCount: 0,
  currentPage: 0,
  totalPages: 0,
  hasMore: false,
  isFetchingMore: false,
  currentFilters: { query: "", sortName: "Date Added", loyaltyOnly: false },

  listenerCount: 0,
  unsubListeners: null,
  currentUid: null,

  fetchClient: (uid) => {
    if (!uid) return () => {};

    let cancelled = false;

    const load = async () => {
      try {
        set({ listenerCount: 1, currentUid: uid });
        const data = await clientsService.fetchClients(uid, null, {
          page: 1,
          limit: 50,
        });
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        const { currentFilters } = get();
        const loyaltyConfig = useLoyaltyStore.getState().loyaltyConfig;
        const sortedData = sortClientsList(list, "Date Added");
        set({
          clients: sortedData,
          filteredClients: filterAndSortClients(
            sortedData,
            currentFilters,
            loyaltyConfig,
          ),
          totalCount: Number(data?.total) || sortedData.length,
          currentPage: Number(data?.page) || 1,
          totalPages: Number(data?.totalPages) || 1,
          hasMore:
            (Number(data?.page) || 1) < (Number(data?.totalPages) || 1),
          listenerCount: 0,
          unsubListeners: null,
        });
      } catch (err) {
        if (cancelled) return;
        console.error("Store: failed to fetch client data", err);
        set({ listenerCount: 0, unsubListeners: null });
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  },

  fetchMoreClients: async (uid) => {
    const { currentPage, hasMore, isFetchingMore } = get();
    if (!uid || !hasMore || isFetchingMore) return;

    set({ isFetchingMore: true });
    try {
      const data = await clientsService.fetchClients(uid, null, {
        page: currentPage + 1,
        limit: 50,
      });
      const nextClients = Array.isArray(data) ? data : [];
      const state = get();
      const existingIds = new Set(state.clients.map((client) => client.id));
      const clients = [
        ...state.clients,
        ...nextClients.filter((client) => !existingIds.has(client.id)),
      ];
      const loyaltyConfig = useLoyaltyStore.getState().loyaltyConfig;

      set({
        clients,
        filteredClients: filterAndSortClients(
          clients,
          state.currentFilters,
          loyaltyConfig,
        ),
        totalCount: Number(data?.total) || state.totalCount,
        currentPage: Number(data?.page) || currentPage + 1,
        totalPages: Number(data?.totalPages) || state.totalPages,
        hasMore:
          (Number(data?.page) || currentPage + 1) <
          (Number(data?.totalPages) || state.totalPages),
      });
    } catch (err) {
      console.error("Store: failed to fetch more clients", err);
    } finally {
      set({ isFetchingMore: false });
    }
  },

  applyClientFilters: ({
    query = "",
    sortName = "Date Added",
    loyaltyOnly = false,
  } = {}) => {
    const all = get().clients;
    const loyaltyConfig = useLoyaltyStore.getState().loyaltyConfig;
    const currentFilters = { query, sortName, loyaltyOnly };
    set({
      currentFilters,
      filteredClients: filterAndSortClients(all, currentFilters, loyaltyConfig),
    });
  },

  // Pure state actions (State Container)
  addClientToStore: (newClient) => {
    if (!newClient) return;
    set((state) => {
      const updated = [newClient, ...state.clients.filter((c) => c.id !== newClient.id)];
      return {
        clients: updated,
        filteredClients: updated,
        totalCount: state.totalCount + 1,
      };
    });
  },

  removeClientFromStore: (clientId) => {
    set((state) => ({
      clients: state.clients.filter((c) => c.id !== clientId),
      filteredClients: state.filteredClients.filter((c) => c.id !== clientId),
    }));
  },

  deleteClient: async (clientId) => {
    try {
      await clientsService.deleteClient(clientId);
      set((state) => {
        const clientExists = state.clients.some(
          (client) => client.id === clientId,
        );
        return {
          clients: state.clients.filter((client) => client.id !== clientId),
          filteredClients: state.filteredClients.filter(
            (client) => client.id !== clientId,
          ),
          totalCount: Math.max(
            0,
            state.totalCount - (clientExists ? 1 : 0),
          ),
        };
      });
    } catch (err) {
      console.error("failed to delete client", err);
      throw err;
    }
  },

  fetchClientInfo: async (clientId) => {
    const requestId = ++clientInfoRequestId;
    set({ clientInfo: [] });
    try {
      await clientsService.fetchClientInfo(clientId, (data) => {
        if (requestId !== clientInfoRequestId) return;
        set({ clientInfo: data });
      });
    } catch (err) {
      if (requestId === clientInfoRequestId) {
        console.error("failed to fetch client info", err);
        set({ clientInfo: [] });
      }
    }
  },

  fetchClientbyNum: async (phoneNumber) => {
    try {
      const number = Number(phoneNumber);
      await clientsService.findClientByPhone(number, (data) => {
        set({ clientInfo: data });
      });
    } catch (err) {
      console.error("failed to fetch client info", err);
      set({ clientInfo: [] });
    }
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
