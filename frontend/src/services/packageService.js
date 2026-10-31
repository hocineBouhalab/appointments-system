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
   * Uses a one-time API fetch to keep the UI consistent without a live listener.
   */
  fetchPackages: async (onData) => {
    try {
      const data = await packagesApi.getAll();
      data.sort((a, b) => (a.order || 0) - (b.order || 0));
      if (typeof onData === "function") {
        onData(data);
      }
      console.info("fetch packages successful");
      return data;
    } catch (err) {
      console.error("failed to load packages", err);
      if (typeof onData === "function") {
        onData([]);
      }
      return [];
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
      return Array.isArray(packages)
        ? packages.map((pkg) => ({
            ...pkg,
            name_ar: pkg.name_ar || pkg.nameAr || pkg.name || "",
            description_ar:
              pkg.description_ar || pkg.descriptionAr || pkg.description || "",
            packagePrice: Number(pkg.packagePrice ?? pkg.price ?? 0),
            totalOriginalPrice: Number(
              pkg.totalOriginalPrice ?? pkg.originalPrice ?? 0,
            ),
            totalDuration: Number(pkg.totalDuration ?? pkg.duration ?? 0),
            services: Array.isArray(pkg.services)
              ? pkg.services.map((service) => {
                  const safeService = service?.service || service;
                  return {
                    ...safeService,
                    name: safeService?.name || "",
                    name_ar:
                      safeService?.name_ar ||
                      safeService?.nameAr ||
                      safeService?.name ||
                      "",
                    price: Number(safeService?.price ?? 0),
                    duration: Number(safeService?.duration ?? 0),
                  };
                })
              : [],
          }))
        : [];
    } catch (err) {
      console.error("Failed to fetch public packages:", err);
      return [];
    }
  },
};
