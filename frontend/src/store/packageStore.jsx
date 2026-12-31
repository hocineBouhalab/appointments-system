import { create } from "zustand";
import { packageService } from "../services/packageService";
import useNotificationsStore from "./notificationsStore";
import useUiStore from "./uiStore";

const usePackageStore = create((set, get) => ({
  packageModul: false,
  packages: [],
  filteredPackages: [],
  searchFilter: "",

  TogglePackageModul: () => set((state) => ({ packageModul: !state.packageModul })),
  
  setFilters: (filters) => {
    set((state) => ({ ...state, ...filters }));
    get().filterPackages();
  },

  filterPackages: () => {
    const { packages, searchFilter } = get();
    const filtered = packages.filter((pkg) => {
      if (!searchFilter) return true;
      const q = searchFilter.toLowerCase();
      return (
        (pkg.name && pkg.name.toLowerCase().includes(q)) ||
        (pkg.name_ar && pkg.name_ar.toLowerCase().includes(q)) ||
        (pkg.name_en && pkg.name_en.toLowerCase().includes(q))
      );
    });
    set({ filteredPackages: filtered });
  },

  // Pure state actions
  addPackageToStore: (newPkg) => {
    if (!newPkg) return;
    set((state) => ({ packages: [newPkg, ...state.packages.filter((p) => p.id !== newPkg.id)] }));
    get().filterPackages();
  },

  updatePackageInStore: (id, updatedData) => {
    set((state) => ({
      packages: state.packages.map((p) => (p.id === id ? { ...p, ...updatedData } : p)),
    }));
    get().filterPackages();
  },

  removePackageFromStore: (id) => {
    set((state) => ({
      packages: state.packages.filter((p) => p.id !== id),
      filteredPackages: state.filteredPackages.filter((p) => p.id !== id),
    }));
  },

  addPackage: async (packageData) => {
    try {
      const date = new Date().toISOString();
      await packageService.addPackage(packageData, date);
      useUiStore.getState().showToast("تمت إضافة الباقة بنجاح", "success");
      useNotificationsStore.getState().addNotification({
        title: "تم الإضافة",
        message: "تم إضافة الباقة بنجاح",
        type: "success",
      });
    } catch (err) {
      console.error(err);
      useUiStore.getState().showToast("حدث خطأ أثناء إضافة الباقة", "error");
      useNotificationsStore.getState().addNotification({
        title: "خطأ",
        message: "حدث خطأ أثناء إضافة الباقة",
        type: "error",
      });
    }
  },

  packageListenerCount: 0,
  unsubPackages: null,
  fetchPackages: () => {
    let cancelled = false;

    const load = async () => {
      try {
        set({ packageListenerCount: 1 });
        const data = await packageService.fetchPackages();
        if (cancelled) return;
        set({ packages: data || [] });
        get().filterPackages();
        set({ packageListenerCount: 0, unsubPackages: null });
      } catch (err) {
        if (cancelled) return;
        console.error(err);
        set({ packageListenerCount: 0, unsubPackages: null });
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  },

  activePackage: async (id, status) => {
    const newStatus = !status;
    const updatePackageStatus = (packages, isActive) =>
      packages.map((pkg) =>
        pkg.id === id ? { ...pkg, isActive } : pkg,
      );

    set((state) => ({
      packages: updatePackageStatus(state.packages, newStatus),
      filteredPackages: updatePackageStatus(
        state.filteredPackages,
        newStatus,
      ),
    }));

    try {
      await packageService.activePackage(id, newStatus);
      return true;
    } catch (err) {
      console.error("Store: failed to update package status", err);
      set((state) => ({
        packages: updatePackageStatus(state.packages, status),
        filteredPackages: updatePackageStatus(
          state.filteredPackages,
          status,
        ),
      }));
      return false;
    }
  },

  editingPackage: null,
  setEditingPackage: (pkg) => set({ editingPackage: pkg }),

  updatePackage: async (id, updatedData) => {
    try {
      await packageService.updatePackage(id, updatedData);
      useUiStore.getState().showToast("تم تعديل الباقة بنجاح", "success");
      useNotificationsStore.getState().addNotification({
        title: "تم التعديل",
        message: "تم تعديل الباقة بنجاح",
        type: "success",
      });
    } catch (err) {
      console.error(err);
      useUiStore.getState().showToast("حدث خطأ أثناء تعديل الباقة", "error");
      useNotificationsStore.getState().addNotification({
        title: "خطأ",
        message: "حدث خطأ أثناء تعديل الباقة",
        type: "error",
      });
    }
  },

  deletePackage: async (id) => {
    try {
      await packageService.deletePackage(id);
      useUiStore.getState().showToast("تم حذف الباقة بنجاح", "success");
      useNotificationsStore.getState().addNotification({
        title: "تم الحذف",
        message: "تم حذف الباقة بنجاح",
        type: "success",
      });
    } catch (err) {
      console.error(err);
      useUiStore.getState().showToast("حدث خطأ أثناء حذف الباقة", "error");
      useNotificationsStore.getState().addNotification({
        title: "خطأ",
        message: "حدث خطأ أثناء حذف الباقة",
        type: "error",
      });
    }
  },

  reorderPackages: async (orderedPackages) => {
    set({ packages: orderedPackages });
    get().filterPackages();
    try {
      await packageService.updatePackagesOrder(orderedPackages);
    } catch (err) {
      console.error(err);
    }
  },
}));

export default usePackageStore;
