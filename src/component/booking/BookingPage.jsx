import React, { useEffect, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { calculateFinalPrice } from "../../services/offerService";
import { LuCheck, LuCalendar, LuUser, LuPhone, LuLanguages, LuBanknote, LuPlus, LuFileText, LuTrash2 } from "react-icons/lu";
import { IoLogoWhatsapp, IoLogoInstagram, IoLogoTiktok } from "react-icons/io5";
import "./booking.css";
import AdvertisementBanner from "./AdvertisementBanner";
import { advertisementService } from "../../services/advertisementService";
import {
  getAvailableSlotsForMultiService,
  calculateTotalDuration,
  getServiceTimeline,
  getAssignableWorkersForService,
  getWorkerBusyWindowsForAppointments,
  hasValidWorkerAssignment,
  padTime,
  formatTimeTo12Hour,
} from "../../services/timeUtils";
import {
  applyQuantityToService,
  getServiceDisplayLabel,
  getServiceMaxQuantity,
  getServiceMinQuantity,
  getServiceQuantityText,
  getServiceSelectedQuantity,
  isQuantityBasedService,
} from "../../services/serviceQuantityUtils";

const BookingPage = () => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const { providerInfo, services, workers, bookedSlots, isLoading, isLoadingSlots, error, isSuccess, clientLoyaltyTier, clientLoyaltyVisits, clientLoyaltyTotalConfirmed, isCheckingLoyalty, checkLoyaltyStatus, fetchProviderData, submitBooking, fetchBookedSlotsForDate } = usePublicBookingStore();

  // ✅ State variables
  const [step, setStep] = useState(1);
  const [isNavigating, setIsNavigating] = useState(false); // Prevents double-clicks
  const [selectedServices, setSelectedServices] = useState([]);
  const [workerSelections, setWorkerSelections] = useState({}); // { serviceId: workerId | null }
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [activeNote, setActiveNote] = useState(null);
  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [showNoteField, setShowNoteField] = useState(false);
  const [clientNote, setClientNote] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [validationError, setValidationError] = useState(null); // ✅ For professional alert
  const [ad, setAd] = useState(null);
  const [quantityModalService, setQuantityModalService] = useState(null);
  const [quantityValue, setQuantityValue] = useState(1);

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
      const existingIndex = prev.findIndex((item) => item.id === nextService.id);
      if (existingIndex === -1) return [...prev, nextService];
      return prev.map((item, index) => (index === existingIndex ? nextService : item));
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
      const cat = srv.category || (i18n.language?.startsWith('ar') ? 'أخرى' : 'Other');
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
        label: t('services.allServices', 'All Services'),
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
    }
  }, [uid, fetchProviderData]);

  useEffect(() => {
    if (!uid) return;
    let mounted = true;
    (async () => {
      try {
        const loaded = await advertisementService.getAdvertisement(uid);
        if (mounted) setAd(loaded ? { ...loaded, backgroundColor: '#111827', textColor: '#FFFFFF' } : loaded);
      } catch {
        // ignore
      }
    })();
    return () => { mounted = false; };
  }, [uid]);

  useEffect(() => {
    if (uid && selectedDate) {
      fetchBookedSlotsForDate(uid, selectedDate);
    }
  }, [uid, selectedDate, fetchBookedSlotsForDate]);

  const servicesMap = useMemo(
    () => Object.fromEntries(services.map((service) => [service.id, service])),
    [services]
  );

  const selectedDayName = useMemo(() => {
    if (!selectedDate) return null;
    const [year, month, day] = selectedDate.split('-');
    return new Date(year, month - 1, day).toLocaleDateString('en-US', {
      weekday: 'long',
    });
  }, [selectedDate]);

  const currentSequenceTimeline = useMemo(() => {
    if (selectedServices.length === 0) return [];
    const sequenceStart = new Date(`1970-01-01T${padTime(selectedTime || "00:00")}:00`);
    const shiftStart = providerInfo?.workingHours?.[selectedDayName]?.start;
    if (shiftStart) {
      const shiftStartTime = new Date(`1970-01-01T${padTime(shiftStart)}:00`);
      if (sequenceStart < shiftStartTime) sequenceStart.setDate(sequenceStart.getDate() + 1);
    }
    return getServiceTimeline(sequenceStart, selectedServices);
  }, [selectedServices, selectedTime, providerInfo, selectedDayName]);

  const currentWorkerBusyWindows = useMemo(
    () => {
      const shiftStart = providerInfo?.workingHours?.[selectedDayName]?.start;
      return getWorkerBusyWindowsForAppointments(bookedSlots, servicesMap, shiftStart);
    },
    [bookedSlots, servicesMap, providerInfo, selectedDayName]
  );

  const formatPrice = (price) => formatMoney(price, providerInfo?.currency, i18n.language);

  const isServiceEligibleForLoyalty = (srv) => {
    if (!clientLoyaltyTier) return false;
    const includedServiceIds = Array.isArray(clientLoyaltyTier.includedServiceIds)
      ? clientLoyaltyTier.includedServiceIds
      : [];

    // Match dashboard behavior: if no services are specified in the tier, apply discount to all services.
    if (includedServiceIds.length === 0) return true;
    return includedServiceIds.includes(srv.id);
  };

  const getFinalPrice = (srv) => {
    const price = parseFloat(srv.price) || 0;
    try {
      const loyaltyTier = clientLoyaltyTier && isServiceEligibleForLoyalty(srv) ? clientLoyaltyTier : null;
      const pricing = calculateFinalPrice({
        offers: providerInfo?.offers || [],
        selectedDate,
        serviceId: srv.id,
        originalPrice: price,
        loyaltyTier,
      });
      return pricing.finalPrice;
    } catch (e) {
      console.warn('Pricing calculation failed for service', srv.id, e);
      return price;
    }
  };

  const hasWorkers = workers && workers.length > 0;

  const handleNextStep = () => {
    if (isNavigating) return;
    if (step === 1 && selectedServices.length === 0) return;
    if (step === 2 && (!selectedDate || !selectedTime)) return;
    
    setIsNavigating(true);
    setTimeout(() => {
      setStep(step + 1);
      setIsNavigating(false);
    }, 100); // Small delay to prevent rapid clicking
  };

  const getWorkersForService = (serviceId) => {
    // ✅ CRITICAL: If useWorkerFilter is enabled and no workers exist, return empty list
    if (!workers || workers.length === 0) {
      if (providerInfo?.useWorkerFilter) return [];
      return [];
    }

    let filtered = workers.filter(w => w.isActive && w.specializations && w.specializations.includes(serviceId));

    // ✅ If useWorkerFilter is enabled and no specialists found for this service, return empty
    if (providerInfo?.useWorkerFilter && filtered.length === 0) {
      return [];
    }

    if (selectedDayName) {
      filtered = filtered.filter(w => w.workingDays?.[selectedDayName]);
    }

    // ✅ If useWorkerFilter is enabled and no workers working this day, return empty
    if (providerInfo?.useWorkerFilter && filtered.length === 0) {
      return [];
    }

    // Filter by busy slots if date and time are selected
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

  const getDayCapacities = () => {
    if (!selectedDate || selectedServices.length === 0) return {};
    const [year, month, day] = selectedDate.split('-');
    const localDate = new Date(year, month - 1, day);
    const dayName = localDate.toLocaleDateString('en-US', { weekday: 'long' });

    const capacities = {};
    selectedServices.forEach(srv => {
      // Use service settings capacity as requested
      if (srv.capacityByDay && srv.capacityByDay[dayName] !== undefined) {
        capacities[srv.id] = srv.capacityByDay[dayName];
      } else {
        capacities[srv.id] = srv.capacity ?? 1;
      }
    });
    return capacities;
  };

  const getSafeLocalDate = (dateStr) => {
    if (!dateStr) {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const availableSlots =
    selectedDate && providerInfo?.workingHours && selectedServices.length > 0
      ? getAvailableSlotsForMultiService(
          getSafeLocalDate(selectedDate),
          providerInfo.workingHours,
          providerInfo.holidays || [],
          bookedSlots,
          selectedServices,
          getDayCapacities(),
          providerInfo.slotInterval || 30,
          providerInfo.useFixedInterval ?? true,
          providerInfo.capacity ?? 1,
          workers,
          servicesMap,
          providerInfo.useWorkerFilter ?? false,
          workerSelections
        )
      : [];

  if (isLoading && step === 1 && !providerInfo) {
    return (
      <div className="booking-page loading-state">
        <div className="spinner"></div>
        <p>{t('common.loading') || "Loading..."}</p>
      </div>
    );
  }

  if (error || !providerInfo) {
    return (
      <div className="booking-page error-state flex flex-col items-center justify-center min-h-[400px] p-6 text-center">
        <div className="bg-rose-50 border border-rose-100 p-8 rounded-3xl shadow-sm max-w-md w-full">
          <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <LuPhone size={32} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 mb-2">{t('reports.error') || "Error"}</h2>
          <p className="text-slate-600 font-medium mb-6">{error || "Provider not found"}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 transition-all"
          >
            {t('common.retry', 'Retry')}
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
            'workers.selectionConflict',
            'This worker assignment is not possible at this time. Choose different staff members or change the time.'
          )
        );
        return;
      }
    }

    setValidationError(null);
    setWorkerSelections((prev) => ({ ...prev, [serviceId]: workerId }));
  };

  const dateStep = 2;
  const detailsStep = hasWorkers ? 4 : 3;
  const totalSteps = hasWorkers ? 4 : 3;
  const hasAvailableWorkersForAllServices = true; // Always allow proceeding to Step 4 if Step 3 is reached

  const handleBackStep = () => {
    if (isNavigating) return;
    setIsNavigating(true);
    setTimeout(() => {
      setStep(step - 1);
      setIsNavigating(false);
    }, 100);
  };

  const handleVerifyPhone = async (e) => {
    e.preventDefault();
    if (!clientPhone || clientPhone.replace(/\D/g, '').length < 8) return;
    await checkLoyaltyStatus(uid, clientPhone);
    setIsPhoneVerified(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientName || !clientPhone || !selectedDate || !selectedTime || selectedServices.length === 0 || !isPhoneVerified) return;

    // ✅ CRITICAL: If useWorkerFilter is enabled, validate that all services have workers selected
    if (providerInfo?.useWorkerFilter && hasWorkers) {
      const servicesWithoutWorkers = selectedServices.filter(srv => !workerSelections[srv.id]);
      if (servicesWithoutWorkers.length > 0) {
        setValidationError(t('workers.mustSelectWorkerForEach', 'You must select a staff member for each service or change the time'));
        return;
      }
    }

    const subtotal = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
    const totalPrice = selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0);
    const discountAmount = Math.max(0, subtotal - totalPrice);
    
    console.log("💰 PUBLIC BOOKING - PRICE CALCULATION:");
    console.log("  Subtotal (before discount):", subtotal);
    console.log("  Total Price (after discount):", totalPrice);
    console.log("  Discount Amount:", discountAmount);
    console.log("  Loyalty Tier:", clientLoyaltyTier?.name || "None");
    
    const totalDuration = calculateTotalDuration(selectedServices);

    // Build worker info for each service
    const getWorkerName = (workerId) => {
      if (!workerId) return null;
      const w = workers.find(wr => wr.id === workerId);
      return w ? (i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)) : null;
    };

    const appointmentData = {
      name: clientName,
      number: clientPhone,
      date: selectedDate,
      time: selectedTime,
      services: selectedServices.map(s => ({
        id: s.id || "",
        name: s.name || "",
        name_ar: s.name_ar || s.name || "",
        price: getFinalPrice(s),
        originalPrice: parseFloat(s.price) || 0,
        duration: s.duration || 30,
        selectedQuantity: getServiceSelectedQuantity(s),
        unitPrice: Number(s.unitPrice ?? s.basePrice ?? s.price) || 0,
        unitDuration: Number(s.unitDuration ?? s.baseDuration ?? s.duration) || 0,
        useQuantitySelector: !!s.useQuantitySelector,
        quantityLabel: s.quantityLabel || "",
        quantityLabel_ar: s.quantityLabel_ar || "",
        restDuration: Number(s.restDuration || 0),
        hasRest: !!s.hasRest,
        allowParallel: !!s.allowParallel,
        workerId: workerSelections[s.id] || null,
        workerName: getWorkerName(workerSelections[s.id]) || null
      })),
      serviceId: selectedServices[0].id,
      service: selectedServices.length > 1 ? `${selectedServices[0].name} +${selectedServices.length - 1}` : selectedServices[0].name,
      service_ar: selectedServices.length > 1 ? `${selectedServices[0].name_ar || selectedServices[0].name} +${selectedServices.length - 1}` : (selectedServices[0].name_ar || selectedServices[0].name),
      workerIds: [...new Set(Object.values(workerSelections).filter(Boolean))],
      price: totalPrice,
      subtotal,
      discount: discountAmount,
      loyaltyTier: clientLoyaltyTier?.name || null,
      duration: totalDuration,
      status: "pending",
      notes: t('appointments.publicBookingNote', 'Booked via Public Link'),
      customerNote: clientNote || null
    };

    const success = await submitBooking(appointmentData, uid, providerInfo, selectedServices, services);
    if (!success) {
      setStep(dateStep);
      setSelectedTime("");
      fetchBookedSlotsForDate(uid, selectedDate);
    }
  };

  const currentSubtotal = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
  const currentTotalPrice = selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0);
  const currentDiscountAmount = Math.max(0, currentSubtotal - currentTotalPrice);

  const handleQuantityConfirm = () => {
    if (!quantityModalService) return;
    const resolved = applyQuantityToService(quantityModalService, quantityValue);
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
    return (
      <div className="booking-page success-state">
        <div className="success-card shadow-xl">
          <div className="success-icon">
            <LuCheck size={40} />
          </div>
          <h2>{t('appointments.bookingSuccess', 'Booking Successful!')}</h2>
          <p>{t('appointments.bookingSuccessDesc', 'Your appointment has been sent to the provider and is pending confirmation.')}</p>
          <div className="success-details">
            <div className="mb-2">
              <strong className="block text-slate-400 text-xs uppercase mb-1">{t('services.serviceName', 'Services')}:</strong>
              <div className="flex flex-wrap gap-2">
                {selectedServices.map((s, idx) => (
                  <span key={idx} className="bg-slate-100 px-3 py-1 rounded-lg text-sm font-bold text-slate-700 border border-slate-200">
                    {getServiceDisplayLabel(s, i18n.language?.startsWith('ar'))}
                  </span>
                ))}
              </div>
            </div>
            <p><strong>{t('appointments.date', 'Date')}:</strong> {new Date(selectedDate + 'T00:00:00').toLocaleDateString(i18n.language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} - {selectedTime}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page" style={{ paddingTop: ad && ad.isEnabled ? '72px' : undefined }}>
      {ad && ad.isEnabled && (
        <AdvertisementBanner
          text={ad.text}
          backgroundColor={ad.backgroundColor}
          textColor={ad.textColor}
          speed={ad.speed}
          fontSize={ad.fontSize}
          fixed={true}
        />
      )}
      <div className="booking-container shadow-2xl rounded-2xl">
        {/* Header */}
        <div className="booking-header bg-slate-900 text-white rounded-t-2xl p-6 text-center relative">
          {/* Language Switcher */}
          <div className="absolute top-4 end-4">
            <button
              onClick={() => {
                const newLang = i18n.language?.startsWith('ar') ? 'en' : 'ar';
                console.info("Changing language to:", newLang);
                i18n.changeLanguage(newLang);
              }}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border border-white/10"
            >
              <LuLanguages size={14} />
              {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
            </button>
          </div>

          {providerInfo.photoURL ? (
            <div className="provider-logo overflow-hidden w-20 h-20 rounded-full mx-auto mb-3 shadow-lg ring-4 ring-white/20">
              <img src={providerInfo.photoURL} alt={providerInfo.displayName} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="provider-logo bg-blue-600 text-white w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-3 text-3xl font-bold shadow-lg ring-4 ring-white/20">
              {providerInfo.displayName?.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="text-2xl font-bold">{providerInfo.displayName}</h1>
          <p className="text-slate-300 text-sm mt-1">{i18n.language?.startsWith('ar') ? 'احجز موعدك الآن' : 'Book an Appointment'}</p>
        </div>

        <div className="booking-body p-6 md:p-8">
          {error && (
            <div className="error-alert p-4 bg-rose-50 text-rose-600 rounded-xl mb-6 border border-rose-100 flex items-center gap-3 animate-shake font-medium text-sm">
              <span className="text-xl">⚠️</span>
              {error}
            </div>
          )}
          
          {/* ✅ Validation Error Alert */}
          {validationError && (
            <div className="fixed inset-0 z-10000 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
              <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl border border-slate-100 text-center animate-in zoom-in-95 duration-300">
                <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <span className="text-3xl">⚠️</span>
                </div>
                <h3 className="text-xl font-black text-slate-800 mb-4">
                  {t('workers.workerSelectionRequired', 'Staff Selection Required')}
                </h3>
                <p className="text-slate-600 font-medium mb-8 leading-relaxed">
                  {validationError}
                </p>
                <button
                  onClick={() => setValidationError(null)}
                  className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold text-lg hover:bg-blue-700 active:scale-95 transition-all shadow-xl shadow-blue-500/20"
                >
                  {t('common.understood', 'Understood')}
                </button>
              </div>
            </div>
          )}
          
          {/* Progress Steps */}
          <div className="steps-indicator flex justify-center mb-8 gap-2">
            {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
              <div key={s} className={`step-dot w-3 h-3 rounded-full transition-colors ${step >= s ? 'bg-blue-600' : 'bg-slate-200'}`}></div>
            ))}
          </div>

          {/* Step 1: Select Service */}
          {step === 1 && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('services.selectService', 'Select a Service')}</h2>

              {services.length === 0 ? (
                <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                  {t('services.noServices', 'No active services available.')}
                </div>
              ) : (
                <div className="services-grid gap-6 flex flex-col pb-24">
                  <div className="flex flex-wrap gap-2">
                    {categoryOptions.map((category) => {
                      const effectiveSelectedCategory =
                        selectedCategory === "all" || groupedServices[selectedCategory]
                          ? selectedCategory
                          : "all";
                      const isActive = effectiveSelectedCategory === category.key;
                      return (
                        <button
                          key={category.key}
                          type="button"
                          onClick={() => setSelectedCategory(category.key)}
                          className={`px-3 py-2 rounded-full border text-sm font-bold transition-all ${isActive ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-800'}`}
                        >
                          {category.label}
                        </button>
                      );
                    })}
                  </div>

                  {Object.entries(filteredGroupedServices).map(([category, categoryServices]) => (
                    <div key={category} className="category-group animate-fade-in">
                      <h3 className="text-sm font-bold text-slate-500 mb-3 capitalize flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        {category}
                      </h3>
                      <div className="gap-3 flex flex-col">
                        {categoryServices.map((srv) => {
                          const isSelected = selectedServices.some(s => s.id === srv.id);
                          const selectedIndex = selectedServices.findIndex(s => s.id === srv.id);
                          const selectedService = selectedServices.find((s) => s.id === srv.id) || srv;
                          return (
                            <div
                              key={srv.id}
                              onClick={() => toggleService(srv)}
                              className={`service-card p-4 rounded-xl border-2 cursor-pointer transition-all flex justify-between items-center ${isSelected ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-slate-100 hover:border-slate-300'}`}
                            >
                              <div className="flex items-center gap-3 flex-1 me-3">
                                <div className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors font-bold text-[10px] select-none ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 bg-white'}`}>
                                  {isSelected && (
                                    selectedServices.length > 1 ? (selectedIndex + 1) : <LuCheck size={14} />
                                  )}
                                </div>
                                <div>
                                  <h3 className="font-semibold text-slate-800">{getServiceDisplayLabel(selectedService, i18n.language?.startsWith('ar'))}</h3>
                                  {isQuantityBasedService(selectedService) && (
                                    <p className="text-xs text-amber-600 font-bold mb-0.5">
                                      {getServiceQuantityText(selectedService, i18n.language?.startsWith('ar'))}
                                    </p>
                                  )}
                                  <p className="text-sm text-slate-500 line-clamp-1">{i18n.language?.startsWith('ar') && srv.description_ar ? srv.description_ar : srv.description}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 font-bold text-blue-600 shrink-0">
                                <span className="text-xs px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100">{providerInfo?.currency?.toUpperCase() || getCurrencySymbol(providerInfo?.currency)}</span>
                                {formatPrice(selectedService.price)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {Object.keys(filteredGroupedServices).length === 0 && (
                    <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                      {t('services.noServicesInCategory', 'No services available in this category.')}
                    </div>
                  )}
                </div>
              )}

              {/* Cart Summary Sticky Footer */}
              {selectedServices.length > 0 && (
                <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-100 shadow-[0_-10px_20px_rgba(0,0,0,0.05)] z-50 animate-in slide-in-from-bottom duration-300">
                  <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="text-xs text-slate-400 font-bold uppercase mb-1">
                        {selectedServices.length} {t('services.servicesSelected', 'Services Selected')}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-xl font-black text-slate-900">
                          {formatPrice(selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0))}
                        </div>
                        <div className="text-xs text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100 font-medium">
                          {calculateTotalDuration(selectedServices)} {t('common.minutes', 'min')}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={handleNextStep}
                      className="px-8 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 active:scale-95 transition-all shadow-lg shadow-blue-100"
                    >
                      {t('common.continue', 'Continue')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step: Select Workers (only if workers exist) */}
          {step === 3 && hasWorkers && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-1">{t('workers.selectWorker')}</h2>
              <p className="text-sm text-slate-400 mb-5">{t('workers.specializationsHint')}</p>

              {/* Alert if useWorkerFilter is enabled */}
              {providerInfo?.useWorkerFilter && (
                <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-500">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 font-bold text-lg">
                    ⚠️
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-900 text-sm mb-1">{t('workers.workerSelectionRequired', 'Staff Selection Required')}</h4>
                    <p className="text-xs text-amber-800/80 leading-relaxed font-medium">
                      {t('workers.workerSelectionRequiredDesc', 'You must select a staff member for each service in order to complete your booking.')}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-5 mb-6">
                {selectedServices.map((srv) => {
                  const available = getWorkersForService(srv.id);
                  const selectedWorkerId = workerSelections[srv.id] || null;
                  return (
                    <div key={srv.id} className="bg-slate-50 rounded-xl border border-slate-200 p-4">
                      <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-violet-500"></span>
                        {getServiceDisplayLabel(srv, i18n.language?.startsWith('ar'))}
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {/* Any Available Option - Hidden if useWorkerFilter is enabled */}
                        {!providerInfo?.useWorkerFilter && (
                          <button
                            type="button"
                            onClick={() => handleWorkerSelection(srv.id, null)}
                            className={`p-3 rounded-xl border-2 text-start transition-all ${!selectedWorkerId ? 'border-violet-600 bg-violet-50 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${!selectedWorkerId ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-400'}`}>✦</div>
                              <span className={`text-sm font-bold ${!selectedWorkerId ? 'text-violet-700' : 'text-slate-600'}`}>
                                {t('workers.anyAvailable')}
                              </span>
                            </div>
                          </button>
                        )}

                        {available.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => handleWorkerSelection(srv.id, w.id)}
                            className={`p-3 rounded-xl border-2 text-start transition-all ${selectedWorkerId === w.id ? 'border-violet-600 bg-violet-50 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'}`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${selectedWorkerId === w.id ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                {(i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name))?.charAt(0)?.toUpperCase()}
                              </div>
                              <span className={`text-sm font-bold truncate ${selectedWorkerId === w.id ? 'text-violet-700' : 'text-slate-600'}`}>
                                {i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)}
                              </span>
                            </div>
                          </button>
                        ))}

                        {available.length === 0 && (
                          <div className="col-span-2 text-xs text-slate-400 italic text-center py-2">
                            {t('workers.noAvailableWorkersToday')}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-3">
                <button onClick={handleBackStep} className="w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                  {t('common.back')}
                </button>
                <button
                  onClick={handleNextStep}
                  disabled={!hasAvailableWorkersForAllServices}
                  className="w-2/3 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t('common.continue')}
                </button>
              </div>

            </div>
          )}

          {/* Step: Select Date */}
          {step === 2 && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.selectDate', 'Select Date & Time')}</h2>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 mb-6 relative flex items-center">
                <LuCalendar className="text-slate-400 ms-2 shrink-0" size={20} />
                <input
                  type="date"
                  className="w-full bg-transparent border-none outline-none ps-3 text-slate-700 font-medium cursor-pointer"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSelectedTime("");
                    setWorkerSelections({});
                    setValidationError(null);
                  }}
                  min={(() => {
                    const now = new Date();
                    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                  })()}
                />
              </div>

              {selectedDate && (
                <div className="mb-6 animate-fade-in">
                  <h3 className="text-md font-bold text-slate-700 mb-3">{t('modal.availableSlots', 'Available Slots')}</h3>
                  {isLoadingSlots ? (
                    <div className="flex justify-center p-4"><div className="spinner-small border-blue-600"></div></div>
                  ) : availableSlots.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {availableSlots.map(slot => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedTime(slot)}
                          className={`py-2 rounded-lg text-sm font-semibold transition-all border outline-none ${selectedTime === slot
                            ? "border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-200"
                            : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600"
                            }`}
                        >
                          {providerInfo?.use12HourFormat ? formatTimeTo12Hour(slot, i18n.language) : slot}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 bg-rose-50 text-rose-600 rounded-lg text-center text-sm font-medium border border-rose-100">
                      {providerInfo.holidays?.includes(selectedDate)
                        ? t('modal.holidayMsg', 'Closed on this holiday')
                        : t('modal.noSlotsMsg', 'No available slots for this date')}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={handleBackStep}
                  className="w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                >
                  {t('common.back', 'Back')}
                </button>
                <button
                  onClick={handleNextStep}
                  disabled={!selectedDate}
                  className="w-2/3 py-3 bg-blue-600 text-white rounded-xl font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
                >
                  {t('common.continue', 'Continue')}
                </button>
              </div>
            </div>
          )}

          {/* Step: Client Details */}
          {step === detailsStep && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.yourDetails', 'Your Details')}</h2>

              {/* Professional Phone Tip */}
              <div className="mb-6 p-4 bg-blue-50/50 border border-blue-100 rounded-2xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-500">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                  <LuPhone size={20} />
                </div>
                <div>
                  <h4 className="font-bold text-blue-900 text-sm mb-1">{t('settings.phoneTipTitle')}</h4>
                  <p className="text-xs text-blue-700/80 leading-relaxed font-medium">
                    {t('settings.phoneTipDesc')}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('clients.infoName', 'Full Name')}</label>
                  <div className="relative">
                    <LuUser className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
                    <input
                      type="text"
                      required
                      className="w-full p-3 ps-10 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      placeholder={t('clients.infoName', 'Full Name')}
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                    />
                  </div>

                  {/* Customer Note Toggle */}
                  <div className="pt-2">
                    {!showNoteField ? (
                      <button 
                        type="button"
                        onClick={() => setShowNoteField(true)}
                        className="flex items-center gap-2 text-blue-600 font-bold text-xs hover:text-blue-700 transition-colors px-1 mt-1"
                      >
                        <LuPlus size={14} />
                        {t('settings.addNote', 'Add Note')}
                      </button>
                    ) : (
                      <div className="space-y-2 mt-2 animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="flex items-center justify-between px-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                            <LuFileText size={12} />
                            {t('settings.customerNote', 'Your Note')}
                          </label>
                          <button 
                            type="button"
                            onClick={() => {
                              setShowNoteField(false);
                              setClientNote("");
                            }}
                            className="text-slate-400 hover:text-rose-500 transition-colors"
                          >
                            <LuTrash2 size={14} />
                          </button>
                        </div>
                        <textarea 
                          placeholder={t('settings.customerNotePlaceholder', 'Any special requests?')}
                          className="w-full min-h-[80px] bg-slate-50 border border-slate-200 rounded-xl p-3 font-medium text-slate-600 focus:bg-white focus:border-blue-500 outline-none transition-all text-sm"
                          value={clientNote}
                          onChange={(e) => setClientNote(e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mb-6">
                  <label className="block text-sm font-medium text-slate-700 mb-1">{t('modal.phone')}</label>
                  <div className="relative">
                    <LuPhone className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      className="w-full p-3 ps-10 border border-slate-200 rounded-xl focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all"
                      placeholder={t('modal.phonePlaceholder', '966xxxxxxxxx')}
                      value={clientPhone}
                      onChange={(e) => {
                        setClientPhone(e.target.value);
                        if (isPhoneVerified) {
                          setIsPhoneVerified(false);
                          usePublicBookingStore.setState({ clientLoyaltyTier: null, clientLoyaltyDates: null });
                        }
                      }}
                    />
                  </div>
                  
                  {isPhoneVerified && clientLoyaltyTier && currentDiscountAmount > 0 && (
                    <div className="mt-4 p-4 bg-amber-50 rounded-xl border border-amber-200 flex items-start gap-3 animate-fade-in shadow-sm">
                      <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                        <LuCheck size={18} />
                      </div>
                      <div>
                        <h4 className="font-bold text-amber-800 text-sm">{clientLoyaltyTier.name}</h4>
                        <p className="text-xs text-amber-700/80 font-medium">
                          {t('loyalty.discountApplied', { discount: clientLoyaltyTier.discountPercentage, tier: clientLoyaltyTier.name }).replace('{{discount}}', clientLoyaltyTier.discountPercentage).replace('{{tier}}', clientLoyaltyTier.name)}
                        </p>
                      </div>
                    </div>
                  )}

                  {isPhoneVerified && clientLoyaltyTier && currentDiscountAmount === 0 && selectedServices.length > 0 && (
                    <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-start gap-3 animate-fade-in shadow-sm">
                      <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center shrink-0">
                        <span className="font-black text-xs">i</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-700 text-sm">{clientLoyaltyTier.name}</h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {i18n.language?.startsWith('ar') ? 'الخدمات المختارة غير مشمولة في الخصم' : 'Selected services are not eligible for the discount'}
                        </p>
                      </div>
                    </div>
                  )}

                  {isPhoneVerified && !clientLoyaltyTier && providerInfo?.loyaltyProgram?.enabled && providerInfo?.loyaltyProgram?.tiers?.length > 0 && (
                    <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-100 flex items-start gap-3 animate-fade-in shadow-sm">
                      <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center shrink-0">
                        <span className="font-black text-xs">{clientLoyaltyVisits || 0}</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-700 text-sm">
                          {i18n.language?.startsWith('ar') ? 'لا توجد خصومات حالياً' : 'No discounts yet'}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {(() => {
                            const discountApplyMode = providerInfo.loyaltyProgram.discountApplyMode || 'all_after_threshold';
                            const lowestTier = providerInfo.loyaltyProgram.tiers.reduce((min, t) => t.requiredBookings < min.requiredBookings ? t : min, providerInfo.loyaltyProgram.tiers[0]);
                            const reqBookings = Number(lowestTier.requiredBookings || 0);
                            
                            if (discountApplyMode === 'only_at_threshold') {
                              const currentCount = clientLoyaltyVisits || 0;
                              const cycleLength = reqBookings + 1;
                              const positionInCycle = currentCount % cycleLength;
                              const remaining = cycleLength - positionInCycle - 1;
                              if (i18n.language?.startsWith('ar')) {
                                return `تحتاج إلى ${remaining} حجز إضافي للحصول على خصم ${lowestTier.name}.`;
                              }
                              return `You need ${remaining} more bookings to get the ${lowestTier.name} discount.`;
                            } else {
                              const remaining = Math.max(0, reqBookings - (clientLoyaltyVisits || 0));
                              if (i18n.language?.startsWith('ar')) {
                                return `تحتاج إلى ${remaining} حجز إضافي للوصول إلى مستوى ${lowestTier.name} والاستفادة من الخصومات.`;
                              }
                              return `You need ${remaining} more bookings to reach the ${lowestTier.name} tier and get discounts.`;
                            }
                          })()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="summary-card bg-slate-50 p-4 rounded-xl border border-slate-100 mb-6">
                  <div className="mb-3">
                    <span className="text-xs text-slate-400 font-bold uppercase mb-2 block">{t('services.serviceName', 'Services')}:</span>
                    <div className="flex flex-col gap-2">
                      {selectedServices.map((s, idx) => {
                        const originalPrice = parseFloat(s.price) || 0;
                        const finalPrice = getFinalPrice(s);
                        const hasDiscount = finalPrice < originalPrice;
                        
                        return (
                          <div key={idx} className="bg-white px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center">
                            <div className="min-w-0">
                              <span className="min-w-0 break-words block">{getServiceDisplayLabel(s, i18n.language?.startsWith('ar'))}</span>
                              {isQuantityBasedService(s) && (
                                <span className="text-[11px] font-medium text-slate-400">
                                  {getServiceQuantityText(s, i18n.language?.startsWith('ar'))}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                              {hasDiscount && (
                                <span className="text-xs text-slate-400 line-through">
                                  {formatPrice(originalPrice)}
                                </span>
                              )}
                              <span className={hasDiscount ? "text-amber-600" : ""}>
                                {formatPrice(finalPrice)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                    <span className="font-bold text-sm text-slate-500">{t('loyalty.finalPrice', 'Final Price')}:</span>
                    <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
                      <span className="font-black text-lg sm:text-xl text-blue-600 leading-none">
                        {Number(selectedServices.reduce((sum, s) => sum + getFinalPrice(s), 0) || 0).toLocaleString('en-US')}
                      </span>
                      <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-100 px-2 py-1 text-[11px] font-bold text-blue-700 leading-none">
                        {providerInfo?.currency?.toUpperCase() || getCurrencySymbol(providerInfo?.currency)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleBackStep}
                    disabled={isLoading}
                    className="w-full sm:w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors disabled:opacity-50"
                  >
                    {t('common.back', 'Back')}
                  </button>
                  
                  {!isPhoneVerified ? (
                    <button
                      type="button"
                      onClick={handleVerifyPhone}
                      disabled={isCheckingLoyalty || !clientPhone || clientPhone.replace(/\D/g, '').length < 8}
                      className="w-full sm:w-2/3 min-h-12 px-4 py-3 bg-amber-500 text-white rounded-xl font-black text-sm sm:text-[15px] text-center leading-tight hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/20 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {isCheckingLoyalty ? (
                        <div className="spinner-small border-white"></div>
                      ) : (
                        <>
                          <LuCheck size={20} />
                          {t('loyalty.verifyPhone', 'Verify Phone')}
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={isLoading || !clientName || !clientPhone}
                      className="w-full sm:w-2/3 min-h-12 px-4 py-3 bg-blue-600 text-white rounded-xl font-bold text-sm sm:text-base text-center leading-tight flex justify-center items-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-200"
                    >
                      {isLoading ? <div className="spinner-small"></div> : t('common.submit', 'Confirm Booking')}
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

        </div>
      </div>


      {quantityModalService && (
        <div className="fixed inset-0 z-10000 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-300">
            <div className="mb-5">
              <h3 className="text-xl font-black text-slate-800 mb-1">
                {i18n.language?.startsWith('ar') ? 'اختيار العدد' : 'Choose Quantity'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {getServiceDisplayLabel(quantityModalService, i18n.language?.startsWith('ar'))}
              </p>
            </div>

            <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-4 mb-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {i18n.language?.startsWith('ar') ? 'العدد' : 'Quantity'}
                </span>
                <span className="text-sm font-black text-amber-700">
                  {getServiceQuantityText({ ...quantityModalService, selectedQuantity: quantityValue }, i18n.language?.startsWith('ar'))}
                </span>
              </div>

              <input
                type="range"
                min={getServiceMinQuantity(quantityModalService)}
                max={getServiceMaxQuantity(quantityModalService)}
                step="1"
                value={quantityValue}
                onChange={(e) => setQuantityValue(Number(e.target.value) || getServiceMinQuantity(quantityModalService))}
                className="w-full accent-amber-500"
              />

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantityValue((prev) => Math.max(getServiceMinQuantity(quantityModalService), prev - 1))}
                  className="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-slate-700 font-black hover:bg-slate-50 transition-colors"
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
                  className="flex-1 h-11 px-4 text-center bg-white border border-slate-200 rounded-2xl font-black text-slate-800 outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setQuantityValue((prev) => Math.min(getServiceMaxQuantity(quantityModalService), prev + 1))}
                  className="w-11 h-11 rounded-2xl bg-white border border-slate-200 text-slate-700 font-black hover:bg-slate-50 transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  {i18n.language?.startsWith('ar') ? 'المدة النهائية' : 'Final Duration'}
                </div>
                <div className="text-lg font-black text-slate-800">
                  {applyQuantityToService(quantityModalService, quantityValue).duration} {t('common.minutes', 'min')}
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  {i18n.language?.startsWith('ar') ? 'السعر النهائي' : 'Final Price'}
                </div>
                <div className="text-lg font-black text-blue-600">
                  {formatPrice(applyQuantityToService(quantityModalService, quantityValue).price)}
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => setQuantityModalService(null)}
                className="w-full sm:flex-1 py-3 bg-slate-100 text-slate-700 rounded-2xl font-bold hover:bg-slate-200 transition-colors"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              {selectedServices.some((service) => service.id === quantityModalService.id) && (
                <button
                  type="button"
                  onClick={handleQuantityRemove}
                  className="w-full sm:flex-1 py-3 bg-rose-50 text-rose-700 rounded-2xl font-bold hover:bg-rose-100 transition-colors"
                >
                  {i18n.language?.startsWith('ar') ? 'إزالة الخدمة' : 'Remove Service'}
                </button>
              )}
              <button
                type="button"
                onClick={handleQuantityConfirm}
                className="w-full sm:flex-1 py-3 bg-amber-500 text-white rounded-2xl font-black hover:bg-amber-600 transition-colors shadow-lg shadow-amber-500/20"
              >
                {selectedServices.some((service) => service.id === quantityModalService.id)
                  ? (i18n.language?.startsWith('ar') ? 'تحديث العدد' : 'Update Quantity')
                  : (i18n.language?.startsWith('ar') ? 'تأكيد العدد' : 'Confirm Quantity')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Service Note Overlay */}
      {showNoteOverlay && activeNote && (
        <div className="fixed inset-0 z-10000 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-2xl border border-slate-100 text-center animate-in zoom-in-95 duration-300">
            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <LuCheck size={32} />
            </div>
            <h3 className="text-xl font-black text-slate-800 mb-4">
              {t('modal.noteTitle') || 'ملاحظة الخدمة'}
            </h3>
            <div className="bg-slate-50 p-4 rounded-2xl mb-8 border border-slate-100">
              <p className="text-slate-600 font-medium leading-relaxed">
                {activeNote}
              </p>
            </div>
            <button
              onClick={() => {
                setShowNoteOverlay(false);
                setActiveNote(null);
              }}
              className="w-full py-4 bg-blue-600 text-white rounded-2xl font-bold text-lg hover:bg-blue-700 active:scale-95 transition-all shadow-xl shadow-blue-500/20"
            >
              {t('modal.understood') || 'فهمت'}
            </button>
          </div>
        </div>
      )}

      {/* Floating Social Media Buttons */}
      {providerInfo?.socialMedia?.enabled && (
        <div className="fixed bottom-6 start-6 z-[100] flex flex-col gap-3 animate-in slide-in-from-bottom-10 fade-in duration-500">
          {providerInfo.socialMedia.whatsapp?.enabled && providerInfo.socialMedia.whatsapp?.value && (
            <a
              href={`https://wa.me/${providerInfo.socialMedia.whatsapp.value.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-12 h-12 md:w-14 md:h-14 bg-green-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-green-500/30 hover:-translate-y-1 hover:scale-110 transition-transform"
              aria-label="WhatsApp"
            >
              <IoLogoWhatsapp size={26} />
            </a>
          )}
          {providerInfo.socialMedia.instagram?.enabled && providerInfo.socialMedia.instagram?.value && (
            <a
              href={providerInfo.socialMedia.instagram.value.startsWith('http') ? providerInfo.socialMedia.instagram.value : `https://instagram.com/${providerInfo.socialMedia.instagram.value}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-12 h-12 md:w-14 md:h-14 bg-gradient-to-tr from-amber-500 via-pink-500 to-fuchsia-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-pink-500/30 hover:-translate-y-1 hover:scale-110 transition-transform"
              aria-label="Instagram"
            >
              <IoLogoInstagram size={26} />
            </a>
          )}
          {providerInfo.socialMedia.tiktok?.enabled && providerInfo.socialMedia.tiktok?.value && (
            <a
              href={providerInfo.socialMedia.tiktok.value.startsWith('http') ? providerInfo.socialMedia.tiktok.value : `https://tiktok.com/@${providerInfo.socialMedia.tiktok.value.replace('@', '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-12 h-12 md:w-14 md:h-14 bg-slate-900 text-white rounded-full flex items-center justify-center shadow-lg shadow-slate-900/30 hover:-translate-y-1 hover:scale-110 transition-transform"
              aria-label="TikTok"
            >
              <IoLogoTiktok size={26} />
            </a>
          )}
        </div>
      )}

    </div>
  );
};

export default BookingPage;
