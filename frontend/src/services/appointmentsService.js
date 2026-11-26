import { appointmentsApi } from "../api/appointmentsApi";
import useNotificationsStore from "../store/notificationsStore";
import { padTime } from "./timeUtils";

// Helper to format backend appointment to match all frontend component expectations
export const formatAppointmentForFrontend = (app) => {
  if (!app) return null;
  const rawServices = app.services || [];
  const primaryService = rawServices[0]?.service || rawServices[0] || {};

  return {
    ...app,
    id: app.id,
    name: app.clientName || app.name || "",
    clientName: app.clientName || app.name || "",
    number: app.clientPhone || app.number || "",
    clientPhone: app.clientPhone || app.number || "",
    service: app.service || primaryService.name || "",
    service_ar:
      app.service_ar || primaryService.name_ar || primaryService.name || "",
    price: Number(app.price || 0),
    originalPrice: app.originalPrice ? Number(app.originalPrice) : null,
    discount: Number(app.discount || 0),
    duration: Number(app.totalDuration || app.duration || 30),
    workerId: app.workerId || rawServices[0]?.workerId || null,
    workerName: app.workerName || rawServices[0]?.worker?.name || null,
    workerIds: rawServices.map((s) => s.workerId).filter(Boolean),
    services: rawServices.map((s) => ({
      ...s,
      workerName: s.workerName || s.worker?.name || null,
    })),
    date: app.date,
    time: app.time,
    status: app.status || "pending",
    notes: app.notes || "",
    createdAt: app.createdAt || new Date().toISOString(),
  };
};

export const appointmentsService = {
  // Fetch dashboard appointments from the backend
  fetchAppointments: async (uid, onData) => {
    try {
      const response = await appointmentsApi.getAll({ limit: 50, page: 1 });
      const appointments = Array.isArray(response) ? response : [];
      const formatted = appointments.map(formatAppointmentForFrontend);
      formatted.total = response?.total ?? formatted.length;
      formatted.page = response?.page ?? 1;
      formatted.totalPages = response?.totalPages ?? 1;

      if (typeof onData === "function") {
        onData(formatted);
      }

      return formatted;
    } catch (err) {
      console.error("Failed to fetch appointments:", err);
      if (typeof onData === "function") {
        onData([]);
      }
      return [];
    }
  },

  // Fetch all appointments for analytics and charts
  fetchAllData: (uid, onData) => {
    let isSubscribed = true;

    appointmentsApi
      .getAll({ limit: 50, page: 1 })
      .then((appointments) => {
        if (!isSubscribed) return;
        const list = Array.isArray(appointments) ? appointments : [];
        const formatted = list.map(formatAppointmentForFrontend);
        if (typeof onData === "function") {
          onData(formatted);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch all appointments for analytics:", err);
      });

    return () => {
      isSubscribed = false;
    };
  },

  // Get total count of appointments
  getAppointmentsCount: async (uid) => {
    try {
      const data = await appointmentsApi.getAll({ limit: 1 });
      return data?.total ?? (Array.isArray(data) ? data.length : 0);
    } catch (err) {
      console.error("Failed to get appointments count:", err);
      return 0;
    }
  },

  // Add new appointment from dashboard
  addAppointment: async (
    appointmentData,
    user,
    now,
    item,
    allServices = [],
  ) => {
    try {
      const formattedTime = padTime(appointmentData.time || "09:00");
      const clientName =
        appointmentData.name || appointmentData.clientName || "";
      const clientPhone =
        appointmentData.number || appointmentData.clientPhone || "";

      let servicesPayload = undefined;
      if (
        Array.isArray(appointmentData.services) &&
        appointmentData.services.length > 0
      ) {
        servicesPayload = appointmentData.services.map((s) => ({
          serviceId: s.id || s.serviceId,
          workerId: s.workerId || null,
          quantity: Number(s.selectedQuantity || s.quantity || 1),
        }));
      }

      const payload = {
        date: appointmentData.date,
        time: formattedTime,
        clientName,
        clientPhone,
        notes: appointmentData.notes || null,
        source: "dashboard",
        bookingType: appointmentData.packageId
          ? "package"
          : appointmentData.giftCardId
            ? "gift_card"
            : "normal",
        serviceId:
          appointmentData.serviceId || appointmentData.services?.[0]?.id,
        workerId:
          appointmentData.workerId ||
          appointmentData.services?.[0]?.workerId ||
          null,
        services: servicesPayload,
        packageId: appointmentData.packageId || undefined,
        packageWorkers: appointmentData.packageWorkers || undefined,
        giftCardId: appointmentData.giftCardId || undefined,
        promoCode: appointmentData.promoCode || null,
        applyKidsDiscount: Boolean(appointmentData.kidsDiscount),
      };

      const result = await appointmentsApi.create(payload);

      if (item && useNotificationsStore.getState().addNotification) {
        useNotificationsStore.getState().addNotification(item);
      }

      return formatAppointmentForFrontend(result?.data || result);
    } catch (err) {
      console.error("Error creating appointment via API:", err);
      const friendlyMessage =
        err.response?.data?.message || err.message || "فشل في إضافة الموعد";
      throw new Error(friendlyMessage);
    }
  },

  // Update existing appointment
  updateAppointment: async (
    appointmentId,
    appointmentData,
    user,
    now,
    item,
    allServices = [],
  ) => {
    try {
      let servicesPayload = undefined;
      if (
        Array.isArray(appointmentData.services) &&
        appointmentData.services.length > 0
      ) {
        servicesPayload = appointmentData.services.map((s) => ({
          serviceId: s.id || s.serviceId,
          workerId: s.workerId || null,
          quantity: Number(s.selectedQuantity || s.quantity || 1),
        }));
      }
      const payload = {
        date: appointmentData.date,
        time: appointmentData.time ? padTime(appointmentData.time) : undefined,
        clientName: appointmentData.name || appointmentData.clientName,
        clientPhone: appointmentData.number || appointmentData.clientPhone,
        notes: appointmentData.notes,
        status: appointmentData.status,
        serviceId:
          appointmentData.serviceId || appointmentData.services?.[0]?.id,
        workerId:
          appointmentData.workerId ||
          appointmentData.services?.[0]?.workerId ||
          null,
        services: servicesPayload,
        promoCode: appointmentData.promoCode || undefined,
        applyKidsDiscount: Boolean(appointmentData.kidsDiscount),
      };

      const result = await appointmentsApi.update(appointmentId, payload);

      if (item && useNotificationsStore.getState().addNotification) {
        useNotificationsStore.getState().addNotification(item);
      }

      return {
        data: formatAppointmentForFrontend(result?.data || result),
      };
    } catch (err) {
      console.error("Error updating appointment via API:", err);
      const friendlyMessage =
        err.response?.data?.message || err.message || "فشل في تحديث الموعد";
      throw new Error(friendlyMessage);
    }
  },

  // Confirm appointment
  confirmAppointment: async (itemId, item) => {
    try {
      await appointmentsApi.updateStatus(itemId, { status: "confirmed" });
      if (item && useNotificationsStore.getState().addNotification) {
        useNotificationsStore.getState().addNotification(item);
      }
    } catch (err) {
      console.error("Failed to confirm appointment:", err);
      throw err;
    }
  },

  // Cancel appointment
  cancelAppointment: async (itemId, item) => {
    try {
      await appointmentsApi.updateStatus(itemId, { status: "cancelled" });
      if (item && useNotificationsStore.getState().addNotification) {
        useNotificationsStore.getState().addNotification(item);
      }
    } catch (err) {
      console.error("Failed to cancel appointment:", err);
      throw err;
    }
  },

  // Delete appointment
  deleteAppointment: async (docId) => {
    try {
      await appointmentsApi.delete(docId);
    } catch (err) {
      console.error("Failed to delete appointment:", err);
      throw err;
    }
  },

  // Fetch more appointments for pagination
  fetchMoreAppointments: async (uid, page) => {
    const response = await appointmentsApi.getAll({ limit: 50, page });
    const appointments = Array.isArray(response) ? response : [];
    return {
      data: appointments.map(formatAppointmentForFrontend),
      total: response?.total ?? appointments.length,
      page: response?.page ?? page,
      totalPages: response?.totalPages ?? page,
    };
  },
};

export default appointmentsService;
