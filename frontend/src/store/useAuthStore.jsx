import { create } from "zustand";
import authApi from "../api/authApi";

const normalizeActiveUser = (input) => {
  if (!input) return null;

  // Handles both nested { user, business } and flat user objects
  const user = input.user || input;
  const business = input.business || user.business || null;

  const resolvedUserId = user.id || user.uid || null;
  const role = user.role || "admin";
  const businessUid =
    role === "superAdmin"
      ? null
      : business?.id ||
        user.businessId ||
        user.primaryAccountUid ||
        user.linkedAccountUid ||
        user.businessUid ||
        (role === "receptionist" ? null : resolvedUserId) ||
        resolvedUserId;

  const normalized = {
    ...user,
    business,
    id: resolvedUserId,
    uid: resolvedUserId,
    authUid: resolvedUserId,
    businessUid,
    primaryAccountUid: businessUid,
    role,
    isReceptionist: role === "receptionist",
    isActive: user.isActive ?? true,
    accountStatus: user.accountStatus || "active",
  };

  // Self-referencing .user prevents crashes for legacy user.user lookups
  normalized.user = normalized;

  return normalized;
};

const useAuthStore = create((set) => ({
  user: null,
  loading: true,
  setUser: (user) => set({ user: normalizeActiveUser(user) }),

  initAuth: async () => {
    try {
      set({ loading: true });
      const data = await authApi.getMe();
      const rawUser = data?.user || data;

      if (
        rawUser &&
        (rawUser.isActive === false ||
          rawUser.accountStatus === "disabled" ||
          rawUser.accountStatus === "suspended")
      ) {
        await authApi.logout().catch(() => {});
        set({ user: null, loading: false });
        return null;
      }

      const activeUser = normalizeActiveUser(data);
      set({ user: activeUser, loading: false });
      return activeUser;
    } catch {
      set({ user: null, loading: false });
      return null;
    }
  },

  login: async (credentials) => {
    const data = await authApi.login(credentials);
    const activeUser = normalizeActiveUser(data);
    set({ user: activeUser, loading: false });
    return activeUser;
  },

  register: async (registrationData) => {
    const data = await authApi.register(registrationData);
    const activeUser = normalizeActiveUser(data);
    set({ user: activeUser, loading: false });
    return activeUser;
  },

  updateUserProfile: (partialUser) => {
    set((state) => {
      if (!state.user) return { user: null };
      const updated = normalizeActiveUser({ ...state.user, ...partialUser });
      return { user: updated };
    });
  },

  logout: async () => {
    try {
      set({ user: null });
      const timeoutPromise = new Promise((resolve) =>
        setTimeout(resolve, 1500),
      );
      await Promise.race([authApi.logout(), timeoutPromise]).catch(() => {});
    } catch {
      // Logout handled silently
    } finally {
      set({ user: null, loading: false });
      window.location.href = "/";
    }
  },
}));

export default useAuthStore;
