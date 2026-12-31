import React, { useEffect, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { LuCheck, LuUser, LuPhone, LuLanguages, LuPlus, LuFileText, LuTrash2, LuPackage, LuArrowRight, LuArrowLeft, LuStar } from "react-icons/lu";
import useAnalyticsStore from "../../store/analyticsStore";
import "./booking.css";
import SocialMediaLinks from "./SocialMediaLinks";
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
import { initServerTime, getSalonTodayStr } from "../../services/serverTimeService";
import { publicBookingService } from "../../services/publicBookingService";

const PackageBooking = ({ onBack }) => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const { providerInfo, packages, workers, bookedSlots, isLoading, error, isSuccess, clientLoyaltyTier, clientLoyaltyVisits, isCheckingLoyalty, checkLoyaltyStatus, fetchProviderData, submitBooking, fetchBookedSlotsForDate, services } = usePublicBookingStore();

  // ✅ State variables
  const [step, setStep] = useState(1);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [workerSelections, setWorkerSelections] = useState({}); // { serviceId: workerId | null }
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [showNoteField, setShowNoteField] = useState(false);
  const [clientNote, setClientNote] = useState("");
  const [validationError, setValidationError] = useState(null);
  const [eligibleReview, setEligibleReview] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewWorkerId, setReviewWorkerId] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const selectedServices = useMemo(() => selectedPackage?.services || [], [selectedPackage]);

  const {
    availableSlots,
    isLoadingAvailableSlots,
    availabilityError,
    retryAvailableSlots,
  } = useAvailableSlots(uid, selectedDate, selectedServices.map((service) => service.id));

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
    publicBookingService.checkEligibleReview(uid, clientPhone).then((result) => {
      if (active) setEligibleReview(result?.eligible ? result : null);
    });
    return () => { active = false; };
  }, [isSuccess, uid, clientPhone]);

  const servicesMap = useMemo(
    () => Object.fromEntries((services || []).map((service) => [service.id, service])),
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
    return getServiceTimeline(sequenceStart, selectedServices);
  }, [selectedServices, selectedTime]);

  const currentWorkerBusyWindows = useMemo(
    () => getWorkerBusyWindowsForAppointments(bookedSlots, servicesMap),
    [bookedSlots, servicesMap]
  );

  const formatPrice = (price) => formatMoney(price, providerInfo?.currency, i18n.language);

  const dateOptions = useMemo(() => {
    const todayStr = getSalonTodayStr(providerInfo?.country);
    const [year, month, day] = todayStr.split('-').map(Number);
    const start = new Date(year, month - 1, day);
    return Array.from({ length: 14 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return {
        date,
        dateKey,
        isClosed: isBusinessClosedDate(dateKey, providerInfo),
      };
    });
  }, [providerInfo]);

  const effectiveLoyaltyTier = useMemo(() => {
    if (!isPhoneVerified || !clientLoyaltyTier || !selectedPackage) return null;

    const includedServiceIds = Array.isArray(clientLoyaltyTier.includedServiceIds)
      ? clientLoyaltyTier.includedServiceIds.filter(Boolean)
      : [];

    if (includedServiceIds.length === 0) return clientLoyaltyTier;

    const packageServiceIds = (selectedPackage.services || [])
      .map((service) => service?.id)
      .filter(Boolean);

    if (packageServiceIds.length === 0) return null;

    return packageServiceIds.every((serviceId) => includedServiceIds.includes(serviceId))
      ? clientLoyaltyTier
      : null;
  }, [isPhoneVerified, clientLoyaltyTier, selectedPackage]);

  // Loyalty calculation for package
  const getFinalPackagePrice = () => {
    const basePrice = parseFloat(selectedPackage?.packagePrice) || 0;
    if (!effectiveLoyaltyTier) return basePrice;
    
    // We apply loyalty discount to the package price
    const discountPercent = parseFloat(effectiveLoyaltyTier.discountPercentage) || 0;
    const finalPrice = basePrice * (1 - (discountPercent / 100));
    return finalPrice > 0 ? finalPrice : 0;
  };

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

  const hasWorkers = workers && workers.length > 0;

  const handleNextStep = () => {
    if (step === 1 && !selectedPackage) return;
    if (step === 2 && (!selectedDate || !selectedTime)) return;
    if (step === 3 && hasWorkers && providerInfo?.useWorkerFilter) {
      const servicesWithoutWorkers = selectedServices.filter(srv => !workerSelections[srv.id]);
      if (servicesWithoutWorkers.length > 0) {
        setValidationError(t('workers.mustSelectWorkerForEach', 'You must select a staff member for each service or change the time'));
        return;
      }
    }
    setStep(step + 1);
  };

  const handleBackStep = () => {
    if (step === 1) {
      if (onBack) onBack();
    } else {
      setStep(step - 1);
    }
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
        ? rawSpecs.map((s) => (typeof s === 'object' && s !== null ? s.serviceId : s))
        : [];
      return active && (specIds.length === 0 || specIds.includes(serviceId));
    });

    if (providerInfo?.useWorkerFilter && filtered.length === 0) return [];
    if (selectedDayName) {
      filtered = filtered.filter(w => w.workingDays?.[selectedDayName]);
    }
    if (providerInfo?.useWorkerFilter && filtered.length === 0) return [];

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
      const [year, month, day] = getSalonTodayStr(providerInfo?.country).split('-').map(Number);
      return new Date(year, month - 1, day);
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };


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
          t('workers.selectionConflict', 'This worker assignment is not possible at this time. Choose different staff members or change the time.')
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
  const totalSteps = 4;

  const handleVerifyPhone = async (e) => {
    e?.preventDefault?.();
    if (!clientPhone || clientPhone.replace(/\D/g, '').length < 8) return;
    await checkLoyaltyStatus(uid, clientPhone);
    setIsPhoneVerified(true);
  };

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
      console.warn("Failed to submit package review:", err);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientName || !clientPhone || !selectedDate || !selectedTime || !selectedPackage || !isPhoneVerified) return;

    if (providerInfo?.useWorkerFilter && hasWorkers) {
      const servicesWithoutWorkers = selectedServices.filter(srv => !workerSelections[srv.id]);
      if (servicesWithoutWorkers.length > 0) {
        setValidationError(t('workers.mustSelectWorkerForEach', 'You must select a staff member for each service or change the time'));
        return;
      }
    }

    const subtotal = parseFloat(selectedPackage.packagePrice) || 0;
    const totalPrice = getFinalPackagePrice();
    const discountAmount = Math.max(0, subtotal - totalPrice);
    
    const totalDuration = selectedPackage.totalDuration || calculateTotalDuration(selectedServices);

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
        serviceId: s.id || "",
        name: s.name || "",
        name_ar: s.name_ar || s.name || "",
        price: 0, // In a package, individual service prices don't matter, we use package price
        originalPrice: parseFloat(s.price) || 0,
        duration: s.duration || 30,
        restDuration: Number(s.restDuration || 0),
        hasRest: !!s.hasRest,
        allowParallel: !!s.allowParallel,
        workerId: workerSelections[s.id] || null,
        workerName: getWorkerName(workerSelections[s.id]) || null
      })),
      serviceId: selectedPackage.id,
      service: selectedPackage.name,
      service_ar: selectedPackage.name_ar || selectedPackage.name,
      workerIds: [...new Set(Object.values(workerSelections).filter(Boolean))],
      workerId: Object.values(workerSelections).find(Boolean) || null,
      packageWorkers: workerSelections,
      price: totalPrice,
      subtotal,
      discount: discountAmount,
      loyaltyTier: effectiveLoyaltyTier?.name || null,
      duration: totalDuration,
      status: "pending",
      notes: t('packages.packageBooking', 'Package Booking'),
      customerNote: clientNote || null,
      isPackage: true,
      packageId: selectedPackage.id
    };

    const success = await submitBooking(appointmentData, uid, providerInfo, selectedServices, services);
    if (!success) {
      setStep(dateStep);
      setSelectedTime("");
      fetchBookedSlotsForDate(uid, selectedDate);
    }
  };

  if (isSuccess) {
    const isArabic = i18n.language?.startsWith('ar');
    const successDiscountAmount =
      effectiveLoyaltyTier && selectedPackage
        ? Math.max(
            0,
            (parseFloat(selectedPackage.packagePrice) || 0) -
              getFinalPackagePrice(),
          )
        : 0;
    return (
      <div dir={isArabic ? 'rtl' : 'ltr'} className="mahjz-booking booking-page success-state booking-success-screen">
        <div className={`booking-success-layout mahjz-success-new ${eligibleReview ? "booking-success-with-review" : ""}`} dir="ltr">
          <div className="booking-success-confirmation" dir={isArabic ? 'rtl' : 'ltr'}>
            <div className="booking-success-mark flex items-center justify-center rounded-full">
              <LuCheck size={30} />
            </div>
            <h2 className="text-xl font-black leading-tight">
              {t('appointments.bookingSuccess', 'تم تأكيد حجز الباقة بنجاح')}
            </h2>
            <p className="mb-0 text-sm font-medium leading-relaxed">
              {t('appointments.bookingSuccessDesc', 'تم تسجيل موعدكِ بنجاح. نتطلع إلى لقائكِ.')}
            </p>
          </div>
          <div className="booking-success-body p-3 sm:p-4" dir={isArabic ? 'rtl' : 'ltr'}>
            <div className="booking-success-details success-details">
              <div className="mb-2">
                <strong className="block text-slate-400 text-xs uppercase mb-1">{t('packages.title', 'Package')}:</strong>
                <div className="bg-mahj-violet-tint text-mahj-violet-dark px-3 py-1.5 rounded-mahj-md text-sm font-bold border border-mahj-line inline-block">
                  {i18n.language?.startsWith('ar') && selectedPackage?.name_ar ? selectedPackage.name_ar : selectedPackage?.name}
                </div>
              </div>
              <p className="mt-3"><strong>{t('appointments.date', 'Date')}:</strong> {new Date(selectedDate + 'T00:00:00').toLocaleDateString(i18n.language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} - {formatTimeTo12Hour(selectedTime, i18n.language)}</p>
              {effectiveLoyaltyTier && (
                <div className="mt-3 rounded-mahj-md border border-mahj-line bg-mahj-violet-tint px-3 py-2.5 text-sm">
                  <strong className="text-mahj-violet-dark">
                    {isArabic ? 'مستوى الولاء:' : 'Loyalty tier:'} {effectiveLoyaltyTier.name}
                  </strong>
                  {successDiscountAmount > 0 && (
                    <span className="ms-2 font-extrabold text-mahj-violet-dark">
                      · {isArabic ? 'تم خصم' : 'Discount'} {formatPrice(successDiscountAmount)}
                    </span>
                  )}
                </div>
              )}
            </div>
            {eligibleReview && (
              <div className="booking-success-review rounded-mahj-lg border border-mahj-line bg-mahj-paper p-4 text-start">
              <h3 className="font-extrabold text-mahj-ink">
                {i18n.language?.startsWith('ar') ? 'قيّمي تجربتك' : 'Review your experience'}
              </h3>
              {eligibleReview.workers?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {eligibleReview.workers.map((worker) => (
                    <button key={worker.id} type="button" onClick={() => setReviewWorkerId(worker.id)} className={`rounded-mahj-md border px-3 py-2 text-xs font-bold ${reviewWorkerId === worker.id ? 'border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark' : 'border-mahj-line bg-white text-mahj-ink-soft'}`}>
                      {i18n.language?.startsWith('ar') ? worker.name : worker.nameEn || worker.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex justify-center gap-2">
                {[1,2,3,4,5].map((rating) => (
                  <button key={rating} type="button" onClick={() => setReviewRating(rating)} aria-label={`${rating}/5`}>
                    <LuStar size={26} className={rating <= reviewRating ? 'fill-mahj-clay text-mahj-clay' : 'text-mahj-line'} />
                  </button>
                ))}
              </div>
              <textarea value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} maxLength={1000} className="mt-3 min-h-20 w-full rounded-mahj-md border border-mahj-line bg-white p-3 text-sm" />
              <button type="button" onClick={submitReview} disabled={reviewRating < 1 || isSubmittingReview} className="mt-3 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 font-extrabold text-white disabled:opacity-50">
                {isSubmittingReview ? (i18n.language?.startsWith('ar') ? 'جاري الإرسال...' : 'Submitting...') : (i18n.language?.startsWith('ar') ? 'إرسال التقييم' : 'Submit review')}
              </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="booking-success-action min-h-11 rounded-mahj-md bg-mahj-ink px-4 py-3 font-bold text-white transition-colors hover:bg-mahj-ink-soft"
            >
              {isArabic ? 'العودة للرئيسية' : 'Back to home'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-mahj-paper flex flex-col font-sans relative">
      
      <div className="flex-1 w-full relative z-10 flex flex-col">
        {/* Compact flow header */}
        <div className="flex h-16 items-center justify-between border-b border-mahj-line bg-white px-4 sm:px-6 md:px-8">
          <button 
            onClick={handleBackStep}
            className="flex min-h-10 items-center gap-2 text-sm font-bold text-mahj-ink-soft transition-colors hover:text-mahj-violet"
          >
            <span className={i18n.language?.startsWith('ar') ? 'rotate-180' : ''}>←</span>
            {t('common.back', 'Back')}
          </button>
          
          <button
            onClick={() => {
              const newLang = i18n.language?.startsWith('ar') ? 'en' : 'ar';
              i18n.changeLanguage(newLang);
            }}
            className="flex min-h-10 items-center gap-3 border-s border-mahj-line ps-4 text-sm font-bold text-mahj-ink-soft transition-colors hover:text-mahj-violet ms-auto"
          >
            <LuLanguages size={16} />
            {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden bg-white">
        <div className={`booking-body p-4 sm:p-6 md:p-8 ${step === detailsStep ? 'pb-28 lg:pb-8' : ''}`}>
          {error && (
            <div className="error-alert p-4 bg-rose-50 text-rose-600 rounded-xl mb-6 border border-rose-100 flex items-center gap-3 animate-shake font-medium text-sm">
              <span className="text-xl">⚠️</span>
              {error}
            </div>
          )}
          
          {validationError && (
            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300">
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
          <ol className="mb-6 flex items-center overflow-x-auto px-1" aria-label={i18n.language?.startsWith('ar') ? 'خطوات حجز الباقة' : 'Package booking steps'}>
            {(i18n.language?.startsWith('ar')
              ? ["الباقة", "الوقت", "الأخصائية", "البيانات"]
              : ["Package", "Time", "Specialist", "Details"]
            ).slice(0, totalSteps).map((label, index) => {
              const stepNumber = index + 1;
              const isComplete = step > stepNumber;
              const isCurrent = step === stepNumber;
              return (
                <li key={label} className={`flex min-w-0 items-center ${index < totalSteps - 1 ? 'flex-1' : 'shrink-0'}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${isComplete ? 'bg-mahj-ok text-white' : isCurrent ? 'bg-mahj-violet text-white' : 'bg-mahj-fill text-mahj-muted'}`}>
                    {isComplete ? <LuCheck size={14} /> : stepNumber}
                  </span>
                  <span className={`mx-2 hidden whitespace-nowrap text-xs font-bold sm:block ${isCurrent ? 'text-mahj-ink' : 'text-mahj-muted'}`}>{label}</span>
                  {index < totalSteps - 1 && <span className={`mx-2 h-px min-w-3 flex-1 ${isComplete ? 'bg-mahj-ok' : 'bg-mahj-line'}`} />}
                </li>
              );
            })}
          </ol>

          {/* Step 1: Select Package */}
          {step === 1 && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('packages.selectPackage', 'Select a Package')}</h2>

              {!packages || packages.length === 0 ? (
                <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                  {t('packages.noPackages', 'No packages available.')}
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="grid grid-cols-1 gap-3 pb-24 sm:grid-cols-2 lg:pb-0">
                  {packages.map((pkg) => {
                    const isSelected = selectedPackage?.id === pkg.id;
                    return (
                      <div
                        key={pkg.id}
                        onClick={() => setSelectedPackage(pkg)}
                        className={`package-card w-full p-4 rounded-mahj-lg border text-start cursor-pointer transition-all ${isSelected ? 'border-mahj-violet bg-mahj-violet-tint shadow-sm' : 'border-mahj-line hover:border-mahj-violet/40 bg-white'}`}
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex items-start gap-3 flex-1 me-3">
                            <div className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors font-bold text-[10px] select-none ${isSelected ? 'bg-mahj-violet border-mahj-violet text-white' : 'border-mahj-line bg-white text-mahj-muted'}`}>
                              {isSelected ? <LuCheck size={14} /> : <LuPackage size={14} />}
                            </div>
                            <div>
                              <h3 className="font-semibold text-slate-800 text-base">
                                {i18n.language?.startsWith('ar') && pkg.name_ar ? pkg.name_ar : pkg.name}
                              </h3>
                              <p className="text-xs text-slate-500 line-clamp-2 mt-0.5 text-start">
                                {i18n.language?.startsWith('ar') && pkg.description_ar ? pkg.description_ar : pkg.description}
                              </p>
                            </div>
                          </div>
                          
                          <div className="flex flex-col items-end shrink-0">
                            <div className="flex items-center gap-1.5 font-bold text-blue-600">
                              <span className="text-xs px-1.5 py-0.5 rounded bg-blue-50 border border-blue-100">
                                {getCurrencySymbol(providerInfo?.currency)}
                              </span>
                              {formatPrice(pkg.packagePrice)}
                            </div>
                            {pkg.totalOriginalPrice > pkg.packagePrice && (
                              <div className="text-[10px] text-slate-400 line-through font-bold mt-1">
                                {formatPrice(pkg.totalOriginalPrice)}
                              </div>
                            )}
                          </div>
                        </div>
                        
                        <div className={`mt-3 pt-3 border-t ${isSelected ? 'border-blue-200/50' : 'border-slate-100'}`}>
                          <div className="text-[10px] font-bold text-slate-400 uppercase mb-2 text-start">
                            {t('packages.servicesIncluded', 'Services Included')}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {(pkg.services || []).map((srv, idx) => (
                              <span key={idx} className={`text-[11px] px-2 py-1 rounded-md font-medium border ${isSelected ? 'bg-blue-100/50 border-blue-200 text-blue-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                                {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                  <aside className="hidden lg:block">
                    <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                      <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص الحجز' : 'Your booking'}</h3>
                      <div className="mt-3 border-b border-mahj-line pb-3">
                        <div className="font-bold text-mahj-ink">{selectedPackage ? (selectedPackage.name_ar || selectedPackage.name) : (i18n.language?.startsWith('ar') ? 'لم تختاري باقة' : 'No package selected')}</div>
                        {selectedPackage && (
                          <div className="mt-1 text-xs text-mahj-muted">{selectedPackage.totalDuration} {i18n.language?.startsWith('ar') ? 'دقيقة تقريباً' : 'minutes in total'}</div>
                        )}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'الإجمالي' : 'Total'}</span>
                        <span className="text-xl font-extrabold text-mahj-ink">{formatPrice(selectedPackage?.packagePrice || 0)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleNextStep}
                        disabled={!selectedPackage}
                        className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                      >
                        {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
                      </button>
                    </div>
                  </aside>
                </div>
              )}

            </div>
          )}

          {/* Step: Select Workers (only if workers exist) */}
          {step === workerStep && (
            <div className="step-content animate-fade-in">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section className="min-w-0">
              <h2 className="text-lg font-bold text-slate-800 mb-1">{t('workers.selectWorker')}</h2>
              <p className="text-sm text-slate-400 mb-5">{t('workers.specializationsHint')}</p>

              {providerInfo?.useWorkerFilter && (
                <div className="mb-6 flex items-start gap-3 rounded-mahj-md border border-mahj-line bg-mahj-violet-tint p-3" role="alert">
                  <div>
                   <h4 className="mb-1 text-sm font-bold text-mahj-violet-dark">{t('workers.workerSelectionRequired', 'Staff Selection Required')}</h4>
                   <p className="text-xs font-medium leading-relaxed text-mahj-ink-soft">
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
                    <div key={srv.id} className="rounded-mahj-lg border border-mahj-line bg-mahj-paper p-4">
                      <h4 className="text-sm font-extrabold text-mahj-ink mb-3 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-mahj-violet"></span>
                        {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                      </h4>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {!providerInfo?.useWorkerFilter && (
                          <button
                            type="button"
                            onClick={() => handleWorkerSelection(srv.id, null)}
                            className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-mahj-md border p-3 text-center transition-colors ${!selectedWorkerId ? 'border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark' : 'border-mahj-line bg-white text-mahj-ink-soft hover:border-mahj-violet/40'}`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${!selectedWorkerId ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'}`}>✦</div>
                              <span className={`text-sm font-bold ${!selectedWorkerId ? 'text-blue-700' : 'text-slate-600'}`}>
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
                            className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-mahj-md border p-3 text-center transition-colors ${selectedWorkerId === w.id ? 'border-mahj-violet bg-mahj-violet-tint text-mahj-violet-dark' : 'border-mahj-line bg-white text-mahj-ink-soft hover:border-mahj-violet/40'}`}
                          >
                            <div className="flex items-center gap-2">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${selectedWorkerId === w.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                {(i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name))?.charAt(0)?.toUpperCase()}
                              </div>
                              <span className={`text-sm font-bold truncate ${selectedWorkerId === w.id ? 'text-blue-700' : 'text-slate-600'}`}>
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

              </section>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص الحجز' : 'Your booking'}</h3>
                  <div className="mt-3 border-b border-mahj-line pb-3">
                    <div className="font-bold text-mahj-ink">{selectedPackage?.name_ar || selectedPackage?.name}</div>
                    <div className="mt-1 text-xs text-mahj-muted">{selectedPackage?.totalDuration} {i18n.language?.startsWith('ar') ? 'دقيقة تقريباً' : 'minutes in total'}</div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'الإجمالي' : 'Total'}</span>
                    <span className="text-xl font-extrabold text-mahj-ink">{formatPrice(selectedPackage?.packagePrice || 0)}</span>
                  </div>
                  <button type="button" onClick={handleNextStep} className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white">
                    {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
                  </button>
                </div>
              </aside>
              </div>
            </div>
          )}

          {/* Step: Select Date */}
          {step === dateStep && (
            <div className="step-content animate-fade-in">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <section className="min-w-0">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.selectDate', 'Select Date & Time')}</h2>

              <div className="mb-5 flex gap-2 overflow-x-auto pb-2" dir={i18n.language?.startsWith('ar') ? 'rtl' : 'ltr'}>
                {dateOptions.map(({ date, dateKey, isClosed }) => {
                  const isSelected = selectedDate === dateKey;
                  const weekday = new Intl.DateTimeFormat(i18n.language?.startsWith('ar') ? 'ar-SA' : 'en-US', { weekday: 'short' }).format(date);
                  return (
                    <button
                      key={dateKey}
                      type="button"
                      aria-label={`${weekday} ${date.getDate()}${isClosed ? `, ${i18n.language?.startsWith('ar') ? 'مغلق' : 'Closed'}` : ''}`}
                      disabled={isClosed}
                      onClick={() => {
                        setSelectedDate(dateKey);
                        setSelectedTime("");
                      }}
                      className={`flex w-16 shrink-0 flex-col items-center rounded-mahj-md border px-2 py-3 transition-colors ${isClosed ? 'cursor-not-allowed border-mahj-line bg-mahj-fill text-mahj-muted opacity-60' : isSelected ? 'border-mahj-clay bg-mahj-clay text-white' : 'border-mahj-line bg-white text-mahj-ink hover:border-mahj-clay/50'}`}
                    >
                      <span className={`text-[11px] font-semibold ${isClosed ? 'line-through decoration-mahj-clay' : isSelected ? 'text-white/85' : 'text-mahj-muted'}`}>{weekday}</span>
                      <span className={`mt-1 block text-lg font-black tabular-nums ${isClosed ? 'line-through decoration-mahj-clay' : ''}`}>{date.getDate()}</span>
                    </button>
                  );
                })}
              </div>

              {selectedDate && (
                <div className="mb-6 animate-fade-in">
                  <h3 className="text-md font-bold text-slate-700 mb-3">{t('modal.availableSlots', 'Available Slots')}</h3>
                  {isLoadingAvailableSlots ? (
                    null
                  ) : availabilityError ? (
                    <div className="p-4 bg-rose-50 text-rose-700 rounded-lg text-center text-sm font-medium border border-rose-200">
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
                  ) : availableSlots.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
                      {availableSlots.map(slot => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setSelectedTime(slot)}
                          className={`py-2 rounded-lg text-sm font-semibold transition-all border outline-none ${selectedTime === slot
                            ? "border-mahj-violet bg-mahj-violet text-white shadow-sm"
                            : "border-mahj-line bg-white text-mahj-ink-soft hover:border-mahj-violet/40"
                            }`}
                        >
                          {formatTimeTo12Hour(slot, i18n.language)}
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

              </section>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص الحجز' : 'Your booking'}</h3>
                  <div className="mt-3 border-b border-mahj-line pb-3">
                    <div className="font-bold text-mahj-ink">{selectedPackage?.name_ar || selectedPackage?.name}</div>
                    {selectedDate && selectedTime && <div className="mt-1 text-xs font-bold text-mahj-clay-dark">{selectedDate} · {formatTimeTo12Hour(selectedTime, i18n.language)}</div>}
                  </div>
                  <div className="mt-3 flex items-center justify-between"><span className="text-sm font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'الإجمالي' : 'Total'}</span><span className="text-xl font-extrabold text-mahj-ink">{formatPrice(selectedPackage?.packagePrice || 0)}</span></div>
                  <button type="button" onClick={handleNextStep} disabled={!selectedDate || !selectedTime} className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50">
                    {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
                  </button>
                </div>
              </aside>
              </div>
            </div>
          )}

          {/* Step: Client Details */}
          {step === detailsStep && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('appointments.yourDetails', 'Your Details')}</h2>

              <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-500">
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

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <form onSubmit={handleSubmit} className="min-w-0">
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
                      placeholder={(() => {
                        const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
                        const prefix = country === 'MA' ? '212' : '966';
                        return `${prefix}xxxxxxxxx`;
                      })()}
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
                  
                  {isPhoneVerified && clientLoyaltyTier && (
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

              </form>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص حجزك' : 'Your booking'}</h3>
                  <div className="mt-3 border-b border-mahj-line pb-3">
                    <div className="font-bold text-mahj-ink">{i18n.language?.startsWith('ar') && selectedPackage?.name_ar ? selectedPackage.name_ar : selectedPackage?.name}</div>
                    <div className="mt-1 text-xs text-mahj-muted">
                      {(selectedPackage?.services || []).length} {t('services.serviceName', 'Services')} • {selectedPackage?.totalDuration} {t('common.minutes', 'min')}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-mahj-muted">{t('loyalty.finalPrice', 'Final Price')}</span>
                    <span className="text-xl font-extrabold text-mahj-ink">{formatPrice(getFinalPackagePrice())}</span>
                  </div>
                  {effectiveLoyaltyTier && (
                    <div className="mt-1 text-end text-xs font-bold text-amber-500">
                      <span className="line-through text-mahj-muted me-2">{formatPrice(selectedPackage?.packagePrice)}</span>
                      {t('packages.savings', 'Savings')}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleVerifyPhone}
                    disabled={isPhoneVerified || isCheckingLoyalty || !clientPhone || clientPhone.replace(/\D/g, '').length < 8}
                    className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                  >
                    {isCheckingLoyalty ? (i18n.language?.startsWith('ar') ? 'جاري التحقق...' : 'Checking...') : isPhoneVerified ? (i18n.language?.startsWith('ar') ? 'تم التحقق' : 'Verified') : t('loyalty.verifyPhone', 'Verify Phone')}
                  </button>
                  {isPhoneVerified && (
                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={isLoading || !clientName || !clientPhone}
                      className="mt-2 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                    >
                      {t('common.submit', 'Confirm Booking')}
                    </button>
                  )}
                </div>
              </aside>
              </div>
            </div>
          )}

        </div>
      </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-mahj-line bg-white p-3 shadow-[0_-15px_30px_rgba(23,26,43,0.08)] lg:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <div>
            <div className="text-xs text-mahj-muted">{selectedPackage?.name_ar || selectedPackage?.name}</div>
            <div className="text-xl font-black text-mahj-ink">{formatPrice(step === detailsStep ? getFinalPackagePrice() : (selectedPackage?.packagePrice || 0))}</div>
          </div>
          {step === detailsStep ? (
            !isPhoneVerified ? (
              <button type="button" onClick={handleVerifyPhone} disabled={isCheckingLoyalty || !clientPhone || clientPhone.replace(/\D/g, '').length < 8} className="min-h-11 rounded-mahj-md bg-mahj-violet px-5 text-sm font-extrabold text-white disabled:opacity-50">
                {isCheckingLoyalty ? (i18n.language?.startsWith('ar') ? 'جاري التحقق...' : 'Checking...') : t('loyalty.verifyPhone', 'Verify Phone')}
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={isLoading || !clientName || !clientPhone} className="min-h-11 rounded-mahj-md bg-mahj-violet px-5 text-sm font-extrabold text-white disabled:opacity-50">
                {t('common.submit', 'Confirm Booking')}
              </button>
            )
          ) : (
            <button type="button" onClick={handleNextStep} disabled={(step === 1 && !selectedPackage) || (step === dateStep && (!selectedDate || !selectedTime))} className="min-h-11 rounded-mahj-md bg-mahj-violet px-5 text-sm font-extrabold text-white disabled:opacity-50">
              {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
            </button>
          )}
        </div>
      </div>
      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />

    </div>
  );
};

export default PackageBooking;
