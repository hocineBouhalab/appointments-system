import workersApi from "../api/workersApi";
import publicBookingApi from "../api/publicBookingApi";

export const workersService = {
  addWorker: async (worker, date) => {
    try {
      await workersApi.create({
        ...worker,
        createdAt: date,
      });
      console.info("Worker added successfully");
    } catch (err) {
      console.error("Failed to add worker:", err);
      throw err;
    }
  },

  /**
   * Fetch workers for the authenticated business.
   * Returns a promise and keeps the same component contract expected by legacy callers.
   */
  fetchWorkers: async (onData) => {
    try {
      const data = await workersApi.getAll();
      if (typeof onData === "function") {
        onData(data);
      }
      return data;
    } catch (err) {
      console.error("Failed to fetch workers:", err);
      if (typeof onData === "function") {
        onData([]);
      }
      return [];
    }
  },

  updateWorker: async (id, updatedData) => {
    try {
      await workersApi.update(id, updatedData);
      console.info("Worker updated successfully");
    } catch (err) {
      console.error("Failed to update worker:", err);
      throw err;
    }
  },

  deleteWorker: async (id) => {
    try {
      await workersApi.delete(id);
      console.info("Worker deleted successfully");
    } catch (err) {
      console.error("Failed to delete worker:", err);
      throw err;
    }
  },

  activeWorker: async (id, active) => {
    try {
      await workersApi.toggleActive(id);
      console.info("Worker status updated:", id);
    } catch (err) {
      console.error("Failed to update worker status:", err);
    }
  },

  // Public: fetch active workers for a specific provider (used in booking page)
  fetchPublicWorkers: async (uid) => {
    try {
      const workers = await publicBookingApi.getWorkers(uid);
      return workers;
    } catch (err) {
      console.error("Failed to fetch public workers:", err);
      return [];
    }
  },
};
