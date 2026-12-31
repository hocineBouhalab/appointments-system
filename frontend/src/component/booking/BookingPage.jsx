import React, { useEffect, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { calculateFinalPrice } from "../../services/offerService";
import {
  LuCheck,
  LuCalendar,
  LuUser,
  LuPhone,
  LuLanguages,
  LuBanknote,
  LuPlus,
  LuFileText,
  LuTrash2,
  LuArrowRight,
  LuStar,
} from "react-icons/lu";
import { IoLogoWhatsapp } from "react-icons/io5";
import "./booking.css";
import SocialMediaLinks from "./SocialMediaLinks";
import { publicBookingService } from "../../services/publicBookingService";
import {
  buildWhatsAppPaymentURL,
  getWhatsAppPaymentEnabled,
  getWhatsAppNumberFromProvider,
} from "../../services/whatsappUtils";
import {
  calculateTotalDuration,
  getServiceTimeline,
  getAssignableWorkersForService,
  getWorkerBusyWindowsForAppointments,
  hasValidWorkerAssignment,
  isBusinessClosedDate,
  padTime,
  formatTimeTo12Hour,
} from "../../services/timeUtils";
import useAvailableSlots from "../../hooks/useAvailableSlots";
import {
  applyQuantityToService,
  getServiceDisplayLabel,
  getServiceMaxQuantity,
  getServiceMinQuantity,
  getServiceQuantityText,
  getServiceSelectedQuantity,
  isQuantityBasedService,
} from "../../services/serviceQuantityUtils";
import {
  initServerTime,
  getSalonTodayStr,
} from "../../services/serverTimeService";

const CheckCircle2Compat = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0 mt-0.5 text-green-600"
  >
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

const WarnIconCompat = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0 mt-0.5 text-amber-600"
  >
    <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const BookingPage = ({ onBack, initialService = null }) => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const {
    providerInfo,
    services,
    workers,
    bookedSlots,
    isLoading,
    error,
    isSuccess,
    lastBooking,
    clientLoyaltyTier,
    isCheckingLoyalty,
    checkLoyaltyStatus,
    fetchProviderData,
    submitBooking,
    fetchBookedSlotsForDate,
    pricePreview,
    fetchPricePreview,
  } = usePublicBookingStore();
  const storeOffers = usePublicBookingStore((state) => state.offers);
  const offers =
    storeOffers && storeOffers.length > 0
      ? storeOffers
      : providerInfo?.offers || [];
  const isPromoCodeEnabled = providerInfo?.promoCodeEnabled !== false;

  // State variables
  const [step, setStep] = useState(1);
  const [isNavigating, setIsNavigating] = useState(false); // Prevents double-clicks
  const [selectedServices, setSelectedServices] = useState(() =>
    initialService
      ? [
          applyQuantityToService(
            initialService,
            getServiceMinQuantity(initialService),
          ),
        ]
      : [],
  );
  const [workerSelections, setWorkerSelections] = useState({}); // { serviceId: workerId | null }
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [eligibleReview, setEligibleReview] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewWorkerId, setReviewWorkerId] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [activeNote, setActiveNote] = useState(null);
  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [showNoteField, setShowNoteField] = useState(false);
  const [clientNote, setClientNote] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [validationError, setValidationError] = useState(null);
  const [quantityModalService, setQuantityModalService] = useState(null);
  const [quantityValue, setQuantityValue] = useState(1);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const {
    availableSlots,
    isLoadingAvailableSlots,
    availabilityError,
    retryAvailableSlots,
  } = useAvailableSlots(
    uid,
    selectedDate,
    selectedServices.map((service) => service.id),
  );

  const resetSchedulingSelection = () => {
    setSelectedTime("");
    setWorkerSelections({});
    setValidationError(null);
  };

  const showServiceNote = (srv) => {
    if (srv?.note && srv.note.trim()) {
      setActiveNote(srv.note);
      setShowNoteOverlay(true);
    }
  };

  const removeSelectedService = (serviceId) => {
    setSelectedServices((prev) => prev.filter((s) => s.id !== serviceId));
    setWorkerSelections((prev) => {
      if (!(serviceId in prev)) return prev;
      const next = { ...prev };
      delete next[serviceId];
      return next;
    });
    resetSchedulingSelection();
  };

  const upsertSelectedService = (nextService) => {
    setSelectedServices((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.id === nextService.id,
      );
      if (existingIndex === -1) return [...prev, nextService];
      return prev.map((item, index) =>
        index === existingIndex ? nextService : item,
      );
    });
    resetSchedulingSelection();
  };

  const openQuantityModal = (srv, existingService = null) => {
    const source = existingService || srv;
    setQuantityModalService(source);
    setQuantityValue(getServiceSelectedQuantity(source));
  };

  const toggleService = (srv) => {
    const existing = selectedServices.find((s) => s.id === srv.id);

    if (isQuantityBasedService(srv)) {
      openQuantityModal(srv, existing);
      return;
    }

    if (existing) {
      removeSelectedService(srv.id);
      return;
    }

    upsertSelectedService({ ...srv });
    showServiceNote(srv);
  };

  const groupedServices = useMemo(() => {
    if (!services || services.length === 0) return {};
    return services.reduce((acc, srv) => {
      const cat =
        srv.category ||
        srv.categoryName ||
        (i18n.language?.startsWith("ar") ? "أخرى" : "Other");
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(srv);
      return acc;
    }, {});
  }, [services, i18n.language]);

  const categoryOptions = useMemo(() => {
    const categories = Object.keys(groupedServices);
    return [
      {
        key: "all",
        label: t("services.allServices", "All Services"),
      },
      ...categories.map((category) => ({
        key: category,
        label: category,
      })),
    ];
  }, [groupedServices, t]);

  const filteredGroupedServices = useMemo(() => {
    const effectiveCategory =
      selectedCategory === "all" || groupedServices[selectedCategory]
        ? selectedCategory
        : "all";

    if (effectiveCategory === "all") return groupedServices;
    return { [effectiveCategory]: groupedServices[effectiveCategory] };
  }, [groupedServices, selectedCategory]);

  useEffect(() => {
    if (uid) {
      fetchProviderData(uid);
      initServerTime(); // Initialize server time offset
    }
  }, [uid, fetchProviderData]);

  useEffect(() => {
    if (uid && selectedDate) {
      fetchBookedSlotsForDate(uid, selectedDate);
    }
  }, [uid, selectedDate, fetchBookedSlotsForDate]);

  useEffect(() => {
    if (!isSuccess || !uid || !clientPhone) return;
    let active = true;
    publicBookingService
      .checkEligibleReview(uid, clientPhone)
      .then((result) => {
        if (active) setEligibleReview(result?.eligible ? result : null);
      });
    return () => {
      active = false;
    };
  }, [isSuccess, uid, clientPhone]);

  // Synchronize price preview with authoritative backend pricing engine
  useEffect(() => {
    if (
      !uid ||
      selectedServices.length === 0 ||
      !selectedDate ||
      !isPhoneVerified
    ) {
      return;
    }
    const timer = setTimeout(() => {
      fetchPricePreview(uid, {
        date: selectedDate,
        services: selectedServices.map((s) => ({
          serviceId: s.id,
          workerId: workerSelections[s.id] || s.workerId || null,
          quantity: s.selectedQuantity || 1,
        })),
        clientPhone: clientPhone || null,
        promoCode: isPromoCodeEnabled ? (appliedPromoCode || null) : null,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [uid, selectedDate, selectedServices, workerSelections, clientPhone, appliedPromoCode, isPromoCodeEnabled, isPhoneVerified, fetchPricePreview]);

  const servicesMap = useMemo(
    () => Object.fromEntries(services.map((service) => [service.id, service])),
    [services],
  );

  const selectedDayName = useMemo(() => {
    if (!selectedDate) return null;
    const [year, month, day] = selectedDate.split("-");
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      weekday: "long",
    });
  }, [selectedDate]);

  const currentSequenceTimeline = useMemo(() => {
    if (selectedServices.length === 0) return [];
    const sequenceStart = new Date(
      `1970-01-01T${padTime(selectedTime || "00:00")}:00`,
    );
    const shiftStart = providerInfo?.workingHours?.[selectedDayName]?.start;
    if (shiftStart) {
      const shiftStartTime = new Date(`1970-01-01T${padTime(shiftStart)}:00`);
      if (sequenceStart < shiftStartTime)
        sequenceStart.setDate(sequenceStart.getDate() + 1);
    }
    return getServiceTimeline(sequenceStart, selectedServices);
  }, [selectedServices, selectedTime, providerInfo, selectedDayName]);

  const currentWorkerBusyWindows = useMemo(() => {
    const shiftStart = providerInfo?.workingHours?.[selectedDayName]?.start;
    return getWorkerBusyWindowsForAppointments(
      bookedSlots,
      servicesMap,
      shiftStart,
    );
  }, [bookedSlots, servicesMap, providerInfo, selectedDayName]);

  const dateOptions = useMemo(() => {
    const [year, month, day] = getSalonTodayStr(providerInfo?.country).split("-").map(Number);
    const firstDate = new Date(year, month - 1, day);

    return Array.from({ length: 14 }, (_, offset) => {
      const date = new Date(firstDate);
      date.setDate(firstDate.getDate() + offset);
      const isoDate = `${date.getFullYear()}-${String(
        date.getMonth() + 1,
      ).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

      return {
        date,
        isoDate,
        isClosed: isBusinessClosedDate(isoDate, providerInfo),
        weekday: new Intl.DateTimeFormat(
          i18n.language?.startsWith("ar") ? "ar-SA-u-nu-latn" : "en-US",
          { weekday: "short" },
        ).format(date),
      };
    });
  }, [i18n.language, providerInfo]);

  const displayAvailableSlots = useMemo(() => {
    const hasChosenWorker = Object.values(workerSelections).some(Boolean);
    if (!hasChosenWorker || !selectedDayName) return availableSlots;

    return availableSlots.filter((slot) => {
      const sequenceStart = new Date(
        `1970-01-01T${padTime(slot)}:00`,
      );
      const shiftStart = providerInfo?.workingHours?.[selectedDayName]?.start;
      if (shiftStart) {
        const shiftStartTime = new Date(
          `1970-01-01T${padTime(shiftStart)}:00`,
        );
        if (sequenceStart < shiftStartTime) {
          sequenceStart.setDate(sequenceStart.getDate() + 1);
        }
      }

      return hasValidWorkerAssignment({
        sequenceTimeline: getServiceTimeline(sequenceStart, selectedServices),
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: workerSelections,
      });
    });
  }, [
    availableSlots,
    workerSelections,
    selectedDayName,
    providerInfo,
    selectedServices,
    workers,
    currentWorkerBusyWindows,
  ]);

  const formatPrice = (price) =>
    formatMoney(price, providerInfo?.currency, i18n.language);

  const isServiceEligibleForLoyalty = (srv) => {
    if (!clientLoyaltyTier) return false;
    const includedServiceIds = Array.isArray(
      clientLoyaltyTier.includedServiceIds,
    )
      ? clientLoyaltyTier.includedServiceIds
      : [];

    if (includedServiceIds.length === 0) return true;
    return includedServiceIds.includes(srv.id);
  };

  const getFinalPrice = (srv) => {
    const previewItem = pricePreview?.breakdown?.find(
      (item) => item.id === srv.id || item.serviceId === srv.id,
    );
    if (previewItem && typeof previewItem.finalPrice === "number") {
      const quantity = Number(previewItem.quantity || srv.selectedQuantity || 1);
      return quantity > 1
        ? previewItem.finalPrice / quantity
        : previewItem.finalPrice;
    }

    const price = parseFloat(srv.price) || 0;
    try {
      const loyaltyTier =
        clientLoyaltyTier && isServiceEligibleForLoyalty(srv)
          ? clientLoyaltyTier
          : null;
      const pricing = calculateFinalPrice({
        offers: offers || providerInfo?.offers || [],
        selectedDate,
        serviceId: srv.id,
        originalPrice: price,
        loyaltyTier,
        enteredPromoCode: isPromoCodeEnabled ? appliedPromoCode : null,
      });
      return pricing.finalPrice;
    } catch (e) {
      console.warn("Pricing calculation failed for service", srv.id, e);
      return price;
    }
  };

  const hasWorkers = workers && workers.length > 0;

  const handleNextStep = () => {
    if (isNavigating) return;
    if (step === 1 && selectedServices.length === 0) return;
    if (step === 2 && (!selectedDate || !selectedTime)) return;
    if (
      step === 3 &&
      providerInfo?.useWorkerFilter &&
      hasWorkers &&
      selectedServices.some((service) => !workerSelections[service.id])
    ) {
      setValidationError(
        t(
          "workers.mustSelectWorkerForEach",
          "You must select a staff member for each service.",
        ),
      );
      return;
    }
    if (
      step === 3 &&
      selectedTime &&
      !hasValidWorkerAssignment({
        sequenceTimeline: currentSequenceTimeline,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: workerSelections,
      })
    ) {
      setValidationError(
        i18n.language?.startsWith("ar")
          ? "الموظفة المختارة غير متاحة في هذا الوقت. اختاري وقتاً آخر."
          : "The selected staff member is not available at this time. Choose another time.",
      );
      setSelectedTime("");
      return;
    }

    setIsNavigating(true);
    setTimeout(() => {
      setStep(step + 1);
      setIsNavigating(false);
    }, 100);
  };

  const getWorkersForService = (serviceId) => {
    if (!workers || workers.length === 0) {
      if (providerInfo?.useWorkerFilter) return [];
      return [];
    }

    let filtered = workers.filter((w) => {
      const active = w.isActive !== false;
      const rawSpecs = w.specializations || w.specializedServices || [];
      const specIds = Array.isArray(rawSpecs)
        ? rawSpecs.map((s) =>
          typeof s === "object" && s !== null ? s.serviceId : s,
        )
        : [];
      return active && (specIds.length === 0 || specIds.includes(serviceId));
    });

    if (providerInfo?.useWorkerFilter && filtered.length === 0) {
      return [];
    }

    if (selectedDayName) {
      filtered = filtered.filter((w) => w.workingDays?.[selectedDayName]);
    }

    if (providerInfo?.useWorkerFilter && filtered.length === 0) {
      return [];
    }

    if (selectedDayName && selectedTime) {
      return getAssignableWorkersForService({
        sequenceTimeline: currentSequenceTimeline,
        targetServiceId: serviceId,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: workerSelections,
      });
    }

    return filtered;
  };

  if (error || !providerInfo) {
    return (
      <div className="booking-page error-state flex flex-col items-center justify-center min-h-[400px] p-6 text-center">
        <div className="bg-rose-50 border border-rose-100 p-8 rounded-3xl shadow-sm max-w-md w-full">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <LuPhone size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 mb-2">
            {t("reports.error") || "Error"}
          </h2>
          <p className="text-slate-600 font-medium mb-6">
            {error || "Provider not found"}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 transition-all"
          >
            {t("common.retry", "Retry")}
          </button>
        </div>
      </div>
    );
  }

  const handleWorkerSelection = (serviceId, workerId) => {
    if (!workerId) {
      setWorkerSelections((prev) => ({ ...prev, [serviceId]: null }));
      return;
    }

    if (selectedDayName && selectedTime) {
      const isValidSelection = hasValidWorkerAssignment({
        sequenceTimeline: currentSequenceTimeline,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: {
          ...workerSelections,
          [serviceId]: workerId,
        },
      });

      if (!isValidSelection) {
        setValidationError(
          t(
            "workers.selectionConflict",
            "This worker assignment is not possible at this time. Choose different staff members or change the time.",
          ),
        );
        return;
      }
    }

    setValidationError(null);
    setWorkerSelections((prev) => ({ ...prev, [serviceId]: workerId }));
  };

  const dateStep = 2;
  const workerStep = 3;
  const detailsStep = 4;
  const reviewStep = 5;
  const isArabic = i18n.language?.startsWith("ar");
  const stepLabels = isArabic
    ? ["الخدمة", "الوقت", "الأخصائية", "البيانات", "المراجعة"]
    : ["Service", "Time", "Specialist", "Details", "Review"];

  const handleContinueToReview = (event) => {
    event.preventDefault();
    if (!clientName.trim() || !isPhoneVerified) return;
    setStep(reviewStep);
  };

  const handleBackStep = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    setTimeout(() => {
      setStep(step - 1);
      setIsNavigating(false);
    }, 100);
  };

  const handleVerifyPhone = async (e) => {
    e?.preventDefault?.();
    if (!clientPhone || clientPhone.replace(/\D/g, "").length < 8) return;
    await checkLoyaltyStatus(uid, clientPhone);
    setIsPhoneVerified(true);
    usePublicBookingStore.setState({ pricePreview: null });
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (
      !clientName ||
      !clientPhone ||
      !selectedDate ||
      !selectedTime ||
      selectedServices.length === 0 ||
      !isPhoneVerified
    )
      return;

    if (providerInfo?.useWorkerFilter && hasWorkers) {
      const servicesWithoutWorkers = selectedServices.filter(
        (srv) => !workerSelections[srv.id],
      );
      if (servicesWithoutWorkers.length > 0) {
        setValidationError(
          t(
            "workers.mustSelectWorkerForEach",
            "You must select a staff member for each service or change the time",
          ),
        );
        return;
      }
    }

    const subtotal = selectedServices.reduce(
      (sum, s) => sum + (parseFloat(s.price) || 0),
      0,
    );
    const previewedTotal =
      typeof pricePreview?.finalPrice === "number"
        ? pricePreview.finalPrice
        : selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0);
    const previewedDiscount =
      typeof pricePreview?.discountAmount === "number"
        ? pricePreview.discountAmount
        : Math.max(0, subtotal - previewedTotal);
    const totalPrice = previewedTotal;
    const discountAmount = previewedDiscount;

    const totalDuration = calculateTotalDuration(selectedServices);

    const getWorkerName = (workerId) => {
      if (!workerId) return null;
      const w = workers.find((wr) => wr.id === workerId);
      return w
        ? i18n.language?.startsWith("ar")
          ? w.name
          : w.name_en || w.name
        : null;
    };

    const appointmentData = {
      name: clientName,
      number: clientPhone,
      date: selectedDate,
      time: selectedTime,
      services: selectedServices.map((s) => ({
        id: s.id || "",
        serviceId: s.id || "",
        name: s.name || "",
        name_ar: s.name_ar || s.name || "",
        price: getFinalPrice(s),
        originalPrice: parseFloat(s.price) || 0,
        duration: s.duration || 30,
        selectedQuantity: getServiceSelectedQuantity(s),
        unitPrice: Number(s.unitPrice ?? s.basePrice ?? s.price) || 0,
        unitDuration:
          Number(s.unitDuration ?? s.baseDuration ?? s.duration) || 0,
        useQuantitySelector: !!s.useQuantitySelector,
        quantityLabel: s.quantityLabel || "",
        quantityLabel_ar: s.quantityLabel_ar || "",
        restDuration: Number(s.restDuration || 0),
        hasRest: !!s.hasRest,
        allowParallel: !!s.allowParallel,
        workerId: workerSelections[s.id] || null,
        workerName: getWorkerName(workerSelections[s.id]) || null,
      })),
      serviceId: selectedServices[0].id,
      service:
        selectedServices.length > 1
          ? `${selectedServices[0].name} +${selectedServices.length - 1}`
          : selectedServices[0].name,
      service_ar:
        selectedServices.length > 1
          ? `${selectedServices[0].name_ar || selectedServices[0].name} +${selectedServices.length - 1}`
          : selectedServices[0].name_ar || selectedServices[0].name,
      workerIds: [...new Set(Object.values(workerSelections).filter(Boolean))],
      price: totalPrice,
      subtotal,
      discount: discountAmount,
      loyaltyTier:
        pricePreview?.appliedTier?.name ||
        clientLoyaltyTier?.name ||
        null,
      promoCode: isPromoCodeEnabled ? (appliedPromoCode || null) : null,
      duration: totalDuration,
      status: "pending",
      notes: t("appointments.publicBookingNote", "Booked via Public Link"),
      customerNote: clientNote || null,
    };

    const success = await submitBooking(
      appointmentData,
      uid,
      providerInfo,
      selectedServices,
      services,
    );
    if (!success) {
      setStep(dateStep);
      setSelectedTime("");
      fetchBookedSlotsForDate(uid, selectedDate);
    }
  };

  const currentSubtotal = selectedServices.reduce(
    (sum, s) => sum + (parseFloat(s.price) || 0),
    0,
  );
  const hasPricePreview =
    selectedServices.length > 0 &&
    Boolean(selectedDate) &&
    pricePreview &&
    typeof pricePreview.finalPrice === "number";
  const currentTotalPrice =
    hasPricePreview
      ? pricePreview.finalPrice
      : selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0);

  const currentDiscountAmount =
    hasPricePreview && typeof pricePreview.discountAmount === "number"
      ? pricePreview.discountAmount
      : Math.max(0, currentSubtotal - currentTotalPrice);

  const submitReview = async () => {
    if (!eligibleReview?.appointment?.id || reviewRating < 1) return;
    setIsSubmittingReview(true);
    try {
      await publicBookingService.createPublicReview(uid, {
        appointmentId: eligibleReview.appointment.id,
        phone: clientPhone,
        rating: reviewRating,
        comment: reviewComment,
        workerId: reviewWorkerId || null,
      });
      setEligibleReview(null);
    } catch (err) {
      console.warn("Failed to submit review:", err);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleQuantityConfirm = () => {
    if (!quantityModalService) return;
    const resolved = applyQuantityToService(
      quantityModalService,
      quantityValue,
    );
    upsertSelectedService(resolved);
    showServiceNote(quantityModalService);
    setQuantityModalService(null);
  };

  const handleQuantityRemove = () => {
    if (!quantityModalService?.id) return;
    removeSelectedService(quantityModalService.id);
    setQuantityModalService(null);
  };

  if (isSuccess) {
    const isAR = i18n.language?.startsWith("ar");
    const appointmentData = lastBooking || {
      name: clientName,
      number: clientPhone,
      date: selectedDate,
      time: selectedTime,
      services: selectedServices.map((s, idx) => ({
        ...s,
        name: s.name,
        name_ar: s.name_ar || s.name,
        price: getFinalPrice(s),
        workerName:
          workers.find((w) => w.id === workerSelections[s.id])?.name || null,
        selectedQuantity: getServiceSelectedQuantity(s),
      })),
      price: selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0),
      subtotal: selectedServices.reduce(
        (sum, s) => sum + (parseFloat(s.price) || 0),
        0,
      ),
      discount:
        typeof pricePreview?.discountAmount === "number"
          ? pricePreview.discountAmount
          : 0,
      loyaltyTier:
        pricePreview?.appliedTier?.name ||
        clientLoyaltyTier?.name ||
        null,
      duration: calculateTotalDuration(selectedServices),
      customerNote: clientNote || null,
    };

    const paymentEnabled = getWhatsAppPaymentEnabled(providerInfo);
    const waNumberFormatted = getWhatsAppNumberFromProvider(providerInfo);
    const paymentNumberValid =
      paymentEnabled && waNumberFormatted && waNumberFormatted.length >= 11;

    const waUrl = paymentNumberValid
      ? buildWhatsAppPaymentURL({
        providerInfo,
        clientName: clientName || appointmentData.name,
        appointment: appointmentData,
        isArabic: isAR,
      })
      : "";

    const totalAmount = Number(appointmentData.price || 0);
    const currencyCode = providerInfo?.currency || "sar";

    return (
      <div
        dir={i18n.language?.startsWith("ar") ? "rtl" : "ltr"}
        className="mahjz-booking booking-page success-state booking-success-screen relative"
      >
        <div className={`booking-success-layout mahjz-success-new relative z-10 ${eligibleReview ? "booking-success-with-review" : ""}`} dir="ltr">
          {/* Header */}
          <div className="booking-success-confirmation" dir={isAR ? "rtl" : "ltr"}>
            <div className="booking-success-mark flex items-center justify-center rounded-full">
              <LuCheck size={30} />
            </div>
            <h2 className="text-xl font-black leading-tight">
              {isAR ? "يسعدنا لقاؤكِ! تم الحجز بنجاح" : "Booking confirmed"}
            </h2>
            <p className="text-white/75 font-medium text-sm leading-relaxed">
              {isAR
                ? clientName || appointmentData.name
                  ? `أهلاً ${clientName || appointmentData.name}، تم تسجيل موعدكِ بنجاح. نتطلع إلى لقائكِ.`
                  : "تم تسجيل موعدكِ بنجاح. نتطلع إلى لقائكِ."
                : "Your appointment is confirmed. We look forward to welcoming you."}
            </p>
          </div>

          {/* Ticket Body */}
          <div className="booking-success-body p-3 sm:p-4" dir={isAR ? "rtl" : "ltr"}>
            <div className="booking-success-details rounded-mahj-lg border border-mahj-line bg-mahj-paper p-4 space-y-4">
              <div className="border-b border-dashed border-slate-200 pb-5">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 text-center">
                  {isAR ? "الخدمات المطلوبة" : "Requested Services"}
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {(appointmentData.services || []).map((s, idx) => (
                    <span
                      key={idx}
                      translate="no"
                      className="notranslate bg-white px-3 py-1.5 rounded-lg text-sm font-bold text-slate-700 border border-slate-200 shadow-sm flex items-center gap-1.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                      {getServiceDisplayLabel(s, isAR)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-1 text-center space-y-2">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {isAR ? "تاريخ ووقت الموعد" : "Appointment Date & Time"}
                </p>
                <div className="flex items-center justify-center gap-2 text-slate-800 font-black text-lg">
                  <LuCalendar className="text-blue-500" />
                  <span>
                    {new Date(
                      (appointmentData.date || selectedDate) + "T00:00:00",
                    ).toLocaleDateString(isAR ? "ar-SA" : "en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <div
                  translate="no"
                  className="notranslate inline-flex items-center justify-center bg-blue-50 text-blue-700 px-5 py-2 rounded-xl font-black border border-blue-100 shadow-sm text-lg tabular-nums tracking-wide"
                >
                  {formatTimeTo12Hour(
                    appointmentData.time || selectedTime,
                    i18n.language,
                  )}
                </div>
              </div>

              {(appointmentData.services || []).some((s) => s.workerName) && (
                <div className="pt-2 border-t border-dashed border-slate-200 text-center">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    {isAR ? "العاملات المختارات" : "Assigned Staff"}
                  </p>
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {[
                      ...new Set(
                        (appointmentData.services || [])
                          .map((s) => s.workerName)
                          .filter(Boolean),
                      ),
                    ].map((wn, idx) => (
                      <span
                        key={idx}
                        translate="no"
                        className="notranslate inline-flex items-center px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100"
                      >
                        💁 {wn}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(appointmentData.loyaltyTier || appointmentData.discount > 0) && (
                <div className="rounded-mahj-md border border-mahj-line bg-mahj-violet-tint px-3 py-2.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    {appointmentData.loyaltyTier && (
                      <span className="font-bold text-mahj-violet-dark">
                        {isAR ? "مستوى الولاء:" : "Loyalty tier:"} {appointmentData.loyaltyTier}
                      </span>
                    )}
                    {Number(appointmentData.discount || 0) > 0 && (
                      <span className="font-extrabold text-mahj-violet-dark">
                        {isAR ? "تم خصم" : "Discount"} {formatMoney(Number(appointmentData.discount), currencyCode)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {isAR ? "المبلغ الإجمالي" : "TOTAL"}
                </span>
                <span
                  translate="no"
                  className="notranslate inline-flex items-center gap-1 text-xl font-black text-emerald-700 bg-emerald-50 px-4 py-1.5 rounded-xl border border-emerald-200"
                >
                  <LuBanknote size={18} className="text-emerald-600" />
                  {formatMoney(totalAmount, currencyCode)}
                </span>
              </div>
            </div>

            {eligibleReview && (
              <div className="booking-success-review rounded-2xl border border-mahj-line bg-mahj-paper p-4">
                <h3 className="font-extrabold text-mahj-ink">
                  {isAR ? "قيّمي تجربتك في الصالون" : "Review your salon experience"}
                </h3>
                {eligibleReview.workers?.length > 0 && (
                  <div className="mt-3">
                    <label className="mb-2 block text-xs font-bold text-mahj-muted">
                      {isAR ? "العاملة اختياريًا" : "Specialist (optional)"}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {eligibleReview.workers.map((worker) => (
                        <button
                          key={worker.id}
                          type="button"
                          onClick={() => setReviewWorkerId(worker.id)}
                          className={`rounded-mahj-md border px-3 py-2 text-xs font-bold ${
                            reviewWorkerId === worker.id
                              ? "border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark"
                              : "border-mahj-line bg-white text-mahj-ink-soft"
                          }`}
                        >
                          {isAR ? worker.name : worker.nameEn || worker.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-4 flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      onClick={() => setReviewRating(rating)}
                      className="p-1"
                      aria-label={`${rating}/5`}
                    >
                      <LuStar
                        size={28}
                        className={
                          rating <= reviewRating
                            ? "fill-mahj-clay text-mahj-clay"
                            : "text-mahj-line"
                        }
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  value={reviewComment}
                  onChange={(event) => setReviewComment(event.target.value)}
                  maxLength={1000}
                  placeholder={isAR ? "شاركينا رأيك اختياريًا..." : "Share your feedback (optional)..."}
                  className="mt-3 min-h-20 w-full rounded-mahj-md border border-mahj-line bg-white p-3 text-sm outline-none focus:border-mahj-violet"
                />
                <button
                  type="button"
                  onClick={submitReview}
                  disabled={reviewRating < 1 || isSubmittingReview}
                  className="mt-3 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 font-extrabold text-white disabled:opacity-50"
                >
                  {isSubmittingReview
                    ? (isAR ? "جاري الإرسال..." : "Submitting...")
                    : (isAR ? "إرسال التقييم" : "Submit review")}
                </button>
              </div>
            )}

            {/* WhatsApp / Payment Section */}
            {paymentEnabled && (
              <div
                className={`booking-success-extra rounded-2xl overflow-hidden border transition-all ${paymentNumberValid ? "border-mahj-line shadow-sm" : "border-mahj-line"}`}
              >
                {paymentNumberValid ? (
                  <>
                    <div className="whatsapp-confirmation-header px-5 py-3 flex items-center gap-3">
                      <div className="whatsapp-confirmation-icon w-11 h-11 rounded-xl flex items-center justify-center shrink-0">
                        <IoLogoWhatsapp size={22} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-black text-sm">
                          {isAR
                            ? "تأكيد وتنسيق الموعد عبر الواتساب"
                            : "Confirm via WhatsApp"}
                        </h3>
                        <p className="text-[11px] font-medium leading-tight mt-0.5">
                          {isAR
                            ? "تواصلي معنا مباشرة لإرسال التفاصيل وتأكيد الحجز فوراً"
                            : "Message us directly to send details and confirm right away"}
                        </p>
                      </div>
                    </div>

                    <div className="whatsapp-confirmation-body p-4 space-y-3">
                      <div className="whatsapp-confirmation-note flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold leading-relaxed">
                        <CheckCircle2Compat />
                        <div className="flex-1">
                          {isAR
                            ? `يمكنكِ إرسال تفاصيل الموعد مباشرة للصالون عبر الواتساب بنقرة واحدة لتأكيد موعدكِ فوراً.`
                            : `You can send your booking details directly to the salon on WhatsApp with a single tap.`}
                        </div>
                      </div>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="whatsapp-confirmation-button w-full cursor-pointer group relative overflow-hidden flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl font-black text-base active:scale-[0.98] transition-all"
                      >
                        <div className="whatsapp-confirmation-button-icon w-8 h-8 rounded-lg flex items-center justify-center shrink-0">
                          <IoLogoWhatsapp size={20} />
                        </div>
                        <span className="tracking-wide">
                          {isAR
                            ? "مراسلة الصالون عبر الواتساب"
                            : "Message Salon on WhatsApp"}
                        </span>
                        <LuArrowRight
                          size={18}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </a>
                      <p className="text-center text-[10px] text-green-700/80 font-semibold mt-1">
                        {isAR
                          ? "يسعدنا دائماً الرد على جميع استفساراتكِ وخدمتكِ بأفضل شكل 🌸"
                          : "We are always delighted to answer any inquiries and serve you best 🌸"}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="p-4 bg-emerald-50/50">
                    <div className="flex items-start gap-3 bg-white border border-emerald-100 rounded-xl p-3.5 text-xs text-emerald-900 font-medium leading-relaxed">
                      <span className="text-xl shrink-0">💳</span>
                      <div>
                        <p className="font-bold text-sm mb-1 text-slate-800">
                          {isAR ? "طريقة الدفع والتأكيد" : "Payment & Confirmation"}
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {isAR
                            ? "موعدكِ مسجل في جدولنا. الدفع متاح بكل سهولة عند حضوركِ في الصالون (نقداً أو عبر بطاقة مدى/شبكة)."
                            : "Your appointment is confirmed. Payment can be made easily upon arrival at the salon (Cash or Card)."}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={() => window.location.reload()}
              className="booking-success-action w-full min-h-11 px-4 py-3 bg-mahj-ink text-white font-bold rounded-mahj-md hover:bg-mahj-ink-soft active:scale-[0.99] transition-all"
            >
              {isAR ? "العودة للصفحة الرئيسية" : "Return to Home"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir={i18n.language?.startsWith("ar") ? "rtl" : "ltr"}
      className="mahjz-booking min-h-screen w-full bg-mahj-paper flex flex-col font-sans relative"
    >
      <div className="flex-1 w-full relative z-10 flex flex-col">
        {/* Compact flow header */}
        <div className="flex h-16 items-center justify-between border-b border-mahj-line bg-white px-4 sm:px-6 md:px-8">
          {onBack && (
            <button
              onClick={onBack}
              className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-mahj-ink-soft transition-colors hover:text-mahj-violet"
            >
              <span
                className={i18n.language?.startsWith("ar") ? "rotate-180" : ""}
              >
                ←
              </span>
              {t("common.back", "Back")}
            </button>
          )}

          <button
            onClick={() => {
              const newLang = i18n.language?.startsWith("ar") ? "en" : "ar";
              i18n.changeLanguage(newLang);
            }}
            className="inline-flex min-h-10 items-center gap-3 border-s border-mahj-line ps-4 text-sm font-bold text-mahj-ink-soft transition-colors hover:text-mahj-violet"
          >
            <LuLanguages size={16} />
            {i18n.language?.startsWith("ar") ? "English" : "العربية"}
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden bg-white">
          <div
            className={`booking-body p-4 sm:p-6 md:p-8 ${
              (step === 1 || step === reviewStep) &&
              selectedServices.length > 0
                ? "pb-28 lg:pb-8"
                : ""
            }`}
          >
            {error && (
              <div className="error-alert p-4 bg-rose-50 text-rose-600 rounded-xl mb-6 border border-rose-100 flex items-center gap-3 animate-shake font-medium text-sm">
                <span className="text-xl">⚠️</span>
                {error}
              </div>
            )}

            {/* Validation Error Alert */}
            {validationError && (
              <div className="booking-inline-validation mb-5 flex items-center gap-3 rounded-mahj-md border border-mahj-line bg-mahj-violet-tint p-3" role="alert">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-mahj-violet-dark">
                    {t(
                      "workers.workerSelectionRequired",
                      "Staff Selection Required",
                    )}
                  </h3>
                  <p className="mt-1 text-sm font-medium leading-relaxed text-mahj-ink-soft">
                    {validationError}
                  </p>
                </div>
              </div>
            )}

            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section className="min-w-0">
            {/* Progress Steps */}
            <nav
              className="steps-indicator mb-8"
              aria-label={isArabic ? "خطوات الحجز" : "Booking steps"}
            >
              <ol className="flex items-center">
                {stepLabels.map((label, index) => {
                  const stepNumber = index + 1;
                  const isComplete = stepNumber < step;
                  const isCurrent = stepNumber === step;
                  return (
                    <li
                      key={label}
                      aria-current={isCurrent ? "step" : undefined}
                      className={`flex min-w-0 items-center ${
                        index < stepLabels.length - 1 ? "flex-1" : "shrink-0"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold transition-colors sm:h-9 sm:w-9 ${
                          isComplete
                            ? "border-mahj-ok bg-mahj-ok text-white"
                            : isCurrent
                              ? "border-mahj-violet bg-mahj-violet text-white shadow-sm"
                              : "border-mahj-line bg-white text-mahj-muted"
                        }`}
                      >
                        {isComplete ? <LuCheck size={15} /> : stepNumber}
                      </span>
                      <span
                        className={`ms-2 hidden truncate text-xs font-bold sm:block ${
                          isCurrent ? "text-mahj-ink" : "text-mahj-muted"
                        }`}
                      >
                        {label}
                      </span>
                      {index < stepLabels.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={`mx-2 h-px min-w-3 flex-1 sm:mx-4 ${
                            isComplete ? "bg-mahj-ok" : "bg-mahj-line"
                          }`}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* Step 1: Select Service */}
            {step === 1 && (
              <div className="step-content animate-fade-in">
                <h2 className="text-lg font-bold text-slate-800 mb-4">
                  {t("services.selectService", "Select a Service")}
                </h2>

                {services.length === 0 ? (
                  <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                    {t("services.noServices", "No active services available.")}
                  </div>
                ) : (
                  <div className="services-grid gap-6 flex flex-col pb-24 lg:pb-0">
                    <div className="flex flex-wrap gap-2">
                      {categoryOptions.map((category) => {
                        const effectiveSelectedCategory =
                          selectedCategory === "all" ||
                            groupedServices[selectedCategory]
                            ? selectedCategory
                            : "all";
                        const isActive =
                          effectiveSelectedCategory === category.key;
                        return (
                          <button
                            key={category.key}
                            type="button"
                            onClick={() => setSelectedCategory(category.key)}
                            className={`px-3 py-2 rounded-full border text-sm font-bold transition-all ${isActive ? "bg-slate-900 text-white border-slate-900 shadow-sm" : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-800"}`}
                          >
                            {category.label}
                          </button>
                        );
                      })}
                    </div>

                    {Object.entries(filteredGroupedServices).map(
                      ([category, categoryServices]) => (
                        <div
                          key={category}
                          className="category-group animate-fade-in"
                        >
                          <h3 className="text-sm font-bold text-slate-500 mb-3 capitalize flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                            {category}
                          </h3>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {categoryServices.map((srv) => {
                              const isSelected = selectedServices.some(
                                (s) => s.id === srv.id,
                              );
                              const selectedIndex = selectedServices.findIndex(
                                (s) => s.id === srv.id,
                              );
                              const selectedService =
                                selectedServices.find((s) => s.id === srv.id) ||
                                srv;
                              return (
                                <button
                                  type="button"
                                  aria-pressed={isSelected}
                                  key={srv.id}
                                  onClick={() => toggleService(srv)}
                                  className={`service-card w-full p-4 rounded-mahj-lg border text-start cursor-pointer transition-all flex justify-between items-center ${isSelected ? "border-mahj-violet bg-mahj-violet-tint shadow-sm" : "border-mahj-line-soft hover:border-mahj-violet/40"}`}
                                >
                                  <div className="flex items-center gap-3 flex-1 me-3">
                                    <div
                                      className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors font-bold text-[10px] select-none ${isSelected ? "bg-blue-600 border-blue-600 text-white" : "border-slate-200 bg-white"}`}
                                    >
                                      {isSelected &&
                                        (selectedServices.length > 1 ? (
                                          selectedIndex + 1
                                        ) : (
                                          <LuCheck size={14} />
                                        ))}
                                    </div>
                                    <div>
                                      <h3
                                        translate="no"
                                        className="notranslate font-semibold text-slate-800"
                                      >
                                        {getServiceDisplayLabel(
                                          selectedService,
                                          i18n.language?.startsWith("ar"),
                                        )}
                                      </h3>
                                      {isQuantityBasedService(
                                        selectedService,
                                      ) && (
                                          <p className="text-xs text-amber-600 font-bold mb-0.5">
                                            {getServiceQuantityText(
                                              selectedService,
                                              i18n.language?.startsWith("ar"),
                                            )}
                                          </p>
                                        )}
                                      <p className="text-sm text-slate-500 line-clamp-1">
                                        {i18n.language?.startsWith("ar") &&
                                          srv.description_ar
                                          ? srv.description_ar
                                          : srv.description}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5 font-bold text-mahj-violet-dark">
                                    <span className="text-xs rounded bg-mahj-violet-tint px-1.5 py-0.5">
                                      {getCurrencySymbol(
                                        providerInfo?.currency,
                                      )}
                                    </span>
                                    {formatPrice(selectedService.price)}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ),
                    )}

                    {Object.keys(filteredGroupedServices).length === 0 && (
                      <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                        {t(
                          "services.noServicesInCategory",
                          "No services available in this category.",
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Staff Selection */}
            {step === workerStep && (
              <div className="step-content animate-fade-in pb-20">
                <h2 className="text-lg font-bold text-slate-800 mb-1">
                  {isArabic ? "اختاري الأخصائية" : "Choose your specialist"}
                </h2>
                <p className="text-sm text-slate-400 mb-5">
                  {isArabic
                    ? "اختياري — يمكنك ترك الاختيار لأول أخصائية متاحة."
                    : "Optional — leave the choice to the first available specialist."}
                </p>

                {hasWorkers ? (
                  <div className="space-y-5 mb-6">
                    {selectedServices.map((srv) => {
                      const available = getWorkersForService(srv.id);
                      const selectedWorkerId = workerSelections[srv.id] || null;
                      return (
                        <div
                          key={srv.id}
                          className="rounded-mahj-lg border border-mahj-line bg-mahj-paper p-4"
                        >
                          <h3 className="text-sm font-extrabold text-mahj-ink mb-3">
                            {getServiceDisplayLabel(
                              srv,
                              i18n.language?.startsWith("ar"),
                            )}
                          </h3>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {!providerInfo?.useWorkerFilter && (
                              <button
                                type="button"
                                aria-pressed={!selectedWorkerId}
                                onClick={() =>
                                  handleWorkerSelection(srv.id, null)
                                }
                                className={`min-h-24 rounded-mahj-md border p-3 text-center text-sm font-bold transition-colors ${
                                  !selectedWorkerId
                                    ? "border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark"
                                    : "border-mahj-line bg-white text-mahj-ink-soft hover:border-mahj-violet/40"
                                }`}
                              >
                                {isArabic
                                  ? "أول أخصائية متاحة"
                                  : "First available"}
                              </button>
                            )}
                            {available.map((worker) => {
                              const isSelected = selectedWorkerId === worker.id;
                              const workerName = isArabic
                                ? worker.name
                                : worker.name_en || worker.name;
                              return (
                                <button
                                  key={worker.id}
                                  type="button"
                                  aria-pressed={isSelected}
                                  onClick={() =>
                                    handleWorkerSelection(srv.id, worker.id)
                                  }
                                  className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-mahj-md border p-3 text-center transition-colors ${
                                    isSelected
                                      ? "border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark"
                                      : "border-mahj-line bg-white text-mahj-ink-soft hover:border-mahj-violet/40"
                                  }`}
                                >
                                  {worker.photo ? (
                                    <img
                                      src={worker.photo}
                                      alt=""
                                      className="h-10 w-10 rounded-full object-cover"
                                    />
                                  ) : (
                                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mahj-fill font-extrabold">
                                      {workerName?.charAt(0)?.toUpperCase()}
                                    </span>
                                  )}
                                  <span className="text-xs font-extrabold">
                                    {workerName}
                                  </span>
                                </button>
                              );
                            })}
                            {available.length === 0 &&
                              providerInfo?.useWorkerFilter && (
                                <p className="col-span-full py-3 text-center text-sm text-mahj-muted">
                                  {isArabic
                                    ? "لا توجد أخصائية متاحة لهذه الخدمة حالياً."
                                    : "No specialist is available for this service right now."}
                                </p>
                              )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5 text-sm leading-6 text-mahj-ink-soft">
                    {isArabic
                      ? "سيتم إسناد الموعد تلقائياً حسب التوفر."
                      : "A specialist will be assigned automatically based on availability."}
                  </div>
                )}

              </div>
            )}

            {/* Step 3: Date & Time */}
            {step === dateStep && (
              <div className="step-content animate-fade-in pb-20">
                <h2 className="text-lg font-bold text-slate-800 mb-4">
                  {i18n.language?.startsWith("ar")
                    ? "اختاري اليوم والوقت"
                    : "Pick your day and time"}
                </h2>

                <p className="mb-4 flex items-center gap-2 text-sm text-mahj-muted">
                  <LuCalendar size={16} />
                  {isArabic
                    ? "الأوقات حسب جدول الصالون والخدمات المختارة."
                    : "Times follow the salon schedule and selected services."}
                </p>

                <div className="flex gap-2 overflow-x-auto pb-2" aria-label={isArabic ? "اختيار اليوم" : "Choose a day"}>
                  {dateOptions.map(({ date, isoDate, weekday, isClosed }) => {
                    const isSelected = selectedDate === isoDate;
                    return (
                      <button
                        key={isoDate}
                        type="button"
                        aria-pressed={isSelected}
                        aria-label={`${weekday} ${date.getDate()}${isClosed ? `, ${isArabic ? "مغلق" : "Closed"}` : ""}`}
                        disabled={isClosed}
                        onClick={() => {
                          setSelectedDate(isoDate);
                          setSelectedTime("");
                        }}
                        className={`flex w-16 shrink-0 flex-col items-center rounded-mahj-md border px-2 py-3 transition-colors ${
                          isClosed
                            ? "cursor-not-allowed border-mahj-line bg-mahj-fill text-mahj-muted opacity-60"
                            : isSelected
                            ? "border-mahj-clay bg-mahj-clay text-white"
                            : "border-mahj-line bg-white text-mahj-ink hover:border-mahj-clay/50"
                        }`}
                      >
                        <span
                          className={`text-[11px] font-semibold ${
                            isClosed
                              ? "line-through decoration-mahj-clay"
                              : isSelected
                                ? "text-white/85"
                                : "text-mahj-muted"
                          }`}
                        >
                          {weekday}
                        </span>
                        <span className={`mt-1 text-lg font-extrabold tabular-nums ${isClosed ? "line-through decoration-mahj-clay" : ""}`}>
                          {date.getDate()}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedDate && (
                  <div>
                    <label className="mt-5 mb-2 block text-sm font-semibold text-mahj-ink-soft">
                      {i18n.language?.startsWith("ar")
                        ? "الأوقات المتاحة"
                        : "Available times"}
                    </label>
                    {isLoadingAvailableSlots ? (
                      null
                    ) : availabilityError ? (
                      <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-center text-sm font-medium border border-rose-200">
                        {i18n.language?.startsWith("ar")
                          ? "تعذر تحميل الأوقات المتاحة. يرجى المحاولة مرة أخرى."
                          : "Could not load available times. Please try again."}
                        <button
                          type="button"
                          onClick={retryAvailableSlots}
                          className="block mx-auto mt-2 font-bold underline"
                        >
                          {i18n.language?.startsWith("ar") ? "إعادة المحاولة" : "Retry"}
                        </button>
                      </div>
                    ) : displayAvailableSlots.length === 0 ? (
                      <div className="p-4 bg-amber-50 text-amber-700 rounded-xl text-center text-sm font-medium border border-amber-200">
                        {i18n.language?.startsWith("ar")
                          ? availableSlots.length > 0
                            ? "الأخصائية المختارة غير متاحة في الأوقات المعروضة. اختاري أخصائية أخرى أو يوماً آخر."
                            : "لا توجد أوقات متاحة لهذا التاريخ."
                          : availableSlots.length > 0
                            ? "The selected specialist is unavailable at these times. Choose another specialist or day."
                            : "No slots available for the selected date."}
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 p-1 sm:grid-cols-4 lg:grid-cols-6">
                        {displayAvailableSlots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            aria-pressed={selectedTime === slot}
                            onClick={() => setSelectedTime(slot)}
                            className={`h-11 rounded-mahj-md border text-sm font-bold transition-colors tabular-nums ${
                              selectedTime === slot
                                ? "border-mahj-clay bg-mahj-clay text-white"
                                : "border-mahj-line bg-white text-mahj-ink hover:border-mahj-clay"
                            }`}
                          >
                            {formatTimeTo12Hour(slot, i18n.language)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}

            {/* Step 4: Client Information */}
            {step === detailsStep && (
              <div className="step-content animate-fade-in">
                {!isPhoneVerified ? (
                  <form onSubmit={handleVerifyPhone} className="space-y-5">
                    <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                          <LuPhone size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800">
                          {i18n.language?.startsWith("ar")
                            ? "التحقق من الهاتف"
                            : "Phone Verification"}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-400 mb-4">
                        {i18n.language?.startsWith("ar")
                          ? "يرجى إدخال رقم هاتفك للمتابعة."
                          : "Please enter your phone number to continue."}
                      </p>

                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 w-12 flex items-center justify-center pointer-events-none text-slate-400">
                          <LuPhone size={18} />
                        </div>
                        <input
                          type="tel"
                          value={clientPhone}
                          onChange={(e) => {
                            setClientPhone(e.target.value);
                            setIsPhoneVerified(false);
                            usePublicBookingStore.setState({
                              clientLoyaltyTier: null,
                              clientLoyaltyVisits: 0,
                              pricePreview: null,
                            });
                          }}
                          placeholder="0500000000"
                          dir="ltr"
                          className="w-full pl-12 pr-4 py-4 rounded-xl border border-slate-200 bg-slate-50 font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all text-left tracking-wider"
                        />
                      </div>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleContinueToReview} className="space-y-6">
                    {/* User Details Card */}
                    <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm space-y-4">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                          <LuUser size={16} />
                        </div>
                        <h3 className="font-bold text-slate-800">
                          {i18n.language?.startsWith("ar")
                            ? "معلومات التواصل"
                            : "Contact Info"}
                        </h3>
                      </div>

                      <div className="relative">
                        <div className="absolute inset-y-0 start-0 w-12 flex items-center justify-center pointer-events-none text-slate-400">
                          <LuUser size={18} />
                        </div>
                        <input
                          type="text"
                          required
                          value={clientName}
                          onChange={(e) => setClientName(e.target.value)}
                          placeholder={
                            i18n.language?.startsWith("ar")
                              ? "الاسم الكامل"
                              : "Full Name"
                          }
                          className="w-full ps-12 pe-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                        />
                      </div>

                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 w-12 flex items-center justify-center pointer-events-none text-emerald-500">
                          <LuPhone size={18} />
                        </div>
                        <input
                          type="tel"
                          disabled
                          value={clientPhone}
                          dir="ltr"
                          className="w-full pl-12 pr-12 py-3.5 rounded-xl border border-emerald-100 bg-emerald-50/50 font-bold text-emerald-800 opacity-90 text-left tracking-wider"
                        />
                        <div className="absolute inset-y-0 right-0 w-12 flex items-center justify-center pointer-events-none">
                          <LuCheck className="text-emerald-500" size={18} />
                        </div>
                      </div>

                      {!showNoteField ? (
                        <button
                          type="button"
                          onClick={() => setShowNoteField(true)}
                          className="w-full py-3.5 mt-2 border-2 border-dashed border-slate-200 rounded-xl text-sm font-bold text-slate-500 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 flex items-center justify-center gap-2 transition-all"
                        >
                          <LuPlus size={16} />{" "}
                          {i18n.language?.startsWith("ar")
                            ? "إضافة ملاحظة للصالون"
                            : "Add Note to Salon"}
                        </button>
                      ) : (
                        <div className="relative mt-2 animate-in fade-in duration-300">
                          <textarea
                            value={clientNote}
                            onChange={(e) => setClientNote(e.target.value)}
                            placeholder={
                              i18n.language?.startsWith("ar")
                                ? "اكتب ملاحظاتك هنا (اختياري)..."
                                : "Write your notes here (optional)..."
                            }
                            className="w-full p-4 rounded-xl border border-blue-200 bg-blue-50/30 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all h-24 resize-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Promo Code Input */}
                    {isPromoCodeEnabled && (
                      <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm space-y-4 overflow-hidden">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <LuBanknote size={16} />
                          </div>
                          <h3 className="font-bold text-slate-800">
                            {i18n.language?.startsWith("ar")
                              ? "كود الخصم"
                              : "Promo Code"}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={promoCodeInput}
                            onChange={(e) => setPromoCodeInput(e.target.value)}
                            placeholder={
                              i18n.language?.startsWith("ar")
                                ? "أدخل كود الخصم"
                                : "Enter promo code"
                            }
                            className="min-w-0 flex-1 px-3.5 sm:px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all uppercase"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setAppliedPromoCode(promoCodeInput.trim())
                            }
                            className="shrink-0 px-4 sm:px-6 py-3 bg-slate-900 text-white font-bold text-sm rounded-xl hover:bg-slate-800 active:scale-95 transition-all whitespace-nowrap"
                          >
                            {i18n.language?.startsWith("ar") ? "تطبيق" : "Apply"}
                          </button>
                        </div>
                        {appliedPromoCode && (
                          <p className="text-xs text-emerald-600 font-bold mt-2">
                            {i18n.language?.startsWith("ar")
                              ? `كود الخصم: ${appliedPromoCode}`
                              : `Promo Code: ${appliedPromoCode}`}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Receipt Card */}
                    <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden lg:hidden">
                      <div className="absolute -right-4 -top-4 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none"></div>
                      <div className="absolute -left-4 -bottom-4 w-32 h-32 bg-blue-500/20 rounded-full blur-2xl pointer-events-none"></div>

                      <div className="relative z-10 space-y-4">
                        <div className="flex justify-between items-center text-sm text-slate-300">
                          <span>
                            {i18n.language?.startsWith("ar")
                              ? "المجموع الفرعي"
                              : "Subtotal"}
                          </span>
                          <span className="font-semibold text-white">
                            {formatPrice(currentSubtotal)}
                          </span>
                        </div>
                        {currentDiscountAmount > 0 && (
                          <div className="flex justify-between items-center text-sm text-emerald-400">
                            <span>
                              {i18n.language?.startsWith("ar")
                                ? "الخصم المطبق"
                                : "Discount Applied"}
                            </span>
                            <span className="font-bold bg-emerald-500/10 px-2 py-0.5 rounded">
                              - {formatPrice(currentDiscountAmount)}
                            </span>
                          </div>
                        )}
                        <div className="pt-4 border-t border-white/10 flex justify-between items-end">
                          <div>
                            <p className="text-xs text-slate-400 mb-1">
                              {i18n.language?.startsWith("ar")
                                ? "المبلغ الإجمالي"
                                : "Total Amount"}
                            </p>
                            <p className="text-3xl font-black text-white">
                              {formatPrice(currentTotalPrice)}
                            </p>
                          </div>
                          <LuBanknote
                            size={28}
                            className="text-white/20 mb-1"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      <button
                        type="button"
                        onClick={handleBackStep}
                        className="px-6 py-3.5 bg-slate-100 text-slate-700 font-bold rounded-2xl hover:bg-slate-200 transition-all"
                      >
                        {i18n.language?.startsWith("ar") ? "رجوع" : "Back"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {step === reviewStep && (
              <div className="step-content animate-fade-in">
                <h2 className="text-xl font-extrabold text-mahj-ink">
                  {isArabic ? "راجعي تفاصيل موعدك" : "Review your appointment"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-mahj-muted">
                  {isArabic
                    ? "تأكدي من تفاصيل الحجز قبل الإرسال."
                    : "Check your booking details before confirming."}
                </p>

                <dl className="mt-5 divide-y divide-mahj-line-soft overflow-hidden rounded-mahj-lg border border-mahj-line">
                  <div className="flex gap-4 bg-white px-4 py-3.5">
                    <dt className="w-24 shrink-0 text-sm font-semibold text-mahj-muted">
                      {isArabic ? "الخدمات" : "Services"}
                    </dt>
                    <dd className="min-w-0 flex-1 text-sm font-bold text-mahj-ink">
                      {selectedServices
                        .map((service) =>
                          getServiceDisplayLabel(service, isArabic),
                        )
                        .join("، ")}
                    </dd>
                  </div>
                  <div className="flex gap-4 bg-white px-4 py-3.5">
                    <dt className="w-24 shrink-0 text-sm font-semibold text-mahj-muted">
                      {isArabic ? "الأخصائية" : "Specialist"}
                    </dt>
                    <dd className="min-w-0 flex-1 text-sm font-bold text-mahj-ink">
                      {selectedServices
                        .map((service) => {
                          const worker = workers.find(
                            (item) =>
                              item.id === workerSelections[service.id],
                          );
                          return worker
                            ? isArabic
                              ? worker.name
                              : worker.name_en || worker.name
                            : isArabic
                              ? "أول أخصائية متاحة"
                              : "First available";
                        })
                        .filter((name, index, names) => names.indexOf(name) === index)
                        .join("، ")}
                    </dd>
                  </div>
                  <div className="flex gap-4 bg-white px-4 py-3.5">
                    <dt className="w-24 shrink-0 text-sm font-semibold text-mahj-muted">
                      {isArabic ? "التاريخ" : "Date"}
                    </dt>
                    <dd className="min-w-0 flex-1 text-sm font-bold text-mahj-ink">
                      {selectedDate &&
                        new Intl.DateTimeFormat(
                          isArabic ? "ar-SA" : "en-US",
                          {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          },
                        ).format(new Date(`${selectedDate}T00:00:00`))}
                    </dd>
                  </div>
                  <div className="flex gap-4 bg-white px-4 py-3.5">
                    <dt className="w-24 shrink-0 text-sm font-semibold text-mahj-muted">
                      {isArabic ? "الوقت" : "Time"}
                    </dt>
                    <dd className="min-w-0 flex-1 text-sm font-bold text-mahj-ink">
                      {selectedTime &&
                        formatTimeTo12Hour(selectedTime, i18n.language)}
                      {` · ${calculateTotalDuration(selectedServices)} ${
                        isArabic ? "دقيقة" : "min"
                      }`}
                    </dd>
                  </div>
                  <div className="flex gap-4 bg-white px-4 py-3.5">
                    <dt className="w-24 shrink-0 text-sm font-semibold text-mahj-muted">
                      {isArabic ? "الاسم" : "Name"}
                    </dt>
                    <dd className="min-w-0 flex-1 text-sm font-bold text-mahj-ink">
                      {clientName}
                    </dd>
                  </div>
                  <div className="flex gap-4 bg-white px-4 py-3.5">
                    <dt className="w-24 shrink-0 text-sm font-semibold text-mahj-muted">
                      {isArabic ? "الجوال" : "Mobile"}
                    </dt>
                    <dd
                      dir="ltr"
                      className="min-w-0 flex-1 text-start text-sm font-bold text-mahj-ink"
                    >
                      {clientPhone}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 rounded-mahj-lg bg-mahj-ink p-5 text-white">
                  {currentDiscountAmount > 0 && (
                    <div className="mb-3 flex items-center justify-between text-sm text-white/70">
                      <span>{isArabic ? "المجموع الفرعي" : "Subtotal"}</span>
                      <span>{formatPrice(currentSubtotal)}</span>
                    </div>
                  )}
                  {currentDiscountAmount > 0 && (
                    <div className="mb-3 flex items-center justify-between text-sm text-emerald-300">
                      <span>{isArabic ? "الخصم" : "Discount"}</span>
                      <span>- {formatPrice(currentDiscountAmount)}</span>
                    </div>
                  )}
                  {pricePreview?.appliedTier?.name && (
                    <div className="mb-3 flex items-center justify-between text-sm text-white/75">
                      <span>{isArabic ? "مستوى الولاء" : "Loyalty tier"}</span>
                      <span className="font-extrabold text-white">
                        {pricePreview.appliedTier.name}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-white/15 pt-3">
                    <span className="text-sm font-bold text-white/75">
                      {isArabic ? "الإجمالي" : "Total"}
                    </span>
                    <span className="text-xl font-black">
                      {formatPrice(currentTotalPrice)}
                    </span>
                  </div>
                </div>

              </div>
            )}
              </section>

              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h2 className="text-sm font-extrabold text-mahj-muted">
                    {isArabic ? "ملخص حجزك" : "Your booking"}
                  </h2>
                  {selectedServices.length === 0 ? (
                    <p className="mt-3 text-sm text-mahj-muted">
                      {isArabic
                        ? "لم تختاري خدمة بعد."
                        : "No services selected yet."}
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {selectedServices.map((service) => (
                        <li
                          key={service.id}
                          className="flex items-start justify-between gap-3 border-b border-mahj-line pb-3 last:border-0"
                        >
                          <span className="text-sm font-semibold text-mahj-ink">
                            {getServiceDisplayLabel(service, isArabic)}
                          </span>
                          <span className="shrink-0 text-sm font-bold tabular-nums">
                            {formatPrice(getFinalPrice(service))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3 flex items-center justify-between border-t border-mahj-line pt-3">
                    <span className="text-sm font-bold text-mahj-muted">
                      {isArabic ? "الإجمالي" : "Total"}
                    </span>
                    <span className="text-xl font-extrabold tabular-nums text-mahj-ink">
                      {formatPrice(currentTotalPrice)}
                    </span>
                  </div>
                  {pricePreview?.appliedTier?.name && (
                    <p className="mt-2 text-xs font-bold text-mahj-violet-dark">
                      {isArabic ? "مستوى الولاء:" : "Loyalty tier:"}{" "}
                      {pricePreview.appliedTier.name}
                      {currentDiscountAmount > 0
                        ? ` · ${isArabic ? "خصم" : "Discount"} ${formatPrice(currentDiscountAmount)}`
                        : ""}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-mahj-muted">
                    {calculateTotalDuration(selectedServices)}{" "}
                    {isArabic ? "دقيقة تقريباً" : "minutes in total"}
                  </p>
                  {selectedDate && selectedTime && (
                    <p className="mt-3 border-t border-mahj-line pt-3 text-xs font-bold text-mahj-clay-dark">
                      {new Intl.DateTimeFormat(
                        isArabic ? "ar-SA" : "en-US",
                        { day: "numeric", month: "short" },
                      ).format(new Date(`${selectedDate}T00:00:00`))}
                      {" · "}
                      {formatTimeTo12Hour(selectedTime, i18n.language)}
                    </p>
                  )}
                  {step < 5 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (step === 4) {
                          if (!isPhoneVerified) {
                            handleVerifyPhone();
                          } else if (clientName.trim()) {
                            setStep(reviewStep);
                          }
                          return;
                        }
                        handleNextStep();
                      }}
                      disabled={
                        (step === 1 && selectedServices.length === 0) ||
                        (step === 2 && (!selectedDate || !selectedTime || isLoadingAvailableSlots)) ||
                        (step === 4 && (!isPhoneVerified ? !clientPhone : !clientName.trim()))
                      }
                      className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {step === 2 && isLoadingAvailableSlots
                        ? (isArabic ? "جاري تحميل الأوقات..." : "Loading times...")
                        : step === 4
                          ? (!isPhoneVerified
                              ? (isArabic ? "التحقق من الهاتف" : "Verify phone")
                              : (isArabic ? "متابعة" : "Continue"))
                          : (isArabic ? "متابعة" : "Continue")}
                    </button>
                  )}
                  {step === reviewStep && (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={isLoading}
                      className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                    >
                      {isLoading
                        ? (isArabic ? "تأكيد الحجز" : "Confirm booking")
                        : (isArabic ? "تأكيد الحجز" : "Confirm booking")}
                    </button>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>

      {/* Note Modal Overlay */}
      {showNoteOverlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl text-center">
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <LuFileText size={24} />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">
              {t("services.serviceNote", "Service Note")}
            </h3>
            <p className="text-slate-600 text-sm font-medium mb-6 leading-relaxed">
              {activeNote}
            </p>
            <button
              onClick={() => setShowNoteOverlay(false)}
              className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-all"
            >
              {t("common.close", "Close")}
            </button>
          </div>
        </div>
      )}

      {/* Quantity Modal */}
      {quantityModalService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-800 mb-4 text-center">
              {getServiceDisplayLabel(
                quantityModalService,
                i18n.language?.startsWith("ar"),
              )}
            </h3>

            <div className="flex items-center justify-center gap-4 mb-6">
              <button
                type="button"
                onClick={() =>
                  setQuantityValue((prev) =>
                    Math.max(
                      getServiceMinQuantity(quantityModalService),
                      prev - 1,
                    ),
                  )
                }
                className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-800 font-black text-xl hover:bg-slate-200 transition-all"
              >
                -
              </button>
              <span className="text-2xl font-black text-slate-900 min-w-[3rem] text-center">
                {quantityValue}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantityValue((prev) =>
                    Math.min(
                      getServiceMaxQuantity(quantityModalService),
                      prev + 1,
                    ),
                  )
                }
                className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-800 font-black text-xl hover:bg-slate-200 transition-all"
              >
                +
              </button>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleQuantityRemove}
                className="p-3 bg-rose-50 text-rose-600 font-bold rounded-xl hover:bg-rose-100 transition-all flex items-center justify-center"
              >
                <LuTrash2 size={20} />
              </button>
              <button
                type="button"
                onClick={handleQuantityConfirm}
                className="flex-1 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all"
              >
                {t("common.confirm", "Confirm")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile cart summary */}
      {selectedServices.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-[100] animate-in slide-in-from-bottom border-t border-mahj-line bg-white p-3 shadow-[0_-15px_30px_rgba(23,26,43,0.08)] duration-300 sm:p-4 lg:hidden">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
            <div className="flex-1">
              <div className="text-xs font-bold text-mahj-muted mb-1">
                {selectedServices.length}{" "}
                {i18n.language?.startsWith("ar")
                  ? "خدمات محددة"
                  : "Services Selected"}
              </div>
              <div className="flex items-center gap-3">
                <div className="text-xl font-black text-mahj-ink">
                  {formatPrice(currentTotalPrice)}
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                if (step === 4) {
                  if (!isPhoneVerified) {
                    handleVerifyPhone();
                  } else if (clientName.trim()) {
                    setStep(reviewStep);
                  }
                  return;
                }
                if (step === reviewStep) {
                  handleSubmit();
                  return;
                }
                handleNextStep();
              }}
              disabled={
                (step === 1 && selectedServices.length === 0) ||
                (step === 2 && (!selectedDate || !selectedTime || isLoadingAvailableSlots)) ||
                (step === 4 && (!isPhoneVerified ? !clientPhone : !clientName.trim())) ||
                (step === reviewStep && isLoading)
              }
              className="min-h-11 rounded-mahj-md bg-mahj-violet px-6 py-3 text-sm font-extrabold text-white shadow-md transition-all hover:bg-mahj-violet-dark active:scale-95 sm:px-8 sm:text-base"
            >
              <span>
                {step === reviewStep
                  ? isLoading
                    ? (isArabic ? "تأكيد الحجز" : "Confirm booking")
                    : (isArabic ? "تأكيد الحجز" : "Confirm booking")
                  : (step === 2 && isLoadingAvailableSlots
                      ? (isArabic ? "جاري التحميل..." : "Loading...")
                      : step === 4
                        ? (!isPhoneVerified
                            ? (isArabic ? "التحقق" : "Verify")
                            : (isArabic ? "متابعة" : "Continue"))
                        : (isArabic ? "متابعة" : "Continue"))}
              </span>
              <span
                className={i18n.language?.startsWith("ar") ? "rotate-180" : ""}
              >
                →
              </span>
            </button>
          </div>
        </div>
      )}

      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
    </div>
  );
};

export default BookingPage;
