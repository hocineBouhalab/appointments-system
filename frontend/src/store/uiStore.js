import { create } from "zustand";

const useUiStore = create((set) => ({
  toasts: [],
  confirmDialog: null,

  showToast: (message, type = "success") => {
    const id = Date.now();
    set((state) => ({
      toasts: [...state.toasts, { id, message, type }]
    }));

    // Auto-remove after 3 seconds
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id)
      }));
    }, 3000);
  },

  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    }));
  },

  showConfirm: ({ title, text, confirmButtonText, cancelButtonText, onConfirm }) => {
    set({
      confirmDialog: {
        title,
        text,
        confirmButtonText: confirmButtonText || "Confirm",
        cancelButtonText: cancelButtonText || "Cancel",
        onConfirm: async () => {
          if (onConfirm) await onConfirm();
          set({ confirmDialog: null });
        },
        onCancel: () => {
          set({ confirmDialog: null });
        }
      }
    });
  },

  closeConfirm: () => set({ confirmDialog: null })
}));

export default useUiStore;
