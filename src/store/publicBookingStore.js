import { create } from "zustand";
import { publicBookingService } from "../services/publicBookingService";
import { clientsService } from "../services/clientsService";

const usePublicBookingStore = create((set) => ({
  providerInfo: null,
  services: [],
  workers: [],
  bookedSlots: [],
  isLoading: false,
  error: null,
  isSuccess: false,

  fetchProviderData: async (uid) => {
    set({ isLoading: true, error: null });
    try {
      const providerInfo = await publicBookingService.fetchProviderInfo(uid);
      if (!providerInfo) {
        set({ error: "Provider not found. Please check the URL.", isLoading: false });
        return;
      }
      
      const services = await publicBookingService.fetchProviderServices(uid);
      const workers = await publicBookingService.fetchPublicWorkers(uid);
      
      set({ 
        providerInfo, 
        services,
        workers,
        holidays: providerInfo.holidays,
        slotInterval: providerInfo.slotInterval,
        capacity: providerInfo.capacity,
        useFixedInterval: providerInfo.useFixedInterval,
        isLoading: false 
      });
    } catch (err) {
      console.error("Store error:", err);
      set({ error: err.message || "Failed to load booking page", isLoading: false });
    }
  },

  submitBooking: async (appointmentData, uid, providerInfo, selectedServices, allServices = []) => {
    set({ isLoading: true, error: null });
    const currentWorkers = usePublicBookingStore.getState().workers || []; // Fix ReferenceError
    
    try {
      // 1. Re-fetch the latest booked slots from the database right before submission
      const latestBookedSlots = await publicBookingService.fetchBookedSlots(uid, appointmentData.date);

      // 2. Calculate dynamic capacities for all selected services for this day
      const [year, month, day] = appointmentData.date.split('-');
      const safeLocalDate = new Date(year, month - 1, day);
      const dayName = safeLocalDate.toLocaleDateString('en-US', { weekday: 'long' });
      
      const dayCapacities = {};
      selectedServices.forEach(srv => {
        console.log(`📦 Processing service: ${srv.id} (${srv.name}) - capacity: ${srv.capacity}, capacityByDay:`, srv.capacityByDay);
        if (srv.capacityByDay && srv.capacityByDay[dayName] !== undefined) {
          dayCapacities[srv.id] = srv.capacityByDay[dayName];
          console.log(`  ✅ Using capacityByDay[${dayName}] = ${dayCapacities[srv.id]}`);
        } else {
          dayCapacities[srv.id] = srv.capacity ?? 1;
          console.log(`  ✅ Using default capacity = ${dayCapacities[srv.id]}`);
        }
      });

      console.log("📦 FINAL dayCapacities:", dayCapacities);
      console.log("📦 FINAL selectedServices:", selectedServices.map(s => ({ id: s.id, name: s.name })));

      // 3. Re-calculate available slots using the latest data and multi-service logic
      const { getAvailableSlotsForMultiService } = await import("../services/timeUtils");
      const availableSlots = getAvailableSlotsForMultiService(
        safeLocalDate,
        providerInfo.workingHours,
        providerInfo.holidays || [],
        latestBookedSlots,
        selectedServices,
        dayCapacities,
        providerInfo.slotInterval || 30,
        providerInfo.useFixedInterval ?? true,
        providerInfo.capacity ?? 1,
        currentWorkers,
        Object.fromEntries(allServices.map(s => [s.id, s]))
      );

      // 4. If the chosen time is no longer available, reject the booking
      if (!availableSlots.includes(appointmentData.time)) {
        set({ 
          error: "عذراً، لقد تم حجز هذا الوقت للتو من قبل شخص آخر. يرجى اختيار وقت آخر.", 
          isLoading: false 
        });
        return false;
      }

      // 5. Time is still available, proceed to save
      const result = await publicBookingService.createAppointment(appointmentData, uid, dayCapacities, currentWorkers, allServices);
      
      if (result === true || result?.success === true) {
        // Update client record in clients page
        try {
          await clientsService.updateClientWithAppointment(
            appointmentData,
            { uid, displayName: "Public Client" },
            new Date().toISOString()
          );
        } catch (clientErr) {
          console.warn("Failed to update client record, but booking was successful:", clientErr);
        }

        set({ isSuccess: true, isLoading: false });
        return true;
      } else {
        set({ 
          error: result?.message || "حدث خطأ أثناء تأكيد الحجز، يرجى المحاولة مرة أخرى.", 
          isLoading: false 
        });
        return false;
      }
    } catch (err) {
      console.error(err);
      set({ error: "حدث خطأ غير متوقع، يرجى إعادة المحاولة.", isLoading: false });
      return false;
    }
  },

  fetchBookedSlotsForDate: async (uid, date) => {
    set({ isLoading: true });
    try {
      const bookedSlots = await publicBookingService.fetchBookedSlots(uid, date);
      set({ bookedSlots, isLoading: false });
      return bookedSlots;
    } catch (err) {
      console.error(err);
      set({ bookedSlots: [], isLoading: false });
      return [];
    }
  },
  
  resetBooking: () => set({ isSuccess: false, error: null, bookedSlots: [] })
}));

export default usePublicBookingStore;
