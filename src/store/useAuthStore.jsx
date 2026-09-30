import { create } from "zustand";
import { doc, getDoc } from "firebase/firestore";
import { authService } from "../services/authService";
import { db } from "../firebase";

const normalizeActiveUser = (client, profile = {}) => {
  const derivedBusinessUid =
    profile.primaryAccountUid ||
    profile.linkedAccountUid ||
    profile.businessUid ||
    profile.managedBy ||
    (profile.role === "receptionist" ? null : client?.uid || null);

  const businessUid = derivedBusinessUid || (profile.role === "admin" ? client?.uid || null : null) || client?.uid || null;

  return {
    ...client,
    uid: client?.uid || null,
    authUid: client?.uid || null,
    businessUid,
    primaryAccountUid: businessUid,
    role: profile.role || "admin",
    isReceptionist: profile.role === "receptionist",
  };
};

const useAuthStore = create((set) => ({
  user: null,
  loading: true,
  initAuth: () => {
    const unsubscribe = authService.initAuth(async (client) => {
      if (!client) {
        set({ user: null, loading: false });
        return;
      }

      try {
        const userSnap = await getDoc(doc(db, "users", client.uid));
        const profile = userSnap.exists() ? userSnap.data() : {};
        const activeUser = normalizeActiveUser(client, profile);
        set({ user: activeUser, loading: false });
      } catch {
        set({ user: normalizeActiveUser(client, {}), loading: false });
      }
    });
    return unsubscribe;
  },
  logout: async () => {
    try {
      set({ user: null });
      const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 1500));
      await Promise.race([authService.logout(), timeoutPromise]).catch(() => {});
    } catch {
      // Logout handled silently
    } finally {
      set({ user: null, loading: false });
      window.location.href = "/";
    }
  },

}));

export default useAuthStore;
