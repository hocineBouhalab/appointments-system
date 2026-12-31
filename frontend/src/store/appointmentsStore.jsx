import { create } from "zustand";
import { appointmentsService, formatAppointmentForFrontend } from "../services/appointmentsService";
import useUiStore from "./uiStore";
import { parseLocalDate } from "../services/timeUtils";

let appointmentsFetchPromise = null;
let appointmentsFetchUid = null;
let appointmentsFetchRevision = null;

const normalizeText = (value) => (value || "").toString().trim().toLowerCase();

const appointmentMatchesServiceFilter = (appointment, serviceFilter) => {
  if (serviceFilter === "All Service") return true;

  const targetService = normalizeText(serviceFilter);
  if (!targetService) return true;

  const directMatches = [
    appointment?.service,
    appointment?.service_ar,
  ].some((value) => normalizeText(value) === targetService);

  if (directMatches) return true;

  return Array.isArray(appointment?.services) && appointment.services.some((service) =>
    [service?.name, service?.name_ar].some((value) => normalizeText(value) === targetService)
  );
};

const appointmentMatchesFilters = (appointment, statusFilter, serviceFilter) => {
  const matchStatus = statusFilter === "All Status" || appointment.status === statusFilter;
  return matchStatus && appointmentMatchesServiceFilter(appointment, serviceFilter);
};

const useAppointmentsStore = create((set, get) => ({
  Appointments: [],
  filteredData: [],
  allDataForAnalytics: [],
  AllAppointmentsCount: 0,
  currentPage: 0,
  totalPages: 0,
  hasMore: true,
  isFetchingMore: false,
  isFetchingAppointments: true,
  appointmentsError: null,
  loadedUid: null,
  appointmentsRevision: 0,
  Modul: false,
  modalMode: "create",
  editingAppointment: null,
  currentStatusFilter: "All Status",
  currentServiceFilter: "All Service",

  togglemodul: () => set((state) => ({
    Modul: !state.Modul,
    modalMode: "create",
    editingAppointment: null,
  })),
  openCreateModal: () => set({ Modul: true, modalMode: "create", editingAppointment: null }),
  openEditModal: (appointment) => set({
    Modul: true,
    modalMode: "edit",
    editingAppointment: appointment || null,
  }),
  closeModal: () => set({ Modul: false, modalMode: "create", editingAppointment: null }),

  listenerCount: 0,
  unsubListeners: null,
  currentUid: null,

  fetchAppoint: (uid) => {
    if (!uid) return () => {};

    let cancelled = false;

    const load = async () => {
      try {
        const previousUid = get().loadedUid;
        set({
          listenerCount: 1,
          currentUid: uid,
          isFetchingAppointments: true,
          appointmentsError: null,
          ...(previousUid && previousUid !== uid
            ? {
                Appointments: [],
                filteredData: [],
                allDataForAnalytics: [],
                AllAppointmentsCount: 0,
                currentPage: 0,
                totalPages: 0,
                hasMore: true,
              }
            : {}),
        });

        if (!appointmentsFetchPromise || appointmentsFetchUid !== uid) {
          const request = appointmentsService.fetchAppointments(uid);
          appointmentsFetchUid = uid;
          appointmentsFetchPromise = request;
          appointmentsFetchRevision = get().appointmentsRevision;
          request.then(
            () => {
              if (appointmentsFetchPromise === request) {
                appointmentsFetchPromise = null;
                appointmentsFetchUid = null;
                appointmentsFetchRevision = null;
              }
            },
            () => {
              if (appointmentsFetchPromise === request) {
                appointmentsFetchPromise = null;
                appointmentsFetchUid = null;
                appointmentsFetchRevision = null;
              }
            },
          );
        }

        const request = appointmentsFetchPromise;
        const requestRevision = appointmentsFetchRevision;
        const data = await request;
        if (cancelled) return;

        if (requestRevision !== get().appointmentsRevision) {
          set({ listenerCount: 0, unsubListeners: null });
          if (get().currentUid === uid) {
            setTimeout(() => {
              if (get().currentUid === uid) get().fetchAppoint(uid);
            }, 0);
          }
          return;
        }

        const sortedData = Array.isArray(data) ? data : [];
        const { currentStatusFilter, currentServiceFilter } = get();

        const filtered = sortedData.filter((app) =>
          appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
        );

        set({
          Appointments: sortedData,
          filteredData: filtered,
          allDataForAnalytics: sortedData,
          isFetchingAppointments: false,
          appointmentsError: null,
          loadedUid: uid,
          AllAppointmentsCount: Number(data?.total) || sortedData.length,
          currentPage: Number(data?.page) || 1,
          totalPages: Number(data?.totalPages) || 1,
          hasMore:
            (Number(data?.page) || 1) < (Number(data?.totalPages) || 1),
          listenerCount: 0,
          unsubListeners: null,
        });
      } catch (error) {
        if (cancelled) return;
        console.error("Store: failed to fetch appointments", error);
        set({
          listenerCount: 0,
          unsubListeners: null,
          isFetchingAppointments: false,
          appointmentsError:
            error?.userMessage ||
            error?.message ||
            "Failed to load appointments.",
        });
      }
    };

    load();
    return () => {
      cancelled = true;
      set({
        listenerCount: 0,
        unsubListeners: null,
        isFetchingAppointments: false,
      });
    };
  },

  appointmentsCount: async (uid) => {
    if (!uid) return;
    const count = await appointmentsService.getAppointmentsCount(uid);
    set({ AllAppointmentsCount: count });
  },

  filterByStatus: (status, service) => {
    const s = status !== undefined ? status : get().currentStatusFilter;
    const ser = service !== undefined ? service : get().currentServiceFilter;
    
    const all = get().Appointments;
    const result = all.filter((app) => appointmentMatchesFilters(app, s, ser));
    set({ 
      filteredData: result,
      currentStatusFilter: s,
      currentServiceFilter: ser
    });
  },

  searchAppointments: (query) => {
    const { Appointments, currentStatusFilter, currentServiceFilter } = get();
    
    let result = Appointments;

    // Apply Status/Service Filters first
    result = result.filter((app) =>
      appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
    );

    // Then Apply Search
    if (query.trim()) {
      result = result.filter((data) => {
        const targetName = (data.name || data.clientName || "").toLowerCase();
        return targetName.includes(query.toLowerCase());
      });
    }

    set({ filteredData: result });
  },

  // Pure state actions (State Container)
  addAppointmentToStore: (newApp) => {
    if (!newApp) return;
    set((state) => {
      const alreadyExists = state.Appointments.some((a) => a.id === newApp.id);
      const updated = [newApp, ...state.Appointments.filter((a) => a.id !== newApp.id)];
      const { currentStatusFilter, currentServiceFilter } = state;
      const filtered = updated.filter((app) =>
        appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
      );
      return {
        Appointments: updated,
        filteredData: filtered,
        allDataForAnalytics: updated,
        appointmentsRevision: state.appointmentsRevision + 1,
        AllAppointmentsCount:
          (state.AllAppointmentsCount || state.Appointments.length) +
          (alreadyExists ? 0 : 1),
      };
    });
  },

  updateAppointmentInStore: (id, updatedData) => {
    set((state) => {
      const updateList = (list) =>
        list.map((app) => (app.id === id ? { ...app, ...updatedData } : app));
      const updatedAppointments = updateList(state.Appointments);
      const updatedAllData = updateList(state.allDataForAnalytics);
      const filtered = updatedAppointments.filter((app) =>
        appointmentMatchesFilters(app, state.currentStatusFilter, state.currentServiceFilter)
      );
      return {
        Appointments: updatedAppointments,
        filteredData: filtered,
        allDataForAnalytics: updatedAllData,
        appointmentsRevision: state.appointmentsRevision + 1,
      };
    });
  },

  removeAppointmentFromStore: (id) => {
    set((state) => {
      const updatedAppointments = state.Appointments.filter((app) => app.id !== id);
      const updatedAllData = state.allDataForAnalytics.filter((app) => app.id !== id);
      const filtered = updatedAppointments.filter((app) =>
        appointmentMatchesFilters(app, state.currentStatusFilter, state.currentServiceFilter)
      );
      return {
        Appointments: updatedAppointments,
        filteredData: filtered,
        allDataForAnalytics: updatedAllData,
        appointmentsRevision: state.appointmentsRevision + 1,
        AllAppointmentsCount: Math.max(
          0,
          (state.AllAppointmentsCount || state.Appointments.length) - 1,
        ),
      };
    });
  },

  addAPpointements: async (info, user, item, allServices = []) => {
    try {
      const now = new Date().toISOString();
      await appointmentsService.addAppointment(
        info,
        user,
        now,
        item,
        allServices
      );
    } catch (error) {
      console.error("Error Adding appointments: ", error);
      useUiStore.getState().showToast("Failed to add appointment. Please try again.", "error");
      throw error;
    }
  },

  editAppointment: async (appointmentId, info, user, item, allServices = []) => {
    try {
      const now = new Date().toISOString();
      return await appointmentsService.updateAppointment(
        appointmentId,
        info,
        user,
        now,
        item,
        allServices
      );
    } catch (error) {
      console.error("Error updating appointment: ", error);
      useUiStore.getState().showToast("Failed to update appointment. Please try again.", "error");
      throw error;
    }
  },

  _updateAppointmentStatus: async (itemId, item, newStatus, serviceFn, errorMsg) => {
    // Optimistic Update
    const { Appointments, allDataForAnalytics, currentStatusFilter, currentServiceFilter } = get();
    const previousAppointments = Appointments;
    const previousAnalytics = allDataForAnalytics;

    const updateStatus = (list) => list.map(app =>
      app.id === itemId ? { ...app, status: newStatus } : app
    );

    const updatedAppointments = updateStatus(Appointments);
    const updatedAllData = updateStatus(allDataForAnalytics);

    const filtered = updatedAppointments.filter((app) =>
      appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
    );

    set({
      Appointments: updatedAppointments,
      filteredData: filtered,
      allDataForAnalytics: updatedAllData,
      appointmentsRevision: get().appointmentsRevision + 1,
    });

    try {
      await serviceFn(itemId, item);
      return true;
    } catch (error) {
      console.error(`Failed to update appointment to ${newStatus}:`, itemId, error);
      const rolledBackFiltered = previousAppointments.filter((app) =>
        appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
      );
      set({
        Appointments: previousAppointments,
        filteredData: rolledBackFiltered,
        allDataForAnalytics: previousAnalytics,
      });
      useUiStore.getState().showToast(errorMsg, "error");
      return false;
    }
  },

  confirmBtn: async (itemId, item) => {
    return get()._updateAppointmentStatus(
      itemId,
      item,
      "confirmed",
      appointmentsService.confirmAppointment,
      "Failed to confirm appointment."
    );
  },

  cancelBtn: async (itemID, item) => {
    return get()._updateAppointmentStatus(
      itemID,
      item,
      "cancelled",
      appointmentsService.cancelAppointment,
      "Failed to cancel appointment."
    );
  },

  chartLines: () => {
    const all = get().allDataForAnalytics;
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const today = new Date();
    const StartOfW = new Date(today);
    StartOfW.setDate(today.getDate() - today.getDay());
    StartOfW.setHours(0, 0, 0, 0);
    const EndOfW = new Date(StartOfW);
    (EndOfW.setDate(StartOfW.getDate() + 6), EndOfW.setHours(23, 59, 59, 999));
    return days.map((day, index) => {
      const daysApp = all.filter((app) => {
        const appDate = parseLocalDate(app.date);
        return (
          appDate.getDay() === index && appDate >= StartOfW && appDate <= EndOfW
        );
      });
      return {
        name: day,
        confirmed: daysApp.filter((app) => app.status === "confirmed").length,
        pending: daysApp.filter((app) => app.status === "pending").length,
        cancelled: daysApp.filter((app) => app.status === "cancelled").length,
      };
    });
  },

  deleteAppointment: async (docId) => {
    // Optimistic Update
    const { Appointments, filteredData, allDataForAnalytics } = get();

    const removeFromList = (list) => list.filter(app => app.id !== docId);

    set({
      Appointments: removeFromList(Appointments),
      filteredData: removeFromList(filteredData),
      allDataForAnalytics: removeFromList(allDataForAnalytics),
      appointmentsRevision: get().appointmentsRevision + 1,
      AllAppointmentsCount: Math.max(
        0,
        (get().AllAppointmentsCount || Appointments.length) - 1,
      ),
    });

    try {
      await appointmentsService.deleteAppointment(docId);
      useUiStore.getState().showToast("Appointment deleted successfully.", "success");
    } catch (err) {
      console.error("failed to delete appointment", err);
      useUiStore.getState().showToast("Failed to delete appointment.", "error");
    }
  },

  fetchMore: async (uid) => {
    const { currentPage, hasMore, isFetchingMore } = get();
    if (!uid || !hasMore || isFetchingMore) return;

    set({ isFetchingMore: true });
    try {
      const page = await appointmentsService.fetchMoreAppointments(
        uid,
        currentPage + 1,
      );
      if (page.data.length === 0) {
        set({ hasMore: false });
        return;
      }

      const { Appointments } = get();
      const existingIds = new Set(Appointments.map((app) => app.id));
      const newData = page.data.filter((app) => !existingIds.has(app.id));
      const allData = [...Appointments, ...newData];

      // Keep current filters applied
      const { currentStatusFilter, currentServiceFilter } = get();
      const filtered = allData.filter((app) =>
        appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
      );

      set({
        Appointments: allData,
        filteredData: filtered,
        allDataForAnalytics: allData,
        AllAppointmentsCount: Number(page.total) || get().AllAppointmentsCount,
        currentPage: page.page,
        totalPages: page.totalPages,
        hasMore: page.page < page.totalPages,
      });
    } catch (error) {
      console.error("Error fetching more appointments:", error);
      useUiStore.getState().showToast("Failed to load more appointments.", "error");
    } finally {
      set({ isFetchingMore: false });
    }
  },

  handleRealtimeAppointmentCreated: (rawAppointment) => {
    if (!rawAppointment || !rawAppointment.id) return;
    const newAppointment = formatAppointmentForFrontend(rawAppointment);
    const { Appointments, allDataForAnalytics, currentStatusFilter, currentServiceFilter } = get();
    if (Appointments.some(a => a.id === newAppointment.id)) return;

    const updatedList = [newAppointment, ...Appointments];
    const updatedAnalytics = [newAppointment, ...allDataForAnalytics];
    const filtered = updatedList.filter(app => appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter));

    set({
      Appointments: updatedList,
      filteredData: filtered,
      allDataForAnalytics: updatedAnalytics,
      appointmentsRevision: get().appointmentsRevision + 1,
      AllAppointmentsCount: (get().AllAppointmentsCount || 0) + 1,
    });
  },

  handleRealtimeStatusUpdated: (rawAppointment) => {
    if (!rawAppointment || !rawAppointment.id) return;
    const updatedAppointment = formatAppointmentForFrontend(rawAppointment);
    const { Appointments, allDataForAnalytics, currentStatusFilter, currentServiceFilter } = get();

    const updateItem = (list) => list.map(a => a.id === updatedAppointment.id ? { ...a, ...updatedAppointment } : a);
    const updatedList = updateItem(Appointments);
    const updatedAnalytics = updateItem(allDataForAnalytics);
    const filtered = updatedList.filter(app => appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter));

    set({
      Appointments: updatedList,
      filteredData: filtered,
      allDataForAnalytics: updatedAnalytics,
      appointmentsRevision: get().appointmentsRevision + 1,
    });
  },

  handleRealtimeAppointmentDeleted: (appointmentId) => {
    if (!appointmentId) return;
    const { Appointments, allDataForAnalytics, currentStatusFilter, currentServiceFilter } = get();

    const filterOut = (list) => list.filter(a => a.id !== appointmentId);
    const updatedList = filterOut(Appointments);
    const updatedAnalytics = filterOut(allDataForAnalytics);
    const filtered = updatedList.filter(app => appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter));

    set({
      Appointments: updatedList,
      filteredData: filtered,
      allDataForAnalytics: updatedAnalytics,
      appointmentsRevision: get().appointmentsRevision + 1,
      AllAppointmentsCount: Math.max(
        0,
        (get().AllAppointmentsCount || Appointments.length) - 1,
      ),
    });
  },
}));

export default useAppointmentsStore;
