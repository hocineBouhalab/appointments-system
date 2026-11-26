import { create } from "zustand";
import { publicBookingService } from "../services/publicBookingService";

const providerDataRequests = new Map();

const usePublicBookingStore = create((set, get) => ({
  providerInfo: null,
  loadedProviderId: null,
  services: [],
  workers: [],
  packages: [],
  offers: [],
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
  pricePreview: null,
  isLoadingPricePreview: false,

  fetchPricePreview: async (uid, previewData) => {
    set({ isLoadingPricePreview: true });
    try {
      const data = await publicBookingService.getPricePreview(uid, previewData);
      set({ pricePreview: data, isLoadingPricePreview: false });
      return data;
    } catch (err) {
      console.warn("fetchPricePreview error:", err);
      set({ pricePreview: null, isLoadingPricePreview: false });
      return null;
    }
  },

  checkLoyaltyStatus: async (uid, phoneNumber) => {
    const normalizedDigits = String(phoneNumber || "").replace(/\D/g, "");
    if (!normalizedDigits || normalizedDigits.length < 8) {
      set({
        clientLoyaltyVisits: 0,
        clientLoyaltyTier: null,
        isCheckingLoyalty: false,
      });
      return;
    }
    set({ isCheckingLoyalty: true });
    try {
      const data = await publicBookingService.checkLoyaltyStatus(
        uid,
        phoneNumber,
      );
      set({
        clientLoyaltyVisits: data?.visits || 0,
        clientLoyaltyTotalConfirmed: data?.totalSpent || 0,
        clientLoyaltyTier: data?.currentTier || null,
        isCheckingLoyalty: false,
      });
    } catch (err) {
      console.error("checkLoyaltyStatus error:", err);
      set({
        clientLoyaltyVisits: 0,
        clientLoyaltyTotalConfirmed: 0,
        clientLoyaltyTier: null,
        isCheckingLoyalty: false,
      });
    }
  },

  fetchProviderData: async (uid) => {
    if (!uid) return;
    if (get().loadedProviderId === uid && get().providerInfo) return;

    const pendingRequest = providerDataRequests.get(uid);
    if (pendingRequest) return pendingRequest;

    set({ isLoading: true, error: null });
    const request = (async () => {
      try {
        const providerInfo = await publicBookingService.fetchProviderInfo(uid);
        if (!providerInfo) {
          set({
            error: "Provider not found. Please check the URL.",
            isLoading: false,
          });
          return;
        }

        const [services, workers, packages] = await Promise.all([
          publicBookingService.fetchProviderServices(uid),
          publicBookingService.fetchPublicWorkers(uid),
          import("../services/packageService").then(({ packageService }) =>
            packageService.fetchPublicPackages(uid),
          ),
        ]);

        set({
          providerInfo,
          services,
          workers,
          packages,
          offers: providerInfo.offers || [],
          holidays: providerInfo.holidays,
          slotInterval: providerInfo.slotInterval,
          capacity: providerInfo.capacity,
          useFixedInterval: providerInfo.useFixedInterval,
          loadedProviderId: uid,
          isLoading: false,
        });
      } catch (err) {
        console.error("Store error:", err);
        let errorMessage = err.message || "Failed to load booking page";
        if (
          typeof errorMessage === "string" &&
          errorMessage.toLowerCase().includes("offline")
        ) {
          errorMessage =
            "عذراً، يبدو أنك غير متصل بالإنترنت. يرجى التحقق من الاتصال والمحاولة مرة أخرى.";
        }
        set({ error: errorMessage, isLoading: false });
      } finally {
        providerDataRequests.delete(uid);
      }
    })();

    providerDataRequests.set(uid, request);
    return request;
  },

  submitBooking: async (
    appointmentData,
    uid,
    providerInfo,
    selectedServices,
    allServices = [],
  ) => {
    set({ isLoading: true, error: null });
    const currentWorkers = usePublicBookingStore.getState().workers || []; // Fix ReferenceError

    try {
      // 1. Pull the latest availability from the backend, which is the source of truth
      // for both slot generation and business capacity rules.
      const availableSlots = await publicBookingService.fetchAvailableSlots(
        uid,
        {
          date: appointmentData.date,
          serviceIds: selectedServices.map((s) => s.id),
          packageId: appointmentData.packageId || null,
        },
      );

      // 2. If the chosen time is no longer available, reject the booking
      if (!availableSlots.includes(appointmentData.time)) {
        set({
          error:
            "عذراً، لقد تم حجز هذا الوقت للتو من قبل شخص آخر. يرجى اختيار وقت آخر.",
          isLoading: false,
        });
        return false;
      }

      // 3. Proceed to save directly - backend resolves and links client atomically
      const result = await publicBookingService.createAppointment(
        appointmentData,
        uid,
      );

      if (result === true || result?.success === true) {
        set({
          isSuccess: true,
          isLoading: false,
          lastBooking: appointmentData,
        });
        return true;
      } else {
        set({
          error:
            result?.message ||
            "حدث خطأ أثناء تأكيد الحجز، يرجى المحاولة مرة أخرى.",
          isLoading: false,
        });
        return false;
      }
    } catch (err) {
      console.error(err);
      set({
        error: "حدث خطأ غير متوقع، يرجى إعادة المحاولة.",
        isLoading: false,
      });
      return false;
    }
  },

  fetchBookedSlotsForDate: async (uid, date) => {
    set({ isLoadingSlots: true });
    try {
      const bookedSlots = await publicBookingService.fetchBookedSlots(
        uid,
        date,
      );
      set({ bookedSlots, isLoadingSlots: false });
      return bookedSlots;
    } catch (err) {
      console.error(err);
      set({ bookedSlots: [], isLoadingSlots: false });
      return [];
    }
  },

  resetBooking: () =>
    set({ isSuccess: false, error: null, bookedSlots: [], lastBooking: null }),
}));

export default usePublicBookingStore;
