import { create } from "zustand";
import { authService } from "../services/authService";

const useAuthStore = create((set) => ({
  user: null,
  loading: true,
  initAuth: () => {
    const unsubscribe = authService.initAuth((client) => {
      set({ user: client, loading: false });
    });
    return unsubscribe;
  },
  logout: async () => {
    try {
      await authService.logout();
      set({ user: null });
      window.location.href = "/";
    } catch (error) {
      // Logout handled silently
    }
  },

}));

export default useAuthStore;
