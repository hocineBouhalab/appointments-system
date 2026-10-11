import { create } from "zustand";
import { appointmentsService } from "../services/appointmentsService";
import { clientsService } from "../services/clientsService";
import { serviceOfService } from "../services/serviceOfService";
import useUiStore from "./uiStore";
import { parseLocalDate } from "../services/timeUtils";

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
  lastDoc: null,
  hasMore: true,
  Modul: false,
  modalMode: "create",
  editingAppointment: null,
  currentStatusFilter: "All Status",
  currentServiceFilter: "All Service",

  togglemodul: () => set((state) => ({
    Modul: !state.Modul,
    modalMode: state.Modul ? "create" : "create",
    editingAppointment: state.Modul ? null : null,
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
    if (!uid) return;
    
    let { listenerCount, unsubListeners, currentUid } = get();

    // Reset if user changes
    if (currentUid !== uid) {
      if (unsubListeners) unsubListeners();
      set({ Appointments: [], filteredData: [], allDataForAnalytics: [], listenerCount: 0, currentUid: uid, unsubListeners: null });
      listenerCount = 0;
    }

    const newCount = listenerCount + 1;
    set({ listenerCount: newCount, currentUid: uid });

    if (newCount === 1) {
      // 1. Fetch Paginated UI Data
      const unsubUI = appointmentsService.fetchAppointments(uid, (data, snapshot) => {
        const sortedData = data; // Already sorted by Firestore
        const lastVisible = snapshot.docs[snapshot.docs.length - 1];
        
        const { currentStatusFilter, currentServiceFilter } = get();
        
        // Apply existing filters to new data
        const filtered = sortedData.filter((app) =>
          appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
        );

        set({
          Appointments: sortedData,
          filteredData: filtered,
          lastDoc: lastVisible,
          hasMore: data.length === 50
        });
      });

      // 2. Fetch ALL Data for Analytics (Counters/Charts)
      const unsubAnalytics = appointmentsService.fetchAllData(uid, (allData) => {
        set({ allDataForAnalytics: allData });
      });

      set({
        unsubListeners: () => {
          unsubUI();
          unsubAnalytics();
        }
      });
    }

    return () => {
      // Use setTimeout to prevent immediate unmount/remount glitches in React Strict Mode or fast navigation
      setTimeout(() => {
        const currentCount = get().listenerCount - 1;
        set({ listenerCount: Math.max(0, currentCount) });
        
        if (currentCount <= 0) {
          const unsub = get().unsubListeners;
          if (unsub) unsub();
          set({ unsubListeners: null, listenerCount: 0, currentUid: null });
        }
      }, 10000); // 10 seconds delay to prevent re-fetching on rapid navigation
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

  addAPpointements: async (info, user, item, allServices = []) => {
    try {
      const now = new Date().toISOString();

      const clientResult = await clientsService.updateClientWithAppointment(info, user, now);
      if (clientResult?.id) {
        info.clientId = clientResult.id;
      }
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

  confirmBtn: async (itemId, item) => {
    // Optimistic Update
    const { Appointments, allDataForAnalytics, currentStatusFilter, currentServiceFilter } = get();
    
    const updateStatus = (list) => list.map(app => 
      app.id === itemId ? { ...app, status: "confirmed" } : app
    );

    const updatedAppointments = updateStatus(Appointments);
    const updatedAllData = updateStatus(allDataForAnalytics);
    
    const filtered = updatedAppointments.filter((app) =>
      appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
    );

    set({ 
      Appointments: updatedAppointments,
      filteredData: filtered,
      allDataForAnalytics: updatedAllData
    });

    try {
      await appointmentsService.confirmAppointment(itemId, item);
      return true;
    } catch (error) {
      console.error("error failed to update", itemId, error);
      useUiStore.getState().showToast("Failed to confirm appointment.", "error");
      return false;
    }
  },

  cancelBtn: async (itemID, item) => {
    // Optimistic Update
    const { Appointments, allDataForAnalytics, currentStatusFilter, currentServiceFilter } = get();
    
    const updateStatus = (list) => list.map(app => 
      app.id === itemID ? { ...app, status: "cancelled" } : app
    );

    const updatedAppointments = updateStatus(Appointments);
    const updatedAllData = updateStatus(allDataForAnalytics);
    
    const filtered = updatedAppointments.filter((app) =>
      appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
    );

    set({ 
      Appointments: updatedAppointments,
      filteredData: filtered,
      allDataForAnalytics: updatedAllData
    });

    try {
      await appointmentsService.cancelAppointment(itemID, item);
      return true;
    } catch (error) {
      console.error("failed to cancel ", itemID, error);
      useUiStore.getState().showToast("Failed to cancel appointment.", "error");
      return false;
    }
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

  deleteAppointment: async (docId, serviceid, price, status) => {
    // Optimistic Update
    const { Appointments, filteredData, allDataForAnalytics } = get();
    
    const removeFromList = (list) => list.filter(app => app.id !== docId);
    
    set({
      Appointments: removeFromList(Appointments),
      filteredData: removeFromList(filteredData),
      allDataForAnalytics: removeFromList(allDataForAnalytics)
    });

    try {
      await appointmentsService.deleteAppointment(docId);
      // Only decrement if the deleted appointment was confirmed
      if (status === "confirmed") {
        await serviceOfService.editeBookingServiceCancel(serviceid, price);
      }
      console.info("successful delete and conditional counter update");
      useUiStore.getState().showToast("Appointment deleted successfully.", "success");
    } catch (err) {
      console.error("failed to delete appointment", err);
      useUiStore.getState().showToast("Failed to delete appointment.", "error");
    }
  },

  fetchMore: async (uid) => {
    const lastDoc = get().lastDoc;
    if (!lastDoc || !uid) return;

    try {
      const snapshot = await appointmentsService.fetchMoreAppointments(uid, lastDoc);
      if (snapshot.empty) {
        set({ hasMore: false });
        return;
      }

      const newData = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));

      const lastVisible = snapshot.docs[snapshot.docs.length - 1];
      const allData = [...get().Appointments, ...newData];

      // Keep current filters applied
      const { currentStatusFilter, currentServiceFilter } = get();
      const filtered = allData.filter((app) =>
        appointmentMatchesFilters(app, currentStatusFilter, currentServiceFilter)
      );

      set({
        Appointments: allData,
        filteredData: filtered,
        lastDoc: lastVisible,
        hasMore: newData.length === 50
      });
    } catch (error) {
      console.error("Error fetching more appointments:", error);
      useUiStore.getState().showToast("Failed to load more appointments.", "error");
    }
  },
}));

export default useAppointmentsStore;
