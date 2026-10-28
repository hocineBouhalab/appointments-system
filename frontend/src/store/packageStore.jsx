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
    let { packageListenerCount, unsubPackages } = get();
    const newCount = packageListenerCount + 1;
    set({ packageListenerCount: newCount });

    if (newCount === 1) {
      try {
        const unsub = packageService.fetchPackages((data) => {
          set({ packages: data });
          get().filterPackages();
        });
        set({ unsubPackages: unsub });
      } catch (err) {
        console.error(err);
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().packageListenerCount - 1;
        set({ packageListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubPackages;
          if (unsub) unsub();
          set({ unsubPackages: null, packageListenerCount: 0 });
        }
      }, 0);
    };
  },

  activePackage: async (id, status) => {
    try {
      const newStatus = !status;
      await packageService.activePackage(id, newStatus);
    } catch (err) {
      console.error(err);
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
