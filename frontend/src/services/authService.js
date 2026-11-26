import authApi from "../api/authApi";
import useAuthStore from "../store/useAuthStore";

export const authService = {
  /**
   * Initialize auth by checking current session with backend HttpOnly cookie.
   */
  initAuth: (onUserChanged) => {
    useAuthStore
      .getState()
      .initAuth()
      .then((user) => {
        if (typeof onUserChanged === "function") onUserChanged(user);
      })
      .catch(() => {
        if (typeof onUserChanged === "function") onUserChanged(null);
      });

    return () => {};
  },

  login: (credentials) => authApi.login(credentials),
  register: (userData) => authApi.register(userData),
  logout: () => authApi.logout(),
};

export default authService;
