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

  submitBooking: async (appointmentData, uid) => {
    set({ isLoading: true, error: null });
    try {
      const success = await publicBookingService.createAppointment(appointmentData, uid);
      if (success) {
        set({ isSuccess: true, isLoading: false });
      } else {
        set({ error: "Failed to submit booking", isLoading: false });
      }
    } catch {
      set({ error: "An unexpected error occurred", isLoading: false });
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
