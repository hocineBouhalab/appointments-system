import { create } from "zustand";
import { publicBookingService } from "../services/publicBookingService";

const usePublicBookingStore = create((set) => ({
  providerInfo: null,
  services: [],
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
      
      set({ 
        providerInfo, 
        services,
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

  submitBooking: async (appointmentData, uid, providerInfo, selectedService) => {
    set({ isLoading: true, error: null });
    try {
      // 1. Re-fetch the latest booked slots from the database right before submission
      const latestBookedSlots = await publicBookingService.fetchBookedSlots(uid, appointmentData.date);
      const filteredSlots = latestBookedSlots.filter(app => app.serviceId === selectedService?.id);

      // 2. Calculate dynamic capacity based on day of week
      const [year, month, day] = appointmentData.date.split('-');
      const safeLocalDate = new Date(year, month - 1, day);
      const dayName = safeLocalDate.toLocaleDateString('en-US', { weekday: 'long' });
      let capacity = selectedService?.capacity || 1;
      if (selectedService?.capacityByDay && selectedService.capacityByDay[dayName] !== undefined) {
        capacity = selectedService.capacityByDay[dayName];
      }

      // 3. Re-calculate available slots using the latest data
      const { getAvailableSlots } = await import("../services/timeUtils");
      const availableSlots = getAvailableSlots(
        safeLocalDate,
        providerInfo.workingHours,
        providerInfo.holidays || [],
        filteredSlots,
        providerInfo.slotInterval || 30,
        selectedService?.duration || 30,
        capacity,
        providerInfo.useFixedInterval ?? true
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
      const result = await publicBookingService.createAppointment(appointmentData, uid, capacity);
      
      if (result === true || result?.success === true) {
        set({ isSuccess: true, isLoading: false });
        return true;
      } else {
        // Now it sets the explicit Arabic error returned by createAppointment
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
