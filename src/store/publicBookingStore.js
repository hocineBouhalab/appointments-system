import { create } from "zustand";
import { publicBookingService } from "../services/publicBookingService";
import { clientsService } from "../services/clientsService";

const usePublicBookingStore = create((set) => ({
  providerInfo: null,
  services: [],
  workers: [],
  packages: [],
  bookedSlots: [],
  isLoading: false, // For initial page load
  isLoadingSlots: false, // For loading booked slots when date changes
  error: null,
  isSuccess: false,
  lastBooking: null,
  clientLoyaltyVisits: 0,
  clientLoyaltyTotalConfirmed: 0,
  clientLoyaltyTier: null,
  isCheckingLoyalty: false,

  checkLoyaltyStatus: async (uid, phoneNumber) => {
    const normalizedDigits = String(phoneNumber || "").replace(/\D/g, "");
    if (!normalizedDigits || normalizedDigits.length < 8) {
      set({ clientLoyaltyVisits: 0, clientLoyaltyTier: null });
      return;
    }
    set({ isCheckingLoyalty: true });
    try {
      const visitDatesResult = await publicBookingService.checkClientLoyalty(uid, phoneNumber);
      const visitDates = Array.isArray(visitDatesResult?.visitDates) ? visitDatesResult.visitDates : [];
      const visits = visitDates.length; // Unique visit days
      const totalConfirmed = visitDatesResult?.totalConfirmed || 0;

      // Ensure providerInfo is loaded before computing tier (avoid race where loyalty settings not yet available)
      let providerInfo = usePublicBookingStore.getState().providerInfo;
      if (!providerInfo) {
        try {
          providerInfo = await publicBookingService.fetchProviderInfo(uid);
          // Update store so UI can react to the provider info as well
          set({ providerInfo });
        } catch (err) {
          console.warn('Failed to fetch provider info while checking loyalty:', err);
        }
      }
      
      // Determine tier
      let currentTier = null;
      // providerInfo variable now available (from store or freshly fetched)
      providerInfo = providerInfo || usePublicBookingStore.getState().providerInfo;
      if (providerInfo?.loyaltyProgram?.enabled && providerInfo.loyaltyProgram.tiers) {
        const discountApplyMode = providerInfo.loyaltyProgram.discountApplyMode || 'all_after_threshold';
        // Sort tiers by requiredBookings descending
        const sortedTiers = [...providerInfo.loyaltyProgram.tiers].sort((a, b) => b.requiredBookings - a.requiredBookings);
        for (const tier of sortedTiers) {
          if (discountApplyMode === 'all_after_threshold') {
            if (visits >= tier.requiredBookings) {
              currentTier = tier;
              break;
            }
          } else if (discountApplyMode === 'only_at_threshold') {
            if (visits > 0 && (visits + 1) % (Number(tier.requiredBookings || 0) + 1) === 0) {
              currentTier = tier;
              break;
            }
          }
        }
      }

      set({ 
        clientLoyaltyVisits: visits, 
        clientLoyaltyTotalConfirmed: totalConfirmed,
        clientLoyaltyDates: visitDates,
        clientLoyaltyTier: currentTier,
        isCheckingLoyalty: false 
      });
    } catch (err) {
      console.error(err);
      set({ clientLoyaltyVisits: 0, clientLoyaltyTotalConfirmed: 0, clientLoyaltyDates: [], clientLoyaltyTier: null, isCheckingLoyalty: false });
    }
  },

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
      
      const { packageService } = await import("../services/packageService");
      const packages = await packageService.fetchPublicPackages(uid);
      
      set({ 
        providerInfo, 
        services,
        workers,
        packages,
        holidays: providerInfo.holidays,
        slotInterval: providerInfo.slotInterval,
        capacity: providerInfo.capacity,
        useFixedInterval: providerInfo.useFixedInterval,
        isLoading: false 
      });
    } catch (err) {
      console.error("Store error:", err);
      let errorMessage = err.message || "Failed to load booking page";
      if (typeof errorMessage === "string" && errorMessage.toLowerCase().includes("offline")) {
        errorMessage = "عذراً، يبدو أنك غير متصل بالإنترنت. يرجى التحقق من الاتصال والمحاولة مرة أخرى.";
      }
      set({ error: errorMessage, isLoading: false });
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
        if (srv.capacityByDay && srv.capacityByDay[dayName] !== undefined) {
          dayCapacities[srv.id] = srv.capacityByDay[dayName];
        } else {
          dayCapacities[srv.id] = srv.capacity ?? 1;
        }
      });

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
        Object.fromEntries(allServices.map(s => [s.id, s])),
        providerInfo.useWorkerFilter ?? false // Pass worker filter setting
      );

      // 4. If the chosen time is no longer available, reject the booking
      if (!availableSlots.includes(appointmentData.time)) {
        set({ 
          error: "عذراً، لقد تم حجز هذا الوقت للتو من قبل شخص آخر. يرجى اختيار وقت آخر.", 
          isLoading: false 
        });
        return false;
      }

      // 5. Time is still available — look up client link through the public-safe index
      let clientId = null;
      try {
        const normalizedNumber = appointmentData.number.replace(/\D/g, "");
        const clientLink = await clientsService.findPublicClientLink(uid, normalizedNumber);
        clientId = clientLink?.clientId;
        
        // Fallback to phone search if not indexed
        if (!clientId) {
          clientId = await clientsService.findClientByPhone(uid, normalizedNumber);
        }
      } catch (e) {
        console.warn("Client lookup failed, continuing without clientId:", e);
      }
      
      if (clientId) {
        appointmentData.clientId = clientId;
      }

      // 6. Proceed to save
      const result = await publicBookingService.createAppointment(appointmentData, uid, dayCapacities, currentWorkers, allServices);
      
      if (result === true || result?.success === true) {
        try {
          const syncResult = await clientsService.syncClientFromPublicBooking(
            appointmentData,
            uid,
            new Date().toISOString(),
          );
          if (syncResult?.id && !appointmentData.clientId) {
            appointmentData.clientId = syncResult.id;
          }
        } catch (clientErr) {
          console.warn("Failed to sync client record after public booking:", clientErr);
        }

        set({ isSuccess: true, isLoading: false, lastBooking: appointmentData });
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
    set({ isLoadingSlots: true });
    try {
      const bookedSlots = await publicBookingService.fetchBookedSlots(uid, date);
      set({ bookedSlots, isLoadingSlots: false });
      return bookedSlots;
    } catch (err) {
      console.error(err);
      set({ bookedSlots: [], isLoadingSlots: false });
      return [];
    }
  },
  
  resetBooking: () => set({ isSuccess: false, error: null, bookedSlots: [], lastBooking: null })
}));

export default usePublicBookingStore;
