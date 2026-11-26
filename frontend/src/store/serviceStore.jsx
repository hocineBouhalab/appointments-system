import { create } from "zustand";
import { serviceOfService } from "../services/serviceOfService";

let serviceFetchPromise = null;

const useServiceStore = create((set, get) => ({
  serviceModul: false,
  services: [],
  filteredService: [],
  category: [],
  total: 0,
  avrPrice: 0,
  categoryFilter: "All Category",
  statusFilter: "All Status",
  searchFilter: "",

  setFilters: (filters) => set((state) => ({ ...state, ...filters })),

  ToggleService: () => set((state) => ({ serviceModul: !state.serviceModul })),

  // Pure state actions (State Container)
  addServiceToStore: (newService) => {
    if (!newService) return;
    set((state) => ({
      services: [newService, ...state.services.filter((s) => s.id !== newService.id)],
    }));
    const { categoryFilter, statusFilter, searchFilter } = get();
    get().filterServiceByCategoryStatus(categoryFilter, statusFilter, searchFilter);
  },

  updateServiceInStore: (id, updatedData) => {
    set((state) => ({
      services: state.services.map((s) => (s.id === id ? { ...s, ...updatedData } : s)),
    }));
    const { categoryFilter, statusFilter, searchFilter } = get();
    get().filterServiceByCategoryStatus(categoryFilter, statusFilter, searchFilter);
  },

  removeServiceFromStore: (id) => {
    set((state) => ({
      services: state.services.filter((s) => s.id !== id),
      filteredService: state.filteredService.filter((s) => s.id !== id),
    }));
  },

  addCategoryToStore: (newCat) => {
    if (!newCat) return;
    set((state) => ({
      category: [newCat, ...state.category.filter((c) => c.id !== newCat.id)],
    }));
  },

  removeCategoryFromStore: (id) => {
    set((state) => ({
      category: state.category.filter((c) => c.id !== id),
    }));
  },

  addService: async (service, notification) => {
    try {
      const date = new Date().toISOString();
      await serviceOfService.addService(service, notification, date);
      get().fetchService();
    } catch (err) {
      console.error("Store: failed to add service", err);
    }
  },

  serviceListenerCount: 0,
  serviceLoadError: null,
  unsubService: null,
  fetchService: () => {
    let cancelled = false;

    const load = async () => {
      try {
        set({ serviceListenerCount: 1, serviceLoadError: null });
        if (!serviceFetchPromise) {
          const request = serviceOfService.fetchService();
          serviceFetchPromise = request;
          request.then(
            () => {
              if (serviceFetchPromise === request) serviceFetchPromise = null;
            },
            () => {
              if (serviceFetchPromise === request) serviceFetchPromise = null;
            },
          );
        }
        const data = await serviceFetchPromise;
        if (cancelled) return;
        set({ services: data || [], serviceLoadError: null });
        const { categoryFilter, statusFilter, searchFilter } = get();
        get().filterServiceByCategoryStatus(
          categoryFilter,
          statusFilter,
          searchFilter,
        );
        set({ serviceListenerCount: 0, unsubService: null });
      } catch (err) {
        if (cancelled) return;
        console.error("Store: failed to fetch service", err);
        set({
          serviceListenerCount: 0,
          serviceLoadError: err,
          unsubService: null,
        });
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  },

  activeService: async (id, status) => {
    const newStatus = !status;
    // Optimistic update
    set((state) => {
      const updateList = (list) =>
        list.map((s) => (s.id === id ? { ...s, isActive: newStatus } : s));
      return {
        services: updateList(state.services),
        filteredService: updateList(state.filteredService),
      };
    });

    try {
      await serviceOfService.activeService(id, newStatus);
    } catch {
      // Revert if failed
      set((state) => {
        const revertList = (list) =>
          list.map((s) => (s.id === id ? { ...s, isActive: status } : s));
        return {
          services: revertList(state.services),
          filteredService: revertList(state.filteredService),
        };
      });
    }
  },

  addCategory: async (category) => {
    try {
      const date = new Date().toISOString();
      await serviceOfService.addCategory(category, date);
      get().fetchCategory();
    } catch (err) {
      console.error("Store: failed to add category", err);
    }
  },

  handleRealtimeCategoryCreated: (category) => {
    try {
      if (category?.id) {
        set((state) => {
          const exists = state.category.some((c) => c.id === category.id);
          return {
            category: exists
              ? state.category.map((c) => (c.id === category.id ? category : c))
              : [...state.category, category],
          };
        });
      }
    } catch (error) {
      console.error("Store: failed to handle realtime category created", error);
    }
  },

  handleRealtimeCategoryUpdated: (category) => {
    try {
      if (category?.id) {
        set((state) => ({
          category: state.category.map((c) =>
            c.id === category.id ? category : c,
          ),
        }));
      }
    } catch (error) {
      console.error("Store: failed to handle realtime category updated", error);
    }
  },

  handleRealtimeCategoryDeleted: (id) => {
    try {
      if (id) {
        set((state) => ({
          category: state.category.filter((c) => c.id !== id),
        }));
      }
    } catch (error) {
      console.error("Store: failed to handle realtime category deleted", error);
    }
  },

  categoryListenerCount: 0,
  unsubCategory: null,
  fetchCategory: () => {
    let cancelled = false;

    const load = async () => {
      try {
        set({ categoryListenerCount: 1 });
        const cat = await serviceOfService.fetchCategory();
        if (cancelled) return;
        set({ category: cat || [], categoryListenerCount: 0, unsubCategory: null });
      } catch (err) {
        if (cancelled) return;
        console.error("Store: failed to fetch category", err);
        set({ categoryListenerCount: 0, unsubCategory: null });
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  },

  deleteCategory: async (id) => {
    set((state) => ({ category: state.category.filter((c) => c.id !== id) }));
    try {
      await serviceOfService.deleteCategory(id);
    } catch (err) {
      console.error("Store: failed to delete category", err);
      get().fetchCategory();
    }
  },

  filterServiceByCategoryStatus: (categoryName, status, query) => {
    const all = get().services;

    const filtredData = all.filter((app) => {
      const byCategory =
        !categoryName ||
        categoryName === "All Category" ||
        (app.category || "").toLowerCase() === categoryName.toLowerCase();
      let matchStatus = true;
      if (status === "Active") matchStatus = app.isActive === true;
      if (status === "InActive") matchStatus = app.isActive === false;

      const bySearch =
        !query ||
        (app.name || "").toLowerCase().includes(query.toLowerCase()) ||
        (app.name_ar || "").toLowerCase().includes(query.toLowerCase());

      return byCategory && matchStatus && bySearch;
    });

    set({ filteredService: filtredData });
  },

  computeTotalServicesPrice: (services) => {
    if (!services || !Array.isArray(services)) {
      set({ total: 0 });
      return;
    }
    const totalSum = services.reduce(
      (sum, item) => sum + Number(item.price || 0),
      0,
    );
    set({ total: totalSum });
  },

  avgPriceServices: (allServices) => {
    const totalPriceSum = get().total;
    const servicesCount = (allServices || []).length;
    set({
      avrPrice:
        servicesCount > 0 ? (totalPriceSum / servicesCount).toFixed(2) : 0,
    });
  },

  editingService: null,
  setEditingService: (service) => set({ editingService: service }),

  updateService: async (id, updatedData) => {
    set((state) => {
      const updateList = (list) =>
        list.map((s) => (s.id === id ? { ...s, ...updatedData } : s));
      return {
        services: updateList(state.services),
        filteredService: updateList(state.filteredService),
      };
    });
    try {
      await serviceOfService.updateService(id, updatedData);
    } catch (err) {
      console.error("Store: failed to update service", err);
      get().fetchService();
    }
  },

  deleteService: async (id) => {
    set((state) => ({
      services: state.services.filter((s) => s.id !== id),
      filteredService: state.filteredService.filter((s) => s.id !== id),
    }));
    try {
      await serviceOfService.deleteService(id);
    } catch (err) {
      console.error("Store: failed to delete service", err);
      get().fetchService();
    }
  },

  reorderServices: async (orderedServices) => {
    set({ services: orderedServices });
    const { categoryFilter, statusFilter, searchFilter } = get();
    get().filterServiceByCategoryStatus(
      categoryFilter,
      statusFilter,
      searchFilter,
    );

    try {
      await serviceOfService.updateServicesOrder(orderedServices);
    } catch (err) {
      console.error("Store: failed to update services order", err);
    }
  },
}));

export default useServiceStore;
