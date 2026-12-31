import { io } from "socket.io-client";
import useAppointmentsStore from "../store/appointmentsStore";
import useNotificationsStore from "../store/notificationsStore";
import useServiceStore from "../store/serviceStore";
import useUiStore from "../store/uiStore";
import useAnalyticsStore from "../store/analyticsStore";
import useGiftCardStore from "../store/giftCardStore";
import i18n from "../i18n/i18n";

const getSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  if (import.meta.env.VITE_API_URL) {
    try {
      return new URL(import.meta.env.VITE_API_URL).origin;
    } catch {
      // fallback
    }
  }
  return "http://localhost:5001";
};

let socketInstance = null;

export const getSocket = () => {
  if (!socketInstance) {
    socketInstance = io(getSocketUrl(), {
      withCredentials: true,
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socketInstance.on("connect", () => {
      console.log("🟢 Connected to real-time server");
    });

    socketInstance.on("disconnect", (reason) => {
      console.log("🔴 Disconnected from real-time server:", reason);
    });

    socketInstance.on("connect_error", (err) => {
      console.warn("⚠️ Real-time connection notice:", err.message);
    });

    // Real-time Event Listeners
    socketInstance.on("notification:new", (notification) => {
      useNotificationsStore.getState().addNotification(notification);

      if (notification.type === "gift_card") {
        useUiStore
          .getState()
          .showToast(
            notification.clientName
              ? i18n.t("notifications.newGiftCard", {
                  sender: notification.clientName,
                })
              : notification.title,
            "success",
          );
        return;
      }

      const clientName = notification.clientName || "عميلة جديدة";
      const services = notification.serviceNames ? ` • ${notification.serviceNames}` : "";
      const time = notification.time ? ` (${notification.time})` : "";
      const toastText = `✨ حجز جديد: ${clientName}${services}${time}`;

      useUiStore.getState().showToast(toastText, "success");
    });

    socketInstance.on("giftCard:created", (giftCard) => {
      useGiftCardStore.getState().handleRealtimeGiftCardCreated(giftCard);
    });

    socketInstance.on("appointment:created", (appointment) => {
      useAppointmentsStore
        .getState()
        .handleRealtimeAppointmentCreated(appointment);
      useAnalyticsStore.getState().fetchSummaryReport();
    });

    socketInstance.on("appointment:status-updated", (appointment) => {
      useAppointmentsStore.getState().handleRealtimeStatusUpdated(appointment);
    });

    socketInstance.on("appointment:deleted", (payload) => {
      const id = payload?.id || payload;
      useAppointmentsStore.getState().handleRealtimeAppointmentDeleted(id);
    });

    // Category Real-time Events
    socketInstance.on("category:created", (category) => {
      useServiceStore.getState().handleRealtimeCategoryCreated(category);
    });

    socketInstance.on("category:updated", (category) => {
      useServiceStore.getState().handleRealtimeCategoryUpdated(category);
    });

    socketInstance.on("category:deleted", (id) => {
      useServiceStore.getState().handleRealtimeCategoryDeleted(id);
    });
  }

  return socketInstance;
};

export const connectSocket = (userId) => {
  const socket = getSocket();
  if (!socket.connected) {
    socket.connect();
  }
  if (userId) {
    socket.emit("join", userId);
  }
};

export const disconnectSocket = (userId) => {
  if (socketInstance) {
    if (userId) {
      socketInstance.emit("leave", userId);
    }
    socketInstance.disconnect();
  }
};

export default {
  getSocket,
  connectSocket,
  disconnectSocket,
};
