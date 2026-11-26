import servicesApi from "../api/servicesApi";
import categoriesApi from "../api/categoriesApi";
import useNotificationsStore from "../store/notificationsStore";

export const serviceOfService = {
  addService: async (service, notification, date) => {
    try {
      await servicesApi.create({
        ...service,
        createdAt: date,
      });
      await useNotificationsStore.getState().addNotification(notification);
      console.info("add service successful");
    } catch (err) {
      console.error("failed to add service", err);
    }
  },

  fetchService: async (Data) => {
    try {
      const data = await servicesApi.getAll();
      data.sort((a, b) => (a.order || 0) - (b.order || 0));
      if (typeof Data === "function") {
        Data(data);
      }
      console.info("fetch service successful");
      return data;
    } catch (err) {
      console.error("failed to load Services", err);
      if (typeof Data === "function") {
        Data([]);
      }
      return [];
    }
  },

  activeService: async (id, active) => {
    try {
      await servicesApi.toggleActive(id);
      console.info("success to active", id);
    } catch (err) {
      console.error("failed to active", err, id);
    }
  },

  addCategory: async (category, date) => {
    try {
      await categoriesApi.create({
        ...category,
        createdAt: date,
      });
      console.info("add category done");
    } catch {
      console.error("failed to add category");
    }
  },

  fetchCategory: async (onData) => {
    try {
      const data = await categoriesApi.getAll();
      if (typeof onData === "function") {
        onData(data);
      }
      return data;
    } catch (err) {
      console.error("failed to fetch category", err);
      if (typeof onData === "function") {
        onData([]);
      }
      return [];
    }
  },

  deleteCategory: async (id) => {
    try {
      await categoriesApi.delete(id);
      console.info("Category deleted successfully");
    } catch (err) {
      console.error("Failed to delete category:", err);
      throw err;
    }
  },

  totalServicesActive: async (onData) => {
    try {
      const data = await servicesApi.getAll();
      const totalSum = data.reduce((sum, item) => {
        return sum + Number(item.price || 0);
      }, 0);
      if (typeof onData === "function") {
        onData(totalSum);
      }
      return totalSum;
    } catch (err) {
      console.error("failed to calc total services price", err);
      if (typeof onData === "function") {
        onData(0);
      }
      return 0;
    }
  },

  updateService: async (id, updatedData) => {
    try {
      await servicesApi.update(id, updatedData);
      console.info("Service updated successfully");
    } catch (err) {
      console.error("Failed to update service:", err);
      throw err;
    }
  },

  deleteService: async (id) => {
    try {
      await servicesApi.delete(id);
      console.info("Service deleted successfully");
    } catch (err) {
      console.error("Failed to delete service:", err);
      throw err;
    }
  },

  updateServicesOrder: async (orderedServices) => {
    try {
      const orderedIds = orderedServices.map((s) => s.id);
      await servicesApi.reorder(orderedIds);
      console.info("Services order updated successfully");
    } catch (err) {
      console.error("Failed to update services order:", err);
      throw err;
    }
  },
};
