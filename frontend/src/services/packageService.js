import packagesApi from "../api/packagesApi";
import publicBookingApi from "../api/publicBookingApi";

export const packageService = {
  addPackage: async (packageData, date) => {
    try {
      await packagesApi.create({
        ...packageData,
        createdAt: date,
      });
      console.info("add package successful");
    } catch (err) {
      console.error("failed to add package", err);
      throw err;
    }
  },

  /**
   * Fetch packages for the authenticated business.
   * Replaces Firestore onSnapshot with one-time fetch.
   */
  fetchPackages: async (onData) => {
    try {
      const data = await packagesApi.getAll();
      data.sort((a, b) => (a.order || 0) - (b.order || 0));
      onData(data);
      console.info("fetch packages successful");
      return () => {}; // no-op unsubscribe for API compat
    } catch (err) {
      console.error("failed to load packages", err);
      return () => {};
    }
  },

  activePackage: async (id, active) => {
    try {
      await packagesApi.toggle(id, { isActive: active });
      console.info("success to active package", id);
    } catch (err) {
      console.error("failed to active package", err, id);
      throw err;
    }
  },

  updatePackage: async (id, updatedData) => {
    try {
      await packagesApi.update(id, updatedData);
      console.info("Package updated successfully");
    } catch (err) {
      console.error("Failed to update package:", err);
      throw err;
    }
  },

  deletePackage: async (id) => {
    try {
      await packagesApi.delete(id);
      console.info("Package deleted successfully");
    } catch (err) {
      console.error("Failed to delete package:", err);
      throw err;
    }
  },

  updatePackagesOrder: async (orderedPackages) => {
    try {
      const orderedIds = orderedPackages.map((pkg) => pkg.id);
      await packagesApi.reorder(orderedIds);
      console.info("Packages order updated successfully");
    } catch (err) {
      console.error("Failed to update packages order:", err);
      throw err;
    }
  },

  // Used by public booking page to get active packages
  fetchPublicPackages: async (uid) => {
    try {
      const packages = await publicBookingApi.getPackages(uid);
      return packages;
    } catch (err) {
      console.error("Failed to fetch public packages:", err);
      return [];
    }
  },
};
