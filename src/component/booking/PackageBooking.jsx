import React, { useEffect, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { LuCheck, LuCalendar, LuUser, LuPhone, LuLanguages, LuPlus, LuFileText, LuTrash2, LuPackage, LuArrowRight, LuArrowLeft } from "react-icons/lu";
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

const PackageBooking = ({ onBack }) => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const { providerInfo, packages, workers, bookedSlots, isLoading, error, isSuccess, clientLoyaltyTier, clientLoyaltyVisits, clientLoyaltyTotalConfirmed, isCheckingLoyalty, checkLoyaltyStatus, fetchProviderData, submitBooking, fetchBookedSlotsForDate, services } = usePublicBookingStore();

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
  const [ad, setAd] = useState(null);

  const selectedServices = useMemo(() => selectedPackage?.services || [], [selectedPackage]);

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

    let filtered = workers.filter(w => w.isActive && w.specializations && w.specializations.includes(serviceId));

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
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const availableSlots = selectedDate && providerInfo?.workingHours && selectedServices.length > 0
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
  const detailsStep = hasWorkers ? 4 : 3;
  const totalSteps = hasWorkers ? 4 : 3;

  const handleVerifyPhone = async (e) => {
    e.preventDefault();
    if (!clientPhone || clientPhone.replace(/\D/g, '').length < 8) return;
    await checkLoyaltyStatus(uid, clientPhone);
    setIsPhoneVerified(true);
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
              <strong className="block text-slate-400 text-xs uppercase mb-1">{t('packages.title', 'Package')}:</strong>
              <div className="bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg text-sm font-bold border border-blue-200 inline-block">
                {i18n.language?.startsWith('ar') && selectedPackage?.name_ar ? selectedPackage.name_ar : selectedPackage?.name}
              </div>
            </div>
            <p className="mt-3"><strong>{t('appointments.date', 'Date')}:</strong> {new Date(selectedDate + 'T00:00:00').toLocaleDateString(i18n.language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} - {selectedTime}</p>
          </div>
        </div>
      </div>
    );
  }

  const defaultCoverImage = "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&w=2000";
  const coverImage = providerInfo?.coverImageURL || defaultCoverImage;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans relative" style={{ paddingTop: ad && ad.isEnabled ? '72px' : undefined }}>
      {/* Dynamic Background */}
      <div 
        className="fixed inset-0 z-0 opacity-5 bg-cover bg-center"
        style={{ backgroundImage: `url(${coverImage})`, filter: 'blur(30px)' }}
      />
      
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
      
      <div className="flex-1 w-full max-w-4xl mx-auto px-4 py-6 md:py-10 relative z-10 flex flex-col">
        {/* Top Bar Navigation */}
        <div className="flex justify-between items-center mb-6">
          <button 
            onClick={handleBackStep}
            className="flex items-center gap-2 bg-white/60 backdrop-blur-md hover:bg-white/90 px-4 py-2 rounded-full text-sm font-bold text-slate-700 transition-all shadow-sm border border-white/40"
          >
            <span className={i18n.language?.startsWith('ar') ? 'rotate-180' : ''}>←</span>
            {t('common.back', 'Back')}
          </button>
          
          <button
            onClick={() => {
              const newLang = i18n.language?.startsWith('ar') ? 'en' : 'ar';
              i18n.changeLanguage(newLang);
            }}
            className="flex items-center gap-2 bg-white/60 backdrop-blur-md hover:bg-white/90 px-4 py-2 rounded-full text-sm font-bold text-slate-700 transition-all shadow-sm border border-white/40 ms-auto"
          >
            <LuLanguages size={16} />
            {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="bg-white/80 backdrop-blur-xl shadow-2xl rounded-3xl overflow-hidden border border-white/50">
          {/* Header */}
          <div className="bg-gradient-to-br from-emerald-900 to-emerald-800 text-white p-6 md:p-8 relative overflow-hidden flex items-center gap-6">
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -ml-20 -mb-20 pointer-events-none"></div>
            
            <div className="relative z-10 shrink-0">
              {providerInfo.photoURL ? (
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl overflow-hidden shadow-lg ring-2 ring-white/20 bg-white">
                  <img src={providerInfo.photoURL} alt={providerInfo.displayName} className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-emerald-600 text-white flex items-center justify-center text-3xl font-black shadow-lg ring-2 ring-white/20">
                  {providerInfo.displayName?.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            
            <div className="relative z-10 flex-1">
              <h1 className="text-2xl md:text-3xl font-black mb-1">{providerInfo.displayName}</h1>
              <p className="text-emerald-100 text-sm font-medium">{t('packages.bookPackage', 'Book a Package')}</p>
            </div>
          </div>

        <div className="booking-body p-6 md:p-8">
          {error && (
            <div className="error-alert p-4 bg-rose-50 text-rose-600 rounded-xl mb-6 border border-rose-100 flex items-center gap-3 animate-shake font-medium text-sm">
              <span className="text-xl">⚠️</span>
              {error}
            </div>
          )}
          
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

          {/* Step 1: Select Package */}
          {step === 1 && (
            <div className="step-content animate-fade-in">
              <h2 className="text-lg font-bold text-slate-800 mb-4">{t('packages.selectPackage', 'Select a Package')}</h2>

              {!packages || packages.length === 0 ? (
                <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                  {t('packages.noPackages', 'No packages available.')}
                </div>
              ) : (
                <div className="services-grid gap-4 flex flex-col pb-24">
                  {packages.map((pkg) => {
                    const isSelected = selectedPackage?.id === pkg.id;
                    return (
                      <div
                        key={pkg.id}
                        onClick={() => setSelectedPackage(pkg)}
                        className={`package-card p-4 rounded-xl border-2 cursor-pointer transition-all ${isSelected ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-slate-100 hover:border-slate-300 bg-white'}`}
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="flex items-start gap-3 flex-1 me-3">
                            <div className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors font-bold text-[10px] select-none ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-200 bg-white text-slate-400'}`}>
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
                                {providerInfo?.currency?.toUpperCase() || getCurrencySymbol(providerInfo?.currency)}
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
              )}

              {selectedPackage && (
                <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-100 shadow-[0_-10px_20px_rgba(0,0,0,0.05)] z-50 animate-in slide-in-from-bottom duration-300">
                  <div className="max-w-2xl mx-auto flex items-center justify-between gap-4">
                    <div className="flex-1">
                      <div className="text-xs text-blue-600 font-bold uppercase mb-1">
                        {i18n.language?.startsWith('ar') && selectedPackage.name_ar ? selectedPackage.name_ar : selectedPackage.name}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-xl font-black text-slate-900">
                          {formatPrice(selectedPackage.packagePrice)}
                        </div>
                        <div className="text-xs text-slate-400 bg-slate-50 px-2 py-1 rounded border border-slate-100 font-medium">
                          {selectedPackage.totalDuration} {t('common.minutes', 'min')}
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
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {!providerInfo?.useWorkerFilter && (
                          <button
                            type="button"
                            onClick={() => handleWorkerSelection(srv.id, null)}
                            className={`p-3 rounded-xl border-2 text-start transition-all ${!selectedWorkerId ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'}`}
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
                            className={`p-3 rounded-xl border-2 text-start transition-all ${selectedWorkerId === w.id ? 'border-blue-600 bg-blue-50 shadow-md' : 'border-slate-200 bg-white hover:border-slate-300'}`}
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

              <div className="flex gap-3">
                <button onClick={handleBackStep} className="w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors">
                  {t('common.back')}
                </button>
                <button
                  onClick={handleNextStep}
                  className="w-2/3 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors"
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
                  {isLoading ? (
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
                  disabled={!selectedDate || !selectedTime}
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

                <div className="summary-card bg-slate-50 p-4 rounded-xl border border-slate-100 mb-6">
                  <div className="mb-3 border-b border-slate-200 pb-3">
                    <span className="text-xs text-slate-400 font-bold uppercase mb-2 block">{t('packages.title', 'Package')}:</span>
                    <div className="font-bold text-blue-700 text-lg">
                      {i18n.language?.startsWith('ar') && selectedPackage?.name_ar ? selectedPackage.name_ar : selectedPackage?.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {(selectedPackage?.services || []).length} {t('services.serviceName', 'Services')} • {selectedPackage?.totalDuration} {t('common.minutes', 'min')}
                    </div>
                  </div>
                  <p className="text-sm text-slate-500 flex justify-between items-center">
                    <span className="font-bold">{t('loyalty.finalPrice', 'Final Price')}:</span>
                    <span className="font-black text-xl text-blue-600 flex items-center gap-1.5">
                      <span className="text-xs px-1 py-0.5 rounded bg-blue-50 border border-blue-100 uppercase mt-1">{providerInfo?.currency}</span>
                      {formatPrice(getFinalPackagePrice())}
                    </span>
                  </p>
                  {effectiveLoyaltyTier && (
                    <div className="text-end text-xs font-bold text-amber-500 mt-1">
                      <span className="line-through text-slate-400 me-2">{formatPrice(selectedPackage?.packagePrice)}</span>
                      {t('packages.savings', 'Savings')}
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleBackStep}
                    disabled={isLoading}
                    className="w-1/3 py-3 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-colors disabled:opacity-50"
                  >
                    {t('common.back', 'Back')}
                  </button>
                  
                  {!isPhoneVerified ? (
                    <button
                      type="button"
                      onClick={handleVerifyPhone}
                      disabled={isCheckingLoyalty || !clientPhone || clientPhone.replace(/\D/g, '').length < 8}
                      className="w-2/3 bg-amber-500 text-white rounded-xl font-black text-[15px] hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/20 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
                      className="w-2/3 py-3 bg-blue-600 text-white rounded-xl font-bold flex justify-center items-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-200"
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
      </div>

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

export default PackageBooking;
