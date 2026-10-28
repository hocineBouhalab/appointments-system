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

  /**
   * Fetch services for the authenticated business.
   * Replaces Firestore onSnapshot with a one-time fetch.
   * Components should call this on mount and after mutations.
   */
  fetchService: async (Data) => {
    try {
      const data = await servicesApi.getAll();
      // Sort by order field to maintain display ordering
      data.sort((a, b) => (a.order || 0) - (b.order || 0));
      Data(data);
      console.info("fetch service successful");
      return () => {}; // no-op unsubscribe for API compat
    } catch (err) {
      console.error("failed to load Services", err);
      return () => {};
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
      onData(data);
      return () => {}; // no-op unsubscribe for API compat
    } catch (err) {
      console.error("failed to fetch category", err);
      return () => {};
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
      onData(totalSum);
      return () => {}; // no-op unsubscribe for API compat
    } catch (err) {
      console.error("failed to calc total services price", err);
      return () => {};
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
