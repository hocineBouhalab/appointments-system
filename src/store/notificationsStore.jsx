import { create } from "zustand";
import useAnalyticsStore from "./analyticsStore";

const useNotificationsStore = create((set) => ({
  notification: [],
  notificationModul: false,

  addNotification: (item) =>
    set((state) => {
      const userData = useAnalyticsStore.getState().userData?.[0];
      const notificationsEnabled = userData?.notificationsEnabled ?? true;
      if (!notificationsEnabled) {
        return state;
      }
      return { notification: [item, ...state.notification] };
    }),

  ToggleNotification: () =>
    set((state) => {
      const userData = useAnalyticsStore.getState().userData?.[0];
      const notificationsEnabled = userData?.notificationsEnabled ?? true;
      if (!notificationsEnabled) {
        return { notificationModul: false };
      }
      return { notificationModul: !state.notificationModul };
    }),

  closeNotificationPanel: () => set(() => ({ notificationModul: false })),

  clearNotification: () => set(() => ({ notification: [] })),

}));

export default useNotificationsStore;
