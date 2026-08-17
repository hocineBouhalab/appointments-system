import { create } from "zustand";
import { serviceOfService } from "../services/serviceOfService";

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
  addService: async (service, notification) => {
    try {
      const date = new Date().toISOString();
      await serviceOfService.addService(service, notification, date);
    } catch {
      // Add service error handled
    }
  },

  serviceListenerCount: 0,
  unsubService: null,
  fetchService: () => {
    let { serviceListenerCount, unsubService } = get();
    const newCount = serviceListenerCount + 1;
    set({ serviceListenerCount: newCount });

    if (newCount === 1) {
      try {
        const unsub = serviceOfService.fetchService((data) => {
          set({ services: data });
        });
        set({ unsubService: unsub });
      } catch {
        // Fetch services error handled
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().serviceListenerCount - 1;
        set({ serviceListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubService;
          if (unsub) unsub();
          set({ unsubService: null, serviceListenerCount: 0 });
        }
      }, 0);
    };
  },

  activeService: async (id, status) => {
    try {
      const newStatus = !status;
      await serviceOfService.activeService(id, newStatus);
    } catch {
      // Active service error handled
    }
  },

  addCategory: async (category) => {
    try {
      const date = new Date().toISOString();
      await serviceOfService.addCategory(category, date);
    } catch {
      // Add category error handled
    }
  },

  categoryListenerCount: 0,
  unsubCategory: null,
  fetchCategory: () => {
    let { categoryListenerCount, unsubCategory } = get();
    const newCount = categoryListenerCount + 1;
    set({ categoryListenerCount: newCount });

    if (newCount === 1) {
      try {
        const unsub = serviceOfService.fetchCategory((cat) => {
          set({ category: cat });
        });
        set({ unsubCategory: unsub });
      } catch {
        // Fetch category error handled
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().categoryListenerCount - 1;
        set({ categoryListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubCategory;
          if (unsub) unsub();
          set({ unsubCategory: null, categoryListenerCount: 0 });
        }
      }, 0);
    };
  },

  deleteCategory: async (id) => {
    try {
      await serviceOfService.deleteCategory(id);
    } catch (err) {
      console.error("Store: failed to delete category", err);
    }
  },

  filterServiceByCategoryStatus: (categoryName, status, query) => {
    const all = get().services;

    const filtredData = all.filter((app) => {
      const byCategory =
        !categoryName ||
        categoryName === "All Category" ||
        app.category?.toLowerCase() === categoryName.toLowerCase();
      let matchStatus = true;
      if (status === "Active") matchStatus = app.isActive === true;
      if (status === "InActive") matchStatus = app.isActive === false;

      const bySearch = !query || 
        (app.name || "").toLowerCase().includes(query.toLowerCase()) ||
        (app.name_ar || "").toLowerCase().includes(query.toLowerCase());

      return byCategory && matchStatus && bySearch;
    });

    set({ filteredService: filtredData });
  },

  totalServicesActiveListenerCount: 0,
  unsubTotalServicesActive: null,
  totalServicesActive: () => {
    let { totalServicesActiveListenerCount, unsubTotalServicesActive } = get();
    const newCount = totalServicesActiveListenerCount + 1;
    set({ totalServicesActiveListenerCount: newCount });

    if (newCount === 1) {
      try {
        const unsub = serviceOfService.totalServicesActive((data) => {
          set({ total: data });
        });
        set({ unsubTotalServicesActive: unsub });
      } catch {
        // Fetch total error handled
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().totalServicesActiveListenerCount - 1;
        set({ totalServicesActiveListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubTotalServicesActive;
          if (unsub) unsub();
          set({ unsubTotalServicesActive: null, totalServicesActiveListenerCount: 0 });
        }
      }, 0);
    };
  },

  avgPriceServices: (allServices) => {
    const totalPriceSum = get().total;
    const servicesCount = allServices.length;

    set({
      avrPrice:
        servicesCount > 0
          ? (totalPriceSum / servicesCount).toFixed(2)
          : 0,
    });
  },

  editeBookingServiceConfirme: async (serviceId, price) => {
    try {
      await serviceOfService.editeBookingServiceConfirme(serviceId, price);
      console.info("succesful sending data to bookingFN in Service");
      
    } catch {
      console.error("failed to send data to bookingFN in Service");
    }
  },
  editeBookingServiceCancel: async (serviceId, price) => {
    try {
      await serviceOfService.editeBookingServiceCancel(serviceId, price);
      console.info("succesful sending data to bookingFN in Service");
      
    } catch {
      console.error("failed to send data to bookingFN in Service");
    }
  },

  editingService: null,
  setEditingService: (service) => set({ editingService: service }),

  updateService: async (id, updatedData) => {
    try {
      await serviceOfService.updateService(id, updatedData);
    } catch (err) {
      console.error("Store: failed to update service", err);
    }
  },

  deleteService: async (id) => {
    try {
      await serviceOfService.deleteService(id);
    } catch (err) {
      console.error("Store: failed to delete service", err);
    }
  },

  reorderServices: async (orderedServices) => {
    // Optimistic UI update
    set({ services: orderedServices });
    // Re-run filter so the UI updates immediately if there's a search/filter
    const { categoryFilter, statusFilter, searchFilter } = get();
    get().filterServiceByCategoryStatus(categoryFilter, statusFilter, searchFilter);

    // Persist to DB
    try {
      await serviceOfService.updateServicesOrder(orderedServices);
    } catch (err) {
      console.error("Store: failed to update services order", err);
    }
  },
}));

export default useServiceStore;
