import { create } from "zustand";
import { workersService } from "../services/workersService";
import useUiStore from "./uiStore";

const useWorkersStore = create((set, get) => ({
  workers: [],
  filteredWorkers: [],
  workerModul: false,
  editingWorker: null,
  searchFilter: "",
  statusFilter: "All Status",

  toggleWorkerModul: () => set((state) => ({ workerModul: !state.workerModul })),

  setEditingWorker: (worker) => set({ editingWorker: worker }),

  setFilters: (filters) => set((state) => ({ ...state, ...filters })),

  workersListenerCount: 0,
  unsubWorkers: null,

  fetchWorkers: () => {
    let { workersListenerCount, unsubWorkers } = get();
    const newCount = workersListenerCount + 1;
    set({ workersListenerCount: newCount });

    if (newCount === 1) {
      try {
        const unsub = workersService.fetchWorkers((data) => {
          set({ workers: data });
          const { searchFilter, statusFilter } = get();
          get().filterWorkers(searchFilter, statusFilter);
        });
        set({ unsubWorkers: unsub });
      } catch {
        console.error("Failed to fetch workers in store");
      }
    }

    return () => {
      setTimeout(() => {
        const currentCount = get().workersListenerCount - 1;
        set({ workersListenerCount: Math.max(0, currentCount) });
        if (currentCount <= 0) {
          const unsub = get().unsubWorkers;
          if (unsub) unsub();
          set({ unsubWorkers: null, workersListenerCount: 0 });
        }
      }, 10000);
    };
  },

  addWorker: async (worker) => {
    try {
      const date = new Date().toISOString();
      await workersService.addWorker(worker, date);
      useUiStore.getState().showToast("تمت إضافة العاملة بنجاح", "success");
      get().fetchWorkers();
    } catch {
      useUiStore.getState().showToast("فشل في إضافة العاملة", "error");
    }
  },

  updateWorker: async (id, updatedData) => {
    set((state) => {
      const updateList = (list) => list.map((w) => (w.id === id ? { ...w, ...updatedData } : w));
      return {
        workers: updateList(state.workers),
        filteredWorkers: updateList(state.filteredWorkers),
      };
    });
    try {
      await workersService.updateWorker(id, updatedData);
      useUiStore.getState().showToast("تم تحديث بيانات العاملة", "success");
    } catch {
      useUiStore.getState().showToast("فشل في تحديث بيانات العاملة", "error");
      get().fetchWorkers();
    }
  },

  deleteWorker: async (id) => {
    set((state) => ({
      workers: state.workers.filter((w) => w.id !== id),
      filteredWorkers: state.filteredWorkers.filter((w) => w.id !== id),
    }));
    try {
      await workersService.deleteWorker(id);
      useUiStore.getState().showToast("تم حذف العاملة", "success");
    } catch {
      useUiStore.getState().showToast("فشل في حذف العاملة", "error");
      get().fetchWorkers();
    }
  },

  activeWorker: async (id, currentStatus) => {
    const newStatus = !currentStatus;
    set((state) => {
      const toggle = (list) => list.map((w) => (w.id === id ? { ...w, isActive: newStatus } : w));
      return {
        workers: toggle(state.workers),
        filteredWorkers: toggle(state.filteredWorkers),
      };
    });
    try {
      await workersService.activeWorker(id, newStatus);
    } catch {
      console.error("Failed to toggle worker status");
      get().fetchWorkers();
    }
  },

  filterWorkers: (query, status) => {
    const all = get().workers;
    const q = query !== undefined ? query : get().searchFilter;
    const s = status !== undefined ? status : get().statusFilter;

    const filtered = all.filter((w) => {
      const matchSearch =
        !q ||
        (w.name || "").toLowerCase().includes(q.toLowerCase()) ||
        (w.name_en || "").toLowerCase().includes(q.toLowerCase());

      let matchStatus = true;
      if (s === "Active") matchStatus = w.isActive === true;
      if (s === "InActive") matchStatus = w.isActive === false;

      return matchSearch && matchStatus;
    });

    set({ filteredWorkers: filtered, searchFilter: q, statusFilter: s });
  },
}));

export default useWorkersStore;
