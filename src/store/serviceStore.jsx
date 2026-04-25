import React from "react";
import { create } from "zustand";
import { serviceOfService } from "../services/serviceOfService";
import { average } from "firebase/firestore";

const useServiceStore = create((set, get) => ({
  serviceModul: false,
  services: [],
  filteredService: [],
  category: [],
  total: 0,
  avrPrice: 0,

  ToggleService: () => set((state) => ({ serviceModul: !state.serviceModul })),
  addService: async (service, notification) => {
    try {
      const date = new Date().toISOString();
      await serviceOfService.addService(service, notification, date);
    } catch (err) {
      console.log("failed to add service", err);
    }
  },

  fetchService: () => {
    try {
      const unsub = serviceOfService.fetchService((data) => {
        set({ services: data, filteredService: data });
      });
      console.log("fetch data succesful");

      return unsub;
    } catch (err) {
      console.log("failed to fetch Services");
    }
  },

  activeService: async (id, status) => {
    try {
      // const services = get().services;
      const newStatus = !status;
      //   const updateStatus = services.map((sr) =>
      //     sr.id === id ? { ...sr, isActive: newStatus } : sr,
      // );
      // set({ services: updateStatus });

      await serviceOfService.activeService(id, newStatus);
      console.log("send data to service succesful");
    } catch (err) {
      console.log("failed to send data to service to active", id);
    }
  },

  addCategory: async (category) => {
    try {
      const date = new Date().toISOString();
      // const categoryName = category.toLowerCase();
      await serviceOfService.addCategory(category, date);
      console.log("send category to service succesfuly");
    } catch (err) {
      console.log("failed to send category to service");
    }
  },

  fetchCategory: () => {
    try {
      const unsub = serviceOfService.fetchCategory((cat) => {
        set({ category: cat });
      });
      console.log("fetch data succesful");

      return unsub;
    } catch (err) {
      console.log("failed to fetch category");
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

  totalServicesActive: () => {
    try {
      const unsub = serviceOfService.totalServicesActive((data) => {
        set({ total: data });
        console.log("succes bring total", data);
      });
      return unsub;
    } catch (err) {
      console.log("failed grap total", err);
    }
  },

  avgPriceServices: (allServices) => {
    const total = get().total;
    const servicesFiltred = allServices.filter((ser) => ser.isActive === true);

    set({
      avrPrice:
        total > 0 && servicesFiltred?.length > 0
          ? (total / servicesFiltred.length).toFixed(2)
          : 0,
    });
  },

  editeBookingServiceConfirme: async (serviceId, price) => {
    try {
      await serviceOfService.editeBookingServiceConfirme(serviceId, price);
      console.log("succesful sending data to bookingFN in Service");
      
    } catch (err) {
      console.log("failed to send data to bookingFN in Service");
    }
  },
  editeBookingServiceCancel: async (serviceId, price) => {
    try {
      await serviceOfService.editeBookingServiceCancel(serviceId, price);
      console.log("succesful sending data to bookingFN in Service");
      
    } catch (err) {
      console.log("failed to send data to bookingFN in Service");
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
}));

export default useServiceStore;
