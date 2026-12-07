import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useLoyaltyStore from "../../store/loyaltyStore";
import { appointmentsService } from "../../services/appointmentsService";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { calculateFinalPrice } from "../../services/offerService";
import { useTranslation } from "react-i18next";
import {
  calculateTotalDuration,
  getServiceTimeline,
  getAssignableWorkersForService,
  getWorkerBusyWindowsForAppointments,
  hasValidWorkerAssignment,
  padTime,
  formatTimeTo12Hour,
} from "../../services/timeUtils";
import useAvailableSlots from "../../hooks/useAvailableSlots";
import {
  FileText,
  Check,
  Plus,
  Trash2,
  User,
  ChevronRight,
  ChevronLeft,
  Calendar,
  Clock,
  Search,
  Gift,
  Star,
  Info,
  Phone,
} from "lucide-react";
import publicBookingApi from "../../api/publicBookingApi";
import loyaltyApi from "../../api/loyaltyApi";
import offersApi from "../../api/offersApi";
import useWorkersStore from "../../store/workersStore";
import { clientsService } from "../../services/clientsService";
import { getAppointmentServicesText } from "../../services/appointmentDisplayUtils";
import { FaWhatsapp } from "react-icons/fa";
import {
  applyQuantityToService,
  getServiceDisplayLabel,
  getServiceMaxQuantity,
  getServiceMinQuantity,
  getServiceQuantityText,
  getServiceSelectedQuantity,
  isQuantityBasedService,
} from "../../services/serviceQuantityUtils";

const Modul = () => {
  const { t, i18n } = useTranslation();
  const { showToast } = useUiStore();
  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const serviceListenerCount = useServiceStore(
    (state) => state.serviceListenerCount,
  );
  const serviceLoadError = useServiceStore((state) => state.serviceLoadError);
  const serviceFiltred = services.filter((sr) => sr.isActive === true);

  const user = useAuthStore((state) => state.user);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;

  const closeModal = useAppointmentsStore((state) => state.closeModal);
  const modalMode = useAppointmentsStore((state) => state.modalMode);
  const editingAppointment = useAppointmentsStore(
    (state) => state.editingAppointment,
  );
  const addAppointmentToStore = useAppointmentsStore(
    (state) => state.addAppointmentToStore,
  );
  const updateAppointmentInStore = useAppointmentsStore(
    (state) => state.updateAppointmentInStore,
  );
  const fetchSummaryReport = useAnalyticsStore(
    (state) => state.fetchSummaryReport,
  );

  const [step, setStep] = useState(1);
  const totalSteps = 4;

  const [value, setvalue] = useState({
    date: "",
    name: "",
    email: "",
    number: "",
    time: "",
    note: "",
    status: "pending",
  });
  const [selectedServices, setSelectedServices] = useState([]);
  const [workerSelections, setWorkerSelections] = useState({}); // { serviceId: workerId | null }
  const [bookedSlots, setBookedSlots] = useState([]);
  const [activeServiceNote, setActiveServiceNote] = useState(null);
  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [clientLoyaltyInfo, setClientLoyaltyInfo] = useState(null);
  const [hasCheckedLoyalty, setHasCheckedLoyalty] = useState(false);
  const [checkedClientId, setCheckedClientId] = useState(null);
  const [isKidsDiscountActive, setIsKidsDiscountActive] = useState(false);
  const [quantityModalService, setQuantityModalService] = useState(null);
  const [quantityValue, setQuantityValue] = useState(1);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState("");
  const [offers, setOffers] = useState([]);
  const isEditMode = modalMode === "edit" && !!editingAppointment;
  const {
    availableSlots,
    isLoadingAvailableSlots,
    availabilityError,
    retryAvailableSlots,
  } = useAvailableSlots(
    businessUid,
    value.date,
    selectedServices.map((service) => service.id),
    { excludeAppointmentId: isEditMode ? editingAppointment?.id : undefined },
  );

  const displayAvailableSlots = useMemo(() => {
    if (
      isEditMode &&
      editingAppointment?.time &&
      editingAppointment?.date === value.date
    ) {
      if (!availableSlots.includes(editingAppointment.time)) {
        return [...availableSlots, editingAppointment.time].sort();
      }
    }
    return availableSlots;
  }, [availableSlots, isEditMode, editingAppointment, value.date]);

  const showServiceNote = (service) => {
    if (service?.note && service.note.trim()) {
      setActiveServiceNote(service.note);
      setShowNoteOverlay(true);
    }
  };

  const resetSchedulingSelection = () => {
    setvalue((prev) => ({ ...prev, time: "" }));
    setWorkerSelections({});
  };

  const removeSelectedService = (serviceId) => {
    setSelectedServices((prev) =>
      prev.filter((service) => service.id !== serviceId),
    );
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

  const openQuantityModal = (service, existingService = null) => {
    const source = existingService || service;
    setQuantityModalService(source);
    setQuantityValue(getServiceSelectedQuantity(source));
  };

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const isPromoCodeEnabled = userData?.promoCodeEnabled !== false;
  const workers = useWorkersStore((state) => state.workers);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);
  const loyaltyConfigFromStore = useLoyaltyStore((state) => state.loyaltyConfig);
  const fetchLoyaltyConfig = useLoyaltyStore((state) => state.fetchLoyaltyConfig);
  const loyaltyConfig =
    loyaltyConfigFromStore?.enabled || loyaltyConfigFromStore?.kidsDiscount || loyaltyConfigFromStore?.tiers
      ? loyaltyConfigFromStore
      : userData?.loyaltyProgram || {
          enabled: false,
          tiers: [],
          kidsDiscount: { enabled: false, percentage: 0, label: "" },
          discountApplyMode: "all_after_threshold",
        };

  const serviceOptions = useMemo(() => {
    const map = new Map();
    [...serviceFiltred, ...selectedServices].forEach((service) => {
      if (service?.id) map.set(service.id, service);
    });
    return Array.from(map.values());
  }, [serviceFiltred, selectedServices]);

  const servicesMap = useMemo(
    () => Object.fromEntries(services.map((service) => [service.id, service])),
    [services],
  );

  const selectedDayName = useMemo(() => {
    if (!value.date) return null;
    const [year, month, day] = value.date.split("-");
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
      weekday: "long",
    });
  }, [value.date]);

  const currentSequenceTimeline = useMemo(() => {
    if (selectedServices.length === 0) return [];
    const sequenceStart = new Date(
      `1970-01-01T${padTime(value.time || "00:00")}:00`,
    );
    const shiftStart = userData?.workingHours?.[selectedDayName]?.start;
    if (shiftStart) {
      const shiftStartTime = new Date(`1970-01-01T${padTime(shiftStart)}:00`);
      if (sequenceStart < shiftStartTime)
        sequenceStart.setDate(sequenceStart.getDate() + 1);
    }
    return getServiceTimeline(sequenceStart, selectedServices);
  }, [selectedServices, value.time, userData, selectedDayName]);

  const availabilityBookedSlots = useMemo(() => {
    if (!isEditMode || !editingAppointment?.id) return bookedSlots;
    return bookedSlots.filter((slot) => slot.id !== editingAppointment.id);
  }, [bookedSlots, isEditMode, editingAppointment]);

  const currentWorkerBusyWindows = useMemo(() => {
    const shiftStart = userData?.workingHours?.[selectedDayName]?.start;
    return getWorkerBusyWindowsForAppointments(
      availabilityBookedSlots,
      servicesMap,
      shiftStart,
    );
  }, [availabilityBookedSlots, servicesMap, userData, selectedDayName]);

  const {
    currentSubtotal,
    currentFinalPrice,
    currentDiscountAmount,
    appliedDiscountsList,
    isKidsOverridden,
  } = useMemo(() => {
    const subtotal = selectedServices.reduce(
      (sum, s) => sum + (parseFloat(s.price) || 0),
      0,
    );
    const kidsDiscountConfig = loyaltyConfig?.kidsDiscount;
    const kidsDiscountPct =
      isKidsDiscountActive && kidsDiscountConfig?.enabled
        ? Number(kidsDiscountConfig.percentage || 0)
        : 0;

    let appliedLoyalty = false;
    let appliedKids = false;
    const appliedOffersMap = new Map();

    const isServiceEligibleForLoyalty = (srv) => {
      if (!clientLoyaltyInfo) return false;
      if (!clientLoyaltyInfo.includedServiceIds) return true;
      const includedIds = Array.isArray(clientLoyaltyInfo.includedServiceIds)
        ? clientLoyaltyInfo.includedServiceIds
        : [];
      if (includedIds.length === 0) return true;
      return includedIds.includes(srv.id);
    };

    let totalFinal = 0;

    selectedServices.forEach((s) => {
      const price = parseFloat(s.price) || 0;

      const loyaltyPct =
        clientLoyaltyInfo && isServiceEligibleForLoyalty(s)
          ? clientLoyaltyInfo.discount || 0
          : 0;

      // Choose higher discount between loyalty and kids discount
      const isKidsHigher = kidsDiscountPct > loyaltyPct;
      const effectiveDiscountPct = Math.max(loyaltyPct, kidsDiscountPct);

      // Create a simulated tier object for calculateFinalPrice if we have an effective discount
      const effectiveTier =
        effectiveDiscountPct > 0
          ? {
              name:
                isKidsHigher
                  ? kidsDiscountConfig?.label || t("loyalty.kidsDiscount", "خصم الأطفال")
                  : clientLoyaltyInfo?.tierName || t("loyalty.title", "خصم الولاء"),
              discountPercentage: effectiveDiscountPct,
              isKids: isKidsHigher,
            }
          : null;

      try {
        const pricing = calculateFinalPrice({
          offers: offers || [],
          selectedDate: value.date,
          serviceId: s.id,
          originalPrice: price,
          loyaltyTier: effectiveTier,
          enteredPromoCode: isPromoCodeEnabled ? appliedPromoCode : null,
        });

        totalFinal += pricing.finalPrice;

        // Check which discount actually won
        if (pricing.appliedOffer) {
          appliedOffersMap.set(
            pricing.appliedOffer.id || pricing.appliedOffer.name,
            pricing.appliedOffer,
          );
        } else if (pricing.appliedTier) {
          if (pricing.appliedTier.isKids) {
            appliedKids = true;
          } else {
            appliedLoyalty = true;
          }
        }
      } catch (e) {
        console.warn("Pricing calculation failed for service", s.id, e);
        if (!effectiveTier) {
          totalFinal += price;
        } else {
          totalFinal += price - price * (effectiveDiscountPct / 100);
          if (effectiveTier.isKids) appliedKids = true;
          else appliedLoyalty = true;
        }
      }
    });

    const finalPrice = Math.round(totalFinal * 100) / 100;
    const discountAmount = Math.max(
      0,
      Math.round((subtotal - finalPrice) * 100) / 100,
    );

    const discountsList = [];

    // Add applied offers with their actual names and details
    appliedOffersMap.forEach((off) => {
      discountsList.push({
        type: "offer",
        name: off.name || (i18n.language?.startsWith("ar") ? "عرض ترويجي" : "Offer"),
        pct: off.discountType === "percentage" ? Number(off.discountValue) : null,
        amount: off.discountType === "fixed" ? Number(off.discountValue) : null,
      });
    });

    // Add applied loyalty tier ONLY if it actually won
    if (appliedLoyalty) {
      discountsList.push({
        type: "loyalty",
        name: clientLoyaltyInfo?.tierName || (i18n.language?.startsWith("ar") ? "خصم الولاء" : "Loyalty Discount"),
        pct: clientLoyaltyInfo?.discount,
      });
    }

    // Add applied kids discount ONLY if it actually won
    if (appliedKids) {
      discountsList.push({
        type: "kids",
        name: kidsDiscountConfig?.label || (i18n.language?.startsWith("ar") ? "خصم الأطفال" : "Kids Discount"),
        pct: kidsDiscountPct,
      });
    }

    // Add promo code if applied and not redundant
    if (isPromoCodeEnabled && appliedPromoCode && discountsList.length === 0) {
      discountsList.push({
        type: "promo",
        name: `${i18n.language?.startsWith("ar") ? "كود" : "Promo"}: ${appliedPromoCode}`,
        code: appliedPromoCode,
      });
    }

    // Flag if kids discount was enabled by user but overridden by a better discount
    const isKidsOverridden = Boolean(
      isKidsDiscountActive && kidsDiscountPct > 0 && !appliedKids && discountAmount > 0,
    );

    return {
      currentSubtotal: subtotal,
      currentFinalPrice: finalPrice,
      currentDiscountAmount: discountAmount,
      appliedDiscountsList: discountsList,
      isKidsOverridden,
    };
  }, [
    selectedServices,
    clientLoyaltyInfo,
    offers,
    value.date,
    isKidsDiscountActive,
    loyaltyConfig,
    appliedPromoCode,
    isPromoCodeEnabled,
    t,
    i18n.language,
  ]);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  useEffect(() => {
    offersApi
      .getAll()
      .then((data) => setOffers(Array.isArray(data) ? data : data?.data || []))
      .catch((err) => console.error("Failed to load offers:", err));
  }, []);

  useEffect(() => {
    if (!businessUid) return;

    const unsubscribeUser = fetchTotalUser(businessUid);
    const unsubscribeLoyalty = fetchLoyaltyConfig(businessUid);
    fetchWorkers(businessUid);

    return () => {
      if (typeof unsubscribeUser === "function") unsubscribeUser();
      if (typeof unsubscribeLoyalty === "function") unsubscribeLoyalty();
    };
  }, [businessUid, fetchTotalUser, fetchWorkers, fetchLoyaltyConfig]);

  // Fetch booked slots
  useEffect(() => {
    if (!businessUid || !value.date) {
      setBookedSlots([]);
      return;
    }

    let active = true;
    setBookedSlots([]);
    publicBookingApi
      .getBookedSlots(businessUid, value.date)
      .then((slots) => {
        if (active) setBookedSlots(Array.isArray(slots) ? slots : []);
      })
      .catch((err) => {
        if (active) console.error("Failed to fetch booked slots:", err);
      });

    return () => {
      active = false;
    };
  }, [businessUid, value.date]);

  useEffect(() => {
    if (!isEditMode || !editingAppointment) return;

    const allServicesMap = Object.fromEntries(
      services.map((service) => [service.id, service]),
    );
    const existingServices = editingAppointment.services?.length
      ? editingAppointment.services.map((serviceEntry) => {
          const actualServiceId =
            serviceEntry.serviceId ||
            serviceEntry.service?.id ||
            serviceEntry.id;
          const catalogService =
            allServicesMap[actualServiceId] ||
            allServicesMap[serviceEntry.id] ||
            serviceEntry.service ||
            {};

          return {
            ...catalogService,
            ...serviceEntry,
            id: actualServiceId,
            serviceId: actualServiceId,
            appointmentServiceId: serviceEntry.id,
            name:
              catalogService.name ||
              serviceEntry.name ||
              serviceEntry.serviceName ||
              serviceEntry.service?.name ||
              "",
            name_ar:
              catalogService.name_ar ||
              catalogService.nameAr ||
              serviceEntry.name_ar ||
              serviceEntry.serviceName ||
              serviceEntry.service?.nameAr ||
              serviceEntry.service?.name ||
              catalogService.name ||
              "",
            price: Number(serviceEntry.price ?? catalogService.price ?? 0),
            duration: Number(
              serviceEntry.duration ?? catalogService.duration ?? 30,
            ),
            allowParallel:
              catalogService.allowParallel ??
              serviceEntry.allowParallel ??
              false,
            workerId: serviceEntry.workerId || null,
          };
        })
      : (() => {
          const actualServiceId = editingAppointment.serviceId;
          const fallbackService = allServicesMap[actualServiceId];
          if (!fallbackService && !actualServiceId) return [];
          return [
            {
              ...(fallbackService || {}),
              id: actualServiceId,
              serviceId: actualServiceId,
              name: editingAppointment.service || fallbackService?.name || "",
              name_ar:
                editingAppointment.service_ar ||
                fallbackService?.name_ar ||
                editingAppointment.service ||
                "",
              price: editingAppointment.price || fallbackService?.price || 0,
              duration:
                editingAppointment.duration || fallbackService?.duration || 30,
              allowParallel: !!fallbackService?.allowParallel,
              workerId: editingAppointment.workerId || null,
            },
          ];
        })();

    const nextWorkerSelections = {};
    existingServices.forEach((serviceEntry) => {
      if (serviceEntry?.workerId) {
        nextWorkerSelections[serviceEntry.id] = serviceEntry.workerId;
      }
    });

    const subtotal = Number(
      editingAppointment.subtotal || editingAppointment.price || 0,
    );
    const discountAmount = Number(editingAppointment.discount || 0);
    const discountPercentage =
      subtotal > 0 ? Math.round((discountAmount / subtotal) * 100) : 0;

    setSelectedServices(existingServices);
    setWorkerSelections(nextWorkerSelections);
    setBookedSlots([]);
    setStep(1);
    setIsSuccess(false);
    setEditSuccessData(null);
    setvalue({
      date: editingAppointment.date || "",
      name: editingAppointment.name || "",
      email: editingAppointment.email || "",
      number: editingAppointment.number || "",
      time: editingAppointment.time || "",
      note: editingAppointment.note || "",
      status: editingAppointment.status || "pending",
    });
    setCheckedClientId(editingAppointment.clientId || null);
    setHasCheckedLoyalty(true);
    setClientLoyaltyInfo(
      discountPercentage > 0 && !editingAppointment.kidsDiscount
        ? {
            tierName:
              editingAppointment.loyaltyTier ||
              t("modal.loyaltyPreserved", "خصم محفوظ"),
            discount: discountPercentage,
            discountPercentage: discountPercentage,
            count: 0,
          }
        : null,
    );
    setIsKidsDiscountActive(!!editingAppointment.kidsDiscount);
  }, [isEditMode, editingAppointment, services, t]);

  // Handle Note Overlay Scroll Lock
  useEffect(() => {
    const outerModal = document.querySelector(".modal-outer-container");
    if (showNoteOverlay) {
      document.body.style.overflow = "hidden";
      if (outerModal) outerModal.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
      if (outerModal) outerModal.style.overflow = "auto";
    }
    return () => {
      document.body.style.overflow = "unset";
      if (outerModal) outerModal.style.overflow = "auto";
    };
  }, [showNoteOverlay]);

  const toggleService = (srv) => {
    const existing = selectedServices.find((service) => service.id === srv.id);

    if (isQuantityBasedService(srv) || isQuantityBasedService(existing)) {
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

  const getWorkersForService = (serviceId) => {
    if (!workers || workers.length === 0) return [];
    let filtered = workers.filter(
      (w) => w.isActive && w.specializations?.includes(serviceId),
    );
    if (selectedDayName) {
      filtered = filtered.filter((w) => w.workingDays?.[selectedDayName]);
    }

    if (selectedDayName && value.time) {
      const otherLockedSelections = { ...workerSelections };
      delete otherLockedSelections[serviceId];

      return getAssignableWorkersForService({
        sequenceTimeline: currentSequenceTimeline,
        targetServiceId: serviceId,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: otherLockedSelections,
      });
    }

    return filtered;
  };

  const handleWorkerSelection = (serviceId, workerId) => {
    if (!workerId) {
      setWorkerSelections((prev) => ({ ...prev, [serviceId]: null }));
      return;
    }

    if (selectedDayName && value.time) {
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
        showToast(
          t(
            "workers.selectionConflict",
            "هذا الاختيار غير ممكن لهذا الوقت. اختاري عاملة أخرى أو غيّري الوقت.",
          ),
          "error",
        );
        return;
      }
    }

    setWorkerSelections((prev) => ({ ...prev, [serviceId]: workerId }));
  };

  const getWorkerDisplayName = (workerId) => {
    if (!workerId) return null;
    const worker = workers.find((item) => item.id === workerId);
    if (!worker) return null;
    return i18n.language?.startsWith("ar")
      ? worker.name
      : worker.name_en || worker.name;
  };

  const checkClientByPhone = async () => {
    if (!value.number || value.number.length < 8) return;
    try {
      setIsCheckingPhone(true);
      setClientLoyaltyInfo(null);
      setHasCheckedLoyalty(true);
      setCheckedClientId(null);

      const statusData = await loyaltyApi.getClientStatus({
        phone: value.number,
      });

      if (statusData?.clientId) {
        setCheckedClientId(statusData.clientId);
        setvalue((prev) => ({
          ...prev,
          name: statusData.clientName || prev.name,
        }));
        showToast(t("modal.clientVerified"), "success");
      } else {
        showToast(t("modal.newClient"), "info");
      }

      if (statusData?.loyaltyEnabled && statusData?.currentTier) {
        setClientLoyaltyInfo({
          tierName: statusData.currentTier.name,
          discount: statusData.currentTier.discountPercentage || 0,
          discountPercentage: statusData.currentTier.discountPercentage || 0,
          count: statusData.visits || 0,
          includedServiceIds: statusData.currentTier.includedServiceIds || [],
          debugMode: statusData.discountApplyMode,
          debugTarget: statusData.currentTier.requiredBookings,
        });
      }
    } catch (error) {
      console.error("Phone check error:", error);
    } finally {
      setIsCheckingPhone(false);
    }
  };

  const handleNextStep = () => {
    if (step < totalSteps) setStep(step + 1);
  };

  const handleBackStep = () => {
    if (step > 1) setStep(step - 1);
  };

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [editSuccessData, setEditSuccessData] = useState(null);

  const sendWhatsApp = () => {
    const data = isEditMode
      ? editSuccessData
      : {
          ...value,
          services: selectedServices,
          service:
            selectedServices.length > 1
              ? `${selectedServices[0].name} +${selectedServices.length - 1}`
              : selectedServices[0].name,
          service_ar:
            selectedServices.length > 1
              ? `${selectedServices[0].name_ar || selectedServices[0].name} +${selectedServices.length - 1}`
              : selectedServices[0].name_ar || selectedServices[0].name,
        };
    if (!data?.number) return;

    const phone = clientsService.formatWhatsAppWithDefaultPrefix(data.number);
    const messageType = isEditMode ? "updated" : "confirmed";

    const message = t(`notifications.whatsappMessages.${messageType}`, {
      name: data.name || "",
      service: getAppointmentServicesText(
        data,
        i18n.language?.startsWith("ar"),
      ),
      date: data.date || "",
      time: data.time || "",
    });
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, "_blank");
  };

  const submit = async () => {
    if (userData?.useWorkerFilter && workers.length > 0) {
      const missingWorker = selectedServices.some(
        (s) => !workerSelections[s.id],
      );
      if (missingWorker) {
        showToast(t("workers.mustSelectWorkerForEach"), "error");
        setStep(3);
        return;
      }
    }

    const hasAnyWorkerSelection = Object.values(workerSelections).some(Boolean);
    if (
      (userData?.useWorkerFilter || hasAnyWorkerSelection) &&
      selectedDayName &&
      value.time
    ) {
      const isValidSelection = hasValidWorkerAssignment({
        sequenceTimeline: currentSequenceTimeline,
        workers,
        dayName: selectedDayName,
        workerBusyWindows: currentWorkerBusyWindows,
        lockedSelections: workerSelections,
      });

      if (!isValidSelection) {
        showToast(
          t(
            "workers.selectionConflict",
            "هذا الاختيار غير ممكن لهذا الوقت. اختاري عاملة أخرى أو غيّري الوقت.",
          ),
          "error",
        );
        setStep(3);
        return;
      }
    }

    setIsLoading(true);
    try {
      const subtotal = currentSubtotal;
      const finalPrice = currentFinalPrice;
      const discountAmount = currentDiscountAmount;
      const totalDuration = calculateTotalDuration(selectedServices);

      const appointmentInfo = {
        ...value,
        uid: businessUid,
        clientId: checkedClientId,
        services: selectedServices.map((s) => ({
          id: s.id,
          name: s.name,
          name_ar: s.name_ar || s.name,
          price: s.price || 0,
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
          workerName: getWorkerDisplayName(workerSelections[s.id]) || null,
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
        workerIds: [
          ...new Set(Object.values(workerSelections).filter(Boolean)),
        ],
        price: finalPrice,
        subtotal: subtotal,
        discount: discountAmount,
        loyaltyTier: clientLoyaltyInfo?.tierName || null,
        kidsDiscount: isKidsDiscountActive,
        kidsDiscountPercentage:
          isKidsDiscountActive && loyaltyConfig?.kidsDiscount?.percentage
            ? Number(loyaltyConfig.kidsDiscount.percentage)
            : 0,
        appliedDiscounts: appliedDiscountsList,
        promoCode: isPromoCodeEnabled ? (appliedPromoCode || null) : null,
        duration: totalDuration,
        addedBy: userData?.displayName || t("sidebar.admin"),
        email: value.email || null,
      };

      const now = new Date().toISOString();
      if (isEditMode && editingAppointment?.id) {
        const result = await appointmentsService.updateAppointment(
          editingAppointment.id,
          appointmentInfo,
          user,
          now,
          {
            type: appointmentInfo.status || "pending",
            title: t("notifications.appointmentUpdated", "تم تحديث الموعد"),
            clientName: value.name,
            amount: finalPrice,
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            icon: "✏️",
            uid: businessUid,
          },
          services,
        );
        if (result?.data) {
          updateAppointmentInStore(editingAppointment.id, result.data);
          setEditSuccessData({ id: editingAppointment.id, ...result.data });
        }
      } else {
        const createdAppointment = await appointmentsService.addAppointment(
          appointmentInfo,
          user,
          now,
          {
            type: "pending",
            title: t("notifications.newAppointment"),
            clientName: value.name,
            amount: finalPrice,
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            icon: "👤",
            uid: businessUid,
          },
          services,
        );
        addAppointmentToStore(createdAppointment);
      }

      await fetchSummaryReport();

      setIsSuccess(true);
      showToast(
        isEditMode
          ? t("notifications.appointmentUpdated", "تم تحديث الموعد")
          : t("appointments.bookingSuccess"),
        "success",
      );
    } catch (error) {
      console.error("Booking error:", error);
      showToast(error?.message || t("reports.error"), "error");
    } finally {
      setIsLoading(false);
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

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat(
        i18n.language === "ar" ? "ar-SA" : "en-US",
        {
          calendar: "islamic-umalqura",
          day: "numeric",
          month: "long",
          year: "numeric",
        },
      ).format(date);
    } catch {
      return "";
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-[#0f172a]/40 backdrop-blur-xl z-[9999] overflow-y-auto py-4 sm:py-8 px-4 flex justify-center modal-outer-container">
        <div className="bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl flex flex-col border-2 border-slate-200/60 h-fit my-auto relative overflow-hidden">
          {/* Header */}
          <div className="bg-[#1a2235] p-6 sm:p-8 text-white relative shrink-0">
            <button
              onClick={closeModal}
              className="absolute left-4 sm:left-6 top-4 sm:top-6 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all active:scale-90"
            >
              <Plus size={24} className="rotate-45" />
            </button>

            <div className="flex items-center gap-4 mb-6 mt-4 sm:mt-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary flex items-center justify-center shadow-lg shadow-primary/20">
                <Calendar size={28} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                  {isEditMode
                    ? t("modal.editAppointment", "تعديل الموعد")
                    : t("modal.newAppointment")}
                  {isEditMode && editingAppointment?.isGiftCard && (
                    <span
                      className="inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-100 text-amber-600 text-sm"
                      title={
                        i18n.language?.startsWith("ar")
                          ? "بطاقة إهداء"
                          : "Gift Card"
                      }
                    >
                      🎁
                    </span>
                  )}
                </h2>
                <p className="text-slate-400 text-xs sm:text-sm font-medium">
                  {isEditMode
                    ? t(
                        "modal.editAppointmentDesc",
                        "عدلي تفاصيل الموعد وسيتم التحقق من كل الشروط قبل الحفظ",
                      )
                    : t("modal.newAppointmentDesc")}
                </p>
              </div>
            </div>

            {/* Stepper */}
            {!isSuccess && (
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <React.Fragment key={i}>
                    <div
                      className={`h-1.5 rounded-full transition-all duration-500 ${step >= i ? "bg-primary w-10 sm:w-12" : "bg-slate-700 w-3 sm:w-4"}`}
                    />
                    {i < 4 && (
                      <div className="w-1 h-1 rounded-full bg-slate-700" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 bg-slate-50/30">
            {isSuccess ? (
              <div className="p-12 text-center animate-in fade-in zoom-in duration-500">
                <div className="w-24 h-24 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                  <Check size={48} strokeWidth={3} />
                </div>
                <h3 className="text-3xl font-black text-slate-900 mb-2">
                  {isEditMode
                    ? t("modal.editSuccessTitle", "تم تحديث الموعد بنجاح")
                    : t("appointments.bookingSuccess")}
                </h3>
                <p className="text-slate-500 font-bold">
                  {isEditMode
                    ? t(
                        "modal.editSuccessDesc",
                        "تم حفظ التعديلات وتحديث بيانات الموعد والعميل بنجاح.",
                      )
                    : t("appointments.bookingSuccessDesc")}
                </p>
                {(editSuccessData?.number ||
                  (isSuccess && !isEditMode && value.number)) && (
                  <div className="mt-8 flex flex-col gap-3">
                    <button
                      onClick={sendWhatsApp}
                      className="w-full h-14 bg-green-600 text-white rounded-2xl font-black text-base shadow-lg shadow-green-100 hover:bg-green-700 transition-all flex items-center justify-center gap-3"
                    >
                      <FaWhatsapp size={20} />
                      {isEditMode
                        ? t(
                            "modal.sendUpdateReminder",
                            "إرسال تذكير واتساب بالتعديل",
                          )
                        : t(
                            "modal.sendBookingConfirmation",
                            "إرسال تأكيد واتساب",
                          )}
                    </button>
                    <button
                      onClick={closeModal}
                      className="w-full h-12 bg-slate-100 text-slate-700 rounded-2xl font-black text-sm hover:bg-slate-200 transition-all"
                    >
                      {t("common.close", "إغلاق")}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 sm:p-8">
                {/* Step 1: Services */}
                {step === 1 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black text-slate-800">
                        {t("services.selectService")}
                      </h3>
                      <span className="text-[10px] sm:text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full">
                        {t("services.selectedCount", {
                          count: selectedServices.length,
                        })}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      {serviceListenerCount > 0 && serviceOptions.length === 0 && (
                        <div className="flex justify-center p-6">
                          <div className="spinner-small border-primary" />
                        </div>
                      )}
                      {serviceLoadError && serviceOptions.length === 0 && (
                        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center">
                          <p className="text-sm font-bold text-rose-700 mb-3">
                            {i18n.language?.startsWith("ar")
                              ? "تعذر تحميل الخدمات. تحقق من الاتصال ثم أعد المحاولة."
                              : "Could not load services. Check your connection and try again."}
                          </p>
                          <button
                            type="button"
                            onClick={fetchService}
                            className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold"
                          >
                            {i18n.language?.startsWith("ar")
                              ? "إعادة المحاولة"
                              : "Retry"}
                          </button>
                        </div>
                      )}
                      {serviceOptions.map((srv) => {
                        const isSelected = selectedServices.some(
                          (s) => s.id === srv.id,
                        );
                        const selectedIndex = selectedServices.findIndex(
                          (s) => s.id === srv.id,
                        );
                        const selectedService =
                          selectedServices.find(
                            (service) => service.id === srv.id,
                          ) || srv;
                        return (
                          <button
                            key={srv.id}
                            onClick={() => toggleService(srv)}
                            className={`group relative flex items-center justify-between p-4 sm:p-5 rounded-3xl border-2 transition-all duration-300 ${isSelected ? "bg-primary border-primary text-white shadow-xl shadow-primary/30 -translate-y-1" : "bg-white border-slate-100 text-slate-600 hover:border-primary-light/40"}`}
                          >
                            <div className="flex items-center gap-3 sm:gap-4">
                              <div
                                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center transition-colors font-bold ${isSelected ? "bg-white/20" : "bg-slate-50 group-hover:bg-primary/10"}`}
                              >
                                {isSelected ? (
                                  selectedServices.length > 1 ? (
                                    selectedIndex + 1
                                  ) : (
                                    <Check size={20} />
                                  )
                                ) : (
                                  <Plus size={20} />
                                )}
                              </div>
                              <div className="text-right">
                                <p
                                  className={`font-black text-xs sm:text-sm ${isSelected ? "text-white" : "text-slate-900"}`}
                                >
                                  {getServiceDisplayLabel(
                                    selectedService,
                                    i18n.language?.startsWith("ar"),
                                  )}
                                </p>
                                {isQuantityBasedService(selectedService) && (
                                  <p
                                    className={`text-[10px] sm:text-[11px] font-bold ${isSelected ? "text-primary-light" : "text-amber-600"}`}
                                  >
                                    {getServiceQuantityText(
                                      selectedService,
                                      i18n.language?.startsWith("ar"),
                                    )}
                                  </p>
                                )}
                                <p
                                  className={`text-[10px] sm:text-[11px] font-bold ${isSelected ? "text-primary-light" : "text-slate-400"}`}
                                >
                                  {selectedService.duration}{" "}
                                  {t("common.minutes")}
                                </p>
                              </div>
                            </div>
                            <div
                              className={`text-xs sm:text-sm font-black ${isSelected ? "text-white" : "text-primary"}`}
                            >
                              {formatMoney(
                                selectedService.price,
                                userData?.currency,
                                i18n.language,
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Step 2: Date & Time */}
                {step === 2 && (
                  <div className="space-y-8 animate-in slide-in-from-right-8 duration-300">
                    <div className="space-y-4">
                      <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                        <Calendar className="text-primary" size={20} />
                        {t("modal.date")}
                      </h3>
                      <div className="relative group">
                        <input
                          type="date"
                          min={new Date().toISOString().split("T")[0]}
                          className="w-full h-14 sm:h-16 bg-white border-2 border-slate-100 rounded-2xl px-12 font-black text-slate-900 focus:border-primary outline-none transition-all appearance-none"
                          onChange={(e) =>
                            setvalue({ ...value, date: e.target.value })
                          }
                          value={value.date}
                        />
                        <Calendar
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors"
                          size={20}
                        />
                      </div>
                      {value.date && (
                        <div className="bg-primary/5 p-4 rounded-2xl border border-primary/15 flex items-center justify-between">
                          <span className="text-[10px] font-black text-primary uppercase tracking-widest">
                            {t("common.hijriDate")}
                          </span>
                          <span className="text-xs font-black text-slate-700">
                            {getHijriDate(value.date)}
                          </span>
                        </div>
                      )}
                    </div>

                    {value.date && (
                      <div className="space-y-4">
                        <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                          <Clock className="text-primary" size={20} />
                          {t("modal.time")}
                        </h3>
                        {isLoadingAvailableSlots ? (
                          <div className="flex flex-col items-center py-12 gap-3">
                            <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                            <p className="text-xs font-bold text-slate-400">
                              {t("common.loading")}
                            </p>
                          </div>
                        ) : availabilityError ? (
                          <div className="p-4 bg-rose-50 text-rose-700 rounded-3xl text-center text-sm font-medium border border-rose-200">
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
                          <div className="p-8 bg-slate-50 rounded-3xl text-center border-2 border-dashed border-slate-200">
                            <Clock
                              size={32}
                              className="text-slate-300 mx-auto mb-2"
                            />
                            <p className="text-sm font-bold text-slate-400">
                              {t("modal.noSlotsMsg")}
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {displayAvailableSlots.map((slot) => (
                              <button
                                key={slot}
                                onClick={() =>
                                  setvalue({ ...value, time: slot })
                                }
                                className={`h-10 sm:h-12 rounded-xl font-black text-xs transition-all ${value.time === slot ? "bg-primary text-white shadow-lg shadow-primary/30" : "bg-white border-2 border-slate-100 text-slate-600 hover:border-primary-light/40"}`}
                              >
                                {userData?.use12HourFormat
                                  ? formatTimeTo12Hour(slot, i18n.language)
                                  : slot}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Step 3: Workers */}
                {step === 3 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
                    <h3 className="text-lg font-black text-slate-800">
                      {t("workers.selectWorker")}
                    </h3>
                    {selectedServices.map((srv) => {
                      const available = getWorkersForService(srv.id);
                      const selectedId = workerSelections[srv.id] || null;
                      return (
                        <div
                          key={srv.id}
                          className="p-4 sm:p-6 bg-white rounded-3xl border-2 border-slate-100 space-y-4"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-1.5 h-6 bg-primary rounded-full" />
                            <p className="font-black text-sm sm:text-base text-slate-900">
                              {getServiceDisplayLabel(
                                srv,
                                i18n.language?.startsWith("ar"),
                              )}
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {!userData?.useWorkerFilter && (
                              <button
                                onClick={() =>
                                  handleWorkerSelection(srv.id, null)
                                }
                                className={`p-3 sm:p-4 rounded-3xl border-2 transition-all flex flex-col items-center gap-3 ${!selectedId ? "bg-primary/10 border-primary text-primary shadow-md" : "bg-slate-50 border-transparent text-slate-500 hover:bg-slate-100 hover:border-slate-200"}`}
                              >
                                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-200 flex items-center justify-center shadow-inner">
                                  <User
                                    size={32}
                                    className={
                                      !selectedId
                                        ? "text-primary"
                                        : "text-slate-400"
                                    }
                                  />
                                </div>
                                <span className="text-xs sm:text-sm font-black">
                                  {t("workers.anyAvailable")}
                                </span>
                              </button>
                            )}
                            {available.map((w) => (
                              <button
                                key={w.id}
                                onClick={() =>
                                  handleWorkerSelection(srv.id, w.id)
                                }
                                className={`p-3 sm:p-4 rounded-3xl border-2 transition-all flex flex-col items-center gap-3 ${selectedId === w.id ? "bg-primary/10 border-primary text-primary shadow-md" : "bg-slate-50 border-transparent text-slate-500 hover:bg-slate-100 hover:border-slate-200"}`}
                              >
                                {w.photo ? (
                                  <img
                                    src={w.photo}
                                    alt={w.name}
                                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover shadow-sm border-4 border-white"
                                  />
                                ) : (
                                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-slate-200 flex items-center justify-center shadow-inner border-4 border-transparent">
                                    <User
                                      size={32}
                                      className={
                                        selectedId === w.id
                                          ? "text-primary"
                                          : "text-slate-400"
                                      }
                                    />
                                  </div>
                                )}
                                <span className="text-xs sm:text-sm font-black text-center">
                                  {i18n.language?.startsWith("ar")
                                    ? w.name
                                    : w.name_en || w.name}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Step 4: Final Details & Confirm */}
                {step === 4 && (
                  <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
                    <div className="space-y-4">
                      <h3 className="text-lg font-black text-slate-800">
                        {t("modal.clientDetails")}
                      </h3>
                      <div className="grid grid-cols-1 gap-4">
                        <div className="relative group">
                          <input
                            type="tel"
                            placeholder={t("modal.phonePlaceholder")}
                            className={`w-full h-14 sm:h-16 border-2 rounded-2xl px-12 font-black text-slate-900 outline-none transition-all ${isEditMode ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed" : "bg-white border-slate-100 focus:border-primary"}`}
                            value={value.number}
                            disabled={isEditMode}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, "");
                              setvalue({ ...value, number: val });
                              setClientLoyaltyInfo(null);
                              setHasCheckedLoyalty(false);
                              setCheckedClientId(null);
                              setIsKidsDiscountActive(false);
                            }}
                          />
                          <Phone
                            className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${isEditMode ? "text-slate-300" : "text-slate-400 group-focus-within:text-primary"}`}
                            size={20}
                          />
                        </div>
                        <div className="relative group">
                          <input
                            type="text"
                            placeholder={t("modal.fullNamePlaceholder")}
                            className={`w-full h-14 sm:h-16 border-2 rounded-2xl px-12 font-black text-slate-900 outline-none transition-all ${isEditMode ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed" : "bg-white border-slate-100 focus:border-primary"}`}
                            value={value.name}
                            disabled={isEditMode}
                            onChange={(e) =>
                              setvalue({ ...value, name: e.target.value })
                            }
                          />
                          <User
                            className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${isEditMode ? "text-slate-300" : "text-slate-400 group-focus-within:text-primary"}`}
                            size={20}
                          />
                        </div>
                        <div className="relative group">
                          <input
                            type="email"
                            placeholder={t("modal.emailPlaceholder")}
                            className="w-full h-14 sm:h-16 bg-white border-2 border-slate-100 rounded-2xl px-12 font-black text-slate-900 focus:border-primary outline-none transition-all"
                            value={value.email}
                            onChange={(e) =>
                              setvalue({ ...value, email: e.target.value })
                            }
                          />
                          <Info
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary transition-colors"
                            size={20}
                          />
                        </div>

                        {/* Loyalty Display */}
                        {hasCheckedLoyalty &&
                          (clientLoyaltyInfo ? (
                            currentDiscountAmount > 0 ? (
                              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center gap-3 animate-in fade-in zoom-in duration-300">
                                <div className="w-10 h-10 rounded-xl bg-white text-emerald-600 flex items-center justify-center shadow-sm shrink-0">
                                  <Gift size={20} />
                                </div>
                                <div className="flex-1">
                                  <h4 className="font-black text-emerald-900 text-xs flex items-center gap-1">
                                    {clientLoyaltyInfo.tierName}
                                    <Star
                                      size={10}
                                      className="fill-emerald-600"
                                    />
                                  </h4>
                                  <p className="text-[10px] font-bold text-emerald-700/70">
                                    {t("modal.loyaltyApplied", {
                                      discount: clientLoyaltyInfo.discount,
                                      count: clientLoyaltyInfo.count,
                                    })}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3 animate-in fade-in zoom-in duration-300">
                                <div className="w-10 h-10 rounded-xl bg-white text-slate-500 flex items-center justify-center shadow-sm shrink-0">
                                  <Info size={20} />
                                </div>
                                <div className="flex-1">
                                  <h4 className="font-black text-slate-800 text-xs flex items-center gap-1">
                                    {clientLoyaltyInfo.tierName}
                                    <Star
                                      size={10}
                                      className="fill-slate-400"
                                    />
                                  </h4>
                                  <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                                    {i18n.language?.startsWith("ar")
                                      ? "الخدمات المختارة غير مشمولة في الخصم"
                                      : "Selected services are not eligible for the discount"}
                                  </p>
                                </div>
                              </div>
                            )
                          ) : (
                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3 animate-in fade-in zoom-in duration-300">
                              <div className="w-10 h-10 rounded-xl bg-white text-slate-400 flex items-center justify-center shadow-sm shrink-0">
                                <Info size={20} />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-black text-slate-900 text-xs">
                                  {t("modal.noDiscount")}
                                </h4>
                                <p className="text-[10px] font-bold text-slate-500">
                                  {t("modal.noDiscountDesc")}
                                </p>
                              </div>
                            </div>
                          ))}

                        {/* Kids Discount Toggle */}
                        {loyaltyConfig?.kidsDiscount?.enabled && (
                          <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 flex flex-col gap-2 animate-in fade-in zoom-in duration-300 mb-2 mt-2">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-white text-indigo-500 flex items-center justify-center shadow-sm shrink-0">
                                  ✨
                                </div>
                                <div>
                                  <h4 className="font-black text-indigo-900 text-xs flex items-center gap-1">
                                    {loyaltyConfig.kidsDiscount.label ||
                                      t("loyalty.kidsDiscount")}
                                  </h4>
                                  <p className="text-[10px] font-bold text-indigo-700/70">
                                    {t("loyalty.kidsDiscountPercentage")} (
                                    {loyaltyConfig.kidsDiscount.percentage}%)
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setIsKidsDiscountActive(
                                    !isKidsDiscountActive,
                                  );
                                }}
                                className={`w-12 h-6 rounded-full relative transition-colors shrink-0 ${isKidsDiscountActive ? "bg-indigo-500" : "bg-indigo-200"}`}
                              >
                                <div
                                  className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all shadow-sm ${isKidsDiscountActive ? "start-6" : "start-0.5"}`}
                                ></div>
                              </button>
                            </div>
                            {isKidsOverridden && (
                              <p className="text-[11px] font-bold text-amber-700 bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-1.5 animate-in fade-in">
                                {i18n.language?.startsWith("ar")
                                  ? "⚠️ تم تطبيق الخصم الأعلى تلقائياً (عرض / ولاء) بدلاً من خصم الأطفال."
                                  : "⚠️ A higher discount (offer / loyalty) was automatically applied instead of kids discount."}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Promo Code Toggle/Input */}
                        {isPromoCodeEnabled && (
                          <div className="p-4 bg-white rounded-2xl border border-slate-200 flex flex-col gap-3 animate-in fade-in zoom-in duration-300 mb-2 mt-2">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-slate-50 text-blue-500 flex items-center justify-center shadow-sm shrink-0">
                                🎫
                              </div>
                              <div className="flex-1">
                                <h4 className="font-black text-slate-800 text-xs">
                                  {i18n.language?.startsWith("ar")
                                    ? "كود الخصم"
                                    : "Promo Code"}
                                </h4>
                                <div className="flex items-center gap-2 mt-2">
                                  <input
                                    type="text"
                                    value={promoCodeInput}
                                    onChange={(e) =>
                                      setPromoCodeInput(e.target.value)
                                    }
                                    placeholder={
                                      i18n.language?.startsWith("ar")
                                        ? "أدخل الكود"
                                        : "Enter code"
                                    }
                                    className="min-w-0 flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold focus:outline-none focus:border-blue-500 uppercase"
                                  />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      setAppliedPromoCode(promoCodeInput.trim());
                                    }}
                                    className="shrink-0 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-all whitespace-nowrap"
                                  >
                                    {i18n.language?.startsWith("ar")
                                      ? "تطبيق"
                                      : "Apply"}
                                  </button>
                                </div>
                                {appliedPromoCode && (
                                  <p className="text-[10px] font-bold text-emerald-600 mt-2">
                                    {i18n.language?.startsWith("ar")
                                      ? `تم التطبيق: ${appliedPromoCode}`
                                      : `Applied: ${appliedPromoCode}`}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Summary */}
                        <div className="space-y-3 pt-2">
                          <div className="flex items-center gap-2 px-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-primary" />
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                              {t("services.servicesSelected")}
                            </h3>
                          </div>
                          <div className="space-y-2">
                            {selectedServices.map((srv) => (
                              <div
                                key={srv.id}
                                className="flex items-center justify-between p-3 bg-slate-50/50 rounded-xl border border-slate-100"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-2 h-2 rounded-full bg-primary-light" />
                                  <div className="flex flex-col">
                                    <span className="text-xs font-bold text-slate-700">
                                      {getServiceDisplayLabel(
                                        srv,
                                        i18n.language?.startsWith("ar"),
                                      )}
                                    </span>
                                    {isQuantityBasedService(srv) && (
                                      <span className="text-[10px] font-medium text-slate-400">
                                        {getServiceQuantityText(
                                          srv,
                                          i18n.language?.startsWith("ar"),
                                        )}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 font-black text-primary">
                                  <span className="text-[9px]">
                                    {getCurrencySymbol(userData?.currency)}
                                  </span>
                                  <span className="text-xs">{srv.price}</span>
                                </div>
                              </div>
                            ))}

                            <div className="mt-4 p-4 bg-[#1a2235] rounded-2xl text-white shadow-lg">
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                  {t("modal.subtotal")}
                                </span>
                                <span className="text-xs font-bold">
                                  {currentSubtotal}{" "}
                                  {getCurrencySymbol(userData?.currency)}
                                </span>
                              </div>
                              {currentDiscountAmount > 0 && (
                                <div className="space-y-1.5 my-2">
                                  {appliedDiscountsList?.length > 0 ? (
                                    appliedDiscountsList.map((disc, idx) => (
                                      <div
                                        key={idx}
                                        className={`flex justify-between items-center text-xs font-bold ${
                                          disc.type === "kids"
                                            ? "text-indigo-400"
                                            : disc.type === "offer"
                                              ? "text-amber-400"
                                              : "text-emerald-400"
                                        }`}
                                      >
                                        <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                                          <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0"></span>
                                          <span>{disc.name}</span>
                                          {disc.pct ? (
                                            <span className="opacity-90">({disc.pct}%)</span>
                                          ) : disc.amount ? (
                                            <span className="opacity-90">
                                              (-{disc.amount} {getCurrencySymbol(userData?.currency)})
                                            </span>
                                          ) : null}
                                        </span>
                                        {idx === 0 && (
                                          <span className="text-xs font-bold text-emerald-400">
                                            -{currentDiscountAmount}{" "}
                                            {getCurrencySymbol(userData?.currency)}
                                          </span>
                                        )}
                                      </div>
                                    ))
                                  ) : (
                                    <div className="flex justify-between items-center text-xs font-bold text-emerald-400">
                                      <span className="text-[10px] uppercase tracking-wider">
                                        {t("modal.discount", "الخصم المطبق")}
                                      </span>
                                      <span className="text-xs font-bold">
                                        -{currentDiscountAmount}{" "}
                                        {getCurrencySymbol(userData?.currency)}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              )}
                              <div className="h-px bg-white/10 my-2" />
                              <div className="flex justify-between items-center">
                                <span className="text-xs font-black uppercase tracking-wider">
                                  {t("modal.totalAmount")}
                                </span>
                                <span className="text-lg font-black text-primary-light">
                                  {currentFinalPrice}{" "}
                                  {getCurrencySymbol(userData?.currency)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          {!isSuccess && (
            <div className="p-6 sm:p-8 bg-white border-t border-slate-100 flex items-center justify-between gap-4 shrink-0">
              {step > 1 ? (
                <button
                  onClick={handleBackStep}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-all active:scale-90"
                >
                  <ChevronLeft size={28} strokeWidth={3} />
                </button>
              ) : (
                <div className="w-12 sm:w-14" />
              )}

              {step === 4 && !hasCheckedLoyalty ? (
                <button
                  onClick={checkClientByPhone}
                  disabled={
                    isCheckingPhone || !value.number || value.number.length < 8
                  }
                  className="flex-1 h-12 sm:h-14 bg-emerald-600 text-white rounded-2xl font-black text-sm sm:text-base shadow-lg shadow-emerald-100 hover:bg-emerald-700 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 disabled:translate-y-0 transition-all flex items-center justify-center gap-2"
                >
                  {isCheckingPhone ? (
                    <div className="w-5 h-5 sm:w-6 sm:h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      {t("modal.checkClientLoyalty")}
                      <Search size={18} strokeWidth={3} />
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={step === 4 ? submit : handleNextStep}
                  disabled={
                    isLoading ||
                    (step === 1 && selectedServices.length === 0) ||
                    (step === 2 && (!value.date || !value.time)) ||
                    (step === 4 && (!value.name || !value.number))
                  }
                  className="flex-1 h-12 sm:h-14 bg-primary text-white rounded-2xl font-black text-sm sm:text-base shadow-lg shadow-primary/20 hover:bg-primary-dark hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 disabled:translate-y-0 transition-all flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <div className="w-5 h-5 sm:w-6 sm:h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <>
                      {step === 4
                        ? isEditMode
                          ? t("modal.saveChanges", "حفظ التعديلات")
                          : t("modal.confirmBooking")
                        : t("common.next")}
                      {step === 4 ? (
                        <Check size={18} strokeWidth={3} />
                      ) : (
                        <ChevronRight size={18} strokeWidth={3} />
                      )}
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Note Overlay - Using Portal for true full screen and independent position */}
      {showNoteOverlay &&
        activeServiceNote &&
        createPortal(
          <div className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-xl z-[100001] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl animate-in zoom-in duration-300 border-2 border-white/20 overflow-hidden relative">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-amber-50 text-amber-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mb-6 sm:mb-8 mx-auto shadow-inner">
                <FileText size={32} />
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mb-4 text-center">
                {t("modal.noteTitle", "ملاحظة الخدمة")}
              </h3>
              <div className="max-h-[40vh] sm:max-h-[50vh] overflow-y-auto custom-scrollbar mb-8 sm:mb-10 text-center">
                <p className="text-slate-600 font-bold text-base sm:text-lg leading-relaxed px-2 sm:px-4">
                  {activeServiceNote}
                </p>
              </div>
              <button
                onClick={() => setShowNoteOverlay(false)}
                className="w-full h-14 sm:h-16 bg-primary text-white rounded-2xl sm:rounded-[1.5rem] font-black text-lg sm:text-xl hover:bg-primary-dark transition-all active:scale-[0.98] shadow-xl shadow-primary/20"
              >
                {t("modal.understood", "فهمت")}
              </button>
            </div>
          </div>,
          document.body,
        )}

      {quantityModalService &&
        createPortal(
          <div className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-xl z-[100001] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-md rounded-[2.5rem] p-6 sm:p-8 shadow-2xl border-2 border-white/20 animate-in zoom-in duration-300">
              <div className="mb-5 text-center">
                <h3 className="text-2xl font-black text-slate-900 mb-2">
                  {i18n.language?.startsWith("ar")
                    ? "اختيار العدد"
                    : "Choose Quantity"}
                </h3>
                <p className="text-sm font-bold text-slate-500">
                  {getServiceDisplayLabel(
                    quantityModalService,
                    i18n.language?.startsWith("ar"),
                  )}
                </p>
              </div>

              <div className="bg-amber-50/50 border border-amber-100 rounded-3xl p-4 sm:p-5 space-y-4 mb-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {i18n.language?.startsWith("ar") ? "العدد" : "Quantity"}
                  </span>
                  <span className="text-sm font-black text-amber-700">
                    {getServiceQuantityText(
                      {
                        ...quantityModalService,
                        selectedQuantity: quantityValue,
                      },
                      i18n.language?.startsWith("ar"),
                    )}
                  </span>
                </div>

                <input
                  type="range"
                  min={getServiceMinQuantity(quantityModalService)}
                  max={getServiceMaxQuantity(quantityModalService)}
                  step="1"
                  value={quantityValue}
                  onChange={(e) =>
                    setQuantityValue(
                      Number(e.target.value) ||
                        getServiceMinQuantity(quantityModalService),
                    )
                  }
                  className="w-full accent-amber-500"
                />

                <div className="flex items-center gap-3">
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
                    className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-slate-700 font-black hover:bg-slate-50 transition-colors"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={getServiceMinQuantity(quantityModalService)}
                    max={getServiceMaxQuantity(quantityModalService)}
                    value={quantityValue}
                    onChange={(e) => {
                      const min = getServiceMinQuantity(quantityModalService);
                      const max = getServiceMaxQuantity(quantityModalService);
                      const next = Number(e.target.value);
                      if (!Number.isFinite(next)) {
                        setQuantityValue(min);
                        return;
                      }
                      setQuantityValue(Math.min(max, Math.max(min, next)));
                    }}
                    className="flex-1 h-12 px-4 text-center bg-white border border-slate-200 rounded-2xl font-black text-slate-800 outline-none focus:border-amber-400"
                  />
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
                    className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-slate-700 font-black hover:bg-slate-50 transition-colors"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    {i18n.language?.startsWith("ar")
                      ? "المدة النهائية"
                      : "Final Duration"}
                  </div>
                  <div className="text-lg font-black text-slate-800">
                    {
                      applyQuantityToService(
                        quantityModalService,
                        quantityValue,
                      ).duration
                    }{" "}
                    {t("common.minutes")}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                    {i18n.language?.startsWith("ar")
                      ? "السعر النهائي"
                      : "Final Price"}
                  </div>
                  <div className="text-lg font-black text-primary">
                    {formatMoney(
                      applyQuantityToService(
                        quantityModalService,
                        quantityValue,
                      ).price,
                      userData?.currency,
                      i18n.language,
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => setQuantityModalService(null)}
                  className="w-full sm:flex-1 h-12 bg-slate-100 text-slate-700 rounded-2xl font-black hover:bg-slate-200 transition-all"
                >
                  {t("common.cancel")}
                </button>
                {selectedServices.some(
                  (service) => service.id === quantityModalService.id,
                ) && (
                  <button
                    type="button"
                    onClick={handleQuantityRemove}
                    className="w-full sm:flex-1 h-12 bg-rose-50 text-rose-700 rounded-2xl font-black hover:bg-rose-100 transition-all"
                  >
                    {i18n.language?.startsWith("ar")
                      ? "إزالة الخدمة"
                      : "Remove Service"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleQuantityConfirm}
                  className="w-full sm:flex-1 h-12 bg-amber-500 text-white rounded-2xl font-black hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/20"
                >
                  {selectedServices.some(
                    (service) => service.id === quantityModalService.id,
                  )
                    ? i18n.language?.startsWith("ar")
                      ? "تحديث العدد"
                      : "Update Quantity"
                    : i18n.language?.startsWith("ar")
                      ? "تأكيد العدد"
                      : "Confirm Quantity"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export default Modul;
