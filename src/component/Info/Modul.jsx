import React, { useEffect, useMemo, useState, useRef } from "react";
import { createPortal } from "react-dom";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { getAvailableSlotsForMultiService, calculateTotalDuration, getServiceTimeline, padTime } from "../../services/timeUtils";
import { FileText, Check, Plus, Trash2, User, ChevronRight, ChevronLeft, Calendar, Clock, Search, Gift, Star, Info, Phone } from "lucide-react";
import { collection, query, where, getDocs, limit, doc, getDoc } from "firebase/firestore";
import { db } from "../../firebase";
import useWorkersStore from "../../store/workersStore";
import { clientsService } from "../../services/clientsService";

const Modul = () => {
  const { t, i18n } = useTranslation();
  const { showToast } = useUiStore();
  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const serviceFiltred = services.filter((sr) => sr.isActive === true);

  const user = useAuthStore((state) => state.user);
  const userUid = useAuthStore((state) => state.user?.uid);

  const toggle = useAppointmentsStore((state) => state.togglemodul);
  const addAppointements = useAppointmentsStore(
    (state) => state.addAPpointements,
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
  const [isFetchingSlots, setIsFetchingSlots] = useState(false);
  const [activeServiceNote, setActiveServiceNote] = useState(null);
  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [clientLoyaltyInfo, setClientLoyaltyInfo] = useState(null);
  const [hasCheckedLoyalty, setHasCheckedLoyalty] = useState(false);
  const [checkedClientId, setCheckedClientId] = useState(null);

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const workers = useWorkersStore((state) => state.workers);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);
  const loyaltyConfig = userData?.loyaltyProgram;

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  useEffect(() => {
    if (userUid) {
      const unsubscribeUser = fetchTotalUser(userUid);
      fetchWorkers(userUid);
      return unsubscribeUser;
    }
  }, [userUid, fetchTotalUser, fetchWorkers]);

  // Fetch booked slots
  useEffect(() => {
    if (userUid && value.date) {
      const fetchBooked = async () => {
        setIsFetchingSlots(true);
        try {
          const q = query(
            collection(db, "publicBookedSlots"),
            where("uid", "==", userUid),
            where("date", "==", value.date),
            limit(100)
          );
          const snapshot = await getDocs(q);
          const slots = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setBookedSlots(slots);
        } catch (err) {
          console.error("Failed to fetch booked slots:", err);
        } finally {
          setIsFetchingSlots(false);
        }
      };
      fetchBooked();
    }
  }, [userUid, value.date]);

  // Handle Note Overlay Scroll Lock
  useEffect(() => {
    const outerModal = document.querySelector('.modal-outer-container');
    if (showNoteOverlay) {
      document.body.style.overflow = 'hidden';
      if (outerModal) outerModal.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
      if (outerModal) outerModal.style.overflow = 'auto';
    }
    return () => { 
      document.body.style.overflow = 'unset';
      if (outerModal) outerModal.style.overflow = 'auto';
    };
  }, [showNoteOverlay]);

  const toggleService = (srv) => {
    setSelectedServices(prev => {
      const exists = prev.find(s => s.id === srv.id);
      if (exists) {
        const { [srv.id]: _, ...rest } = workerSelections;
        setWorkerSelections(rest);
        return prev.filter(s => s.id !== srv.id);
      }
      if (srv.note && srv.note.trim()) {
        setActiveServiceNote(srv.note);
        setShowNoteOverlay(true);
      }
      return [...prev, srv];
    });
  };

  const getWorkerBusyWindows = (booked) => {
    if (!booked) return {};
    const baseDateStr = "1970-01-01";
    const bookedStart = new Date(`${baseDateStr}T${padTime(booked.time)}:00`);
    const workerWindows = {};

    if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
      const timelines = getServiceTimeline(bookedStart, booked.services);
      let hasPerServiceWorker = false;

      timelines.forEach((slot) => {
        if (!slot.workerId) return;
        hasPerServiceWorker = true;
        if (!workerWindows[slot.workerId]) workerWindows[slot.workerId] = [];
        const currentService = services.find((s) => s.id === slot.id);
        const rest = Number(currentService?.restDuration || 0);
        workerWindows[slot.workerId].push({
          start: slot.start,
          end: new Date(slot.end.getTime() + rest * 60000),
        });
      });

      if (hasPerServiceWorker) return workerWindows;

      const fallbackEnd = timelines.reduce((maxEnd, slot) => {
        const currentService = services.find((s) => s.id === slot.id);
        const rest = Number(currentService?.restDuration || 0);
        const effectiveEnd = new Date(slot.end.getTime() + rest * 60000);
        return effectiveEnd > maxEnd ? effectiveEnd : maxEnd;
      }, bookedStart);
      (booked.workerIds || []).filter(Boolean).forEach((workerId) => {
        if (!workerWindows[workerId]) workerWindows[workerId] = [];
        workerWindows[workerId].push({ start: bookedStart, end: fallbackEnd });
      });
      return workerWindows;
    }

    const currentService = services.find((s) => s.id === booked.serviceId);
    const rest = Number(currentService?.restDuration || 0);
    const bookedEnd = new Date(
      bookedStart.getTime() + (Number(booked.duration || 30) * 60000) + rest * 60000
    );
    [...new Set([...(booked.workerIds || []), booked.workerId].filter(Boolean))].forEach((workerId) => {
      if (!workerWindows[workerId]) workerWindows[workerId] = [];
      workerWindows[workerId].push({ start: bookedStart, end: bookedEnd });
    });
    return workerWindows;
  };

  const getWorkersForService = (serviceId) => {
    if (!workers || workers.length === 0) return [];
    let filtered = workers.filter((w) => w.isActive && w.specializations?.includes(serviceId));
    if (value.date) {
      const [year, month, day] = value.date.split("-");
      const d = new Date(year, month - 1, day);
      const dayName = d.toLocaleDateString("en-US", { weekday: "long" });
      filtered = filtered.filter((w) => w.workingDays?.[dayName]);
    }

    if (value.date && value.time && bookedSlots.length > 0) {
      const baseDateStr = "1970-01-01";
      const targetStart = new Date(`${baseDateStr}T${padTime(value.time)}:00`);
      const sequenceTimeline = getServiceTimeline(targetStart, selectedServices);
      const targetSlot = sequenceTimeline.find((slot) => slot.id === serviceId);
      if (!targetSlot) return [];

      filtered = filtered.filter((worker) => {
        const isBusy = bookedSlots.some((booked) => {
          if (booked.status === "cancelled") return false;
          const busyWindows = getWorkerBusyWindows(booked)[worker.id] || [];
          return busyWindows.some(
            (window) => targetSlot.start < window.end && targetSlot.end > window.start
          );
        });
        const isSelectedElsewhere = Object.entries(workerSelections).some(
          ([srvId, selectedId]) => srvId !== serviceId && selectedId === worker.id
        );
        return !isBusy && !isSelectedElsewhere;
      });
    }

    return filtered;
  };

  const availableSlots = useMemo(() => {
    if (!value.date || !userData?.workingHours || selectedServices.length === 0) return [];
    const [year, month, day] = value.date.split('-');
    const safeLocalDate = new Date(year, month - 1, day);
    const dayName = safeLocalDate.toLocaleDateString('en-US', { weekday: 'long' });

    const dayCapacities = {};
    services.forEach(s => {
      dayCapacities[s.id] = (s.capacityByDay && s.capacityByDay[dayName] !== undefined) 
        ? s.capacityByDay[dayName] 
        : (s.capacity ?? 1);
    });

    return getAvailableSlotsForMultiService(
      safeLocalDate,
      userData.workingHours,
      userData.holidays || [],
      bookedSlots,
      selectedServices,
      dayCapacities,
      userData.slotInterval || 30,
      userData.useFixedInterval ?? true,
      userData.capacity ?? 1,
      workers,
      Object.fromEntries(services.map(s => [s.id, s])),
      userData.useWorkerFilter ?? false
    );
  }, [value.date, userData, bookedSlots, selectedServices, services, workers]);

  const checkClientByPhone = async () => {
    if (!value.number || value.number.length < 8) return;
    try {
      setIsCheckingPhone(true);
      setClientLoyaltyInfo(null);
      setHasCheckedLoyalty(true);
      setCheckedClientId(null);
      
      const clientId = await clientsService.findClientByPhone(userUid, value.number);
      
      let clientData = null;
      if (clientId) {
        setCheckedClientId(clientId);
        const clientDoc = await getDoc(doc(db, "clients", clientId));
        if (clientDoc.exists()) {
          clientData = clientDoc.data();
          setvalue(prev => ({
            ...prev,
            name: clientData.name || prev.name,
            email: clientData.email || prev.email,
          }));
          showToast(t('modal.clientVerified'), "success");
        } else {
          showToast(t('modal.newClient'), "info");
        }
      } else {
        showToast(t('modal.newClient'), "info");
      }

      if (loyaltyConfig?.enabled) {
        const targetCore = clientsService.getPhoneCore(value.number);
        console.log("=== START LOYALTY CHECK ===");
        console.log("1. Target Phone Core:", targetCore);
        console.log("2. Found Client ID from DB:", clientId);
        console.log("3. Loyalty Config Enabled:", loyaltyConfig.enabled, "Tiers:", loyaltyConfig.tiers);
        
        // Fetch ALL appointments for this provider and filter manually
        const q = query(
          collection(db, "appoinetments"),
          where("uid", "==", userUid)
        );
        const appSnapshot = await getDocs(q);
        console.log("4. Total appointments found for provider:", appSnapshot.size);
        
        const uniqueAppIds = new Set();
        appSnapshot.forEach(doc => {
          const data = doc.data();
          
          // Debugging log for each appointment that matches the phone or client ID
          const appClientId = data.clientId;
          const appNumber = data.number;
          const appCore = appNumber ? clientsService.getPhoneCore(appNumber) : null;
          
          const isClientMatch = clientId && appClientId === clientId;
          const isPhoneMatch = appCore === targetCore;
          
          if (isClientMatch || isPhoneMatch) {
            console.log(`   -> Found matching appointment! ID: ${doc.id}, Status: ${data.status}, Date: ${data.date}`);
            
            // Allow confirmed OR completed
            if (data.status === "confirmed" || data.status === "completed") {
              uniqueAppIds.add(doc.id);
            } else {
              console.log(`      * Ignored because status is '${data.status}' (only confirmed counts)`);
            }
          }
        });

        if (clientData) {
          (clientData.appointments || []).forEach(app => {
            if (app.status === 'confirmed' || app.status === 'completed') {
              const idToUse = app.id || app.createdAt || Math.random().toString();
              if (!uniqueAppIds.has(idToUse)) {
                 console.log(`   -> Found additional confirmed appointment in client internal history! Date: ${app.date}`);
                 uniqueAppIds.add(idToUse);
              }
            }
          });
        }

        const confirmedCount = uniqueAppIds.size;
        console.log("5. Total Valid Confirmed Appointments:", confirmedCount);
        
        const sortedTiers = [...(loyaltyConfig.tiers || [])]
          .sort((a, b) => Number(b.requiredBookings || 0) - Number(a.requiredBookings || 0));
        
        const applicableTier = sortedTiers.find(tier => confirmedCount >= Number(tier.requiredBookings || 0));
        console.log("6. Applicable Tier Found:", applicableTier ? applicableTier.name : "None");
        
        if (applicableTier) {
          setClientLoyaltyInfo({
            tierName: applicableTier.name,
            discount: applicableTier.discountPercentage || 0,
            count: confirmedCount
          });
        }
        console.log("=== END LOYALTY CHECK ===");
      } else {
        console.log("Loyalty Program is DISABLED or missing config:", loyaltyConfig);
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

  const submit = async () => {
    if (userData?.useWorkerFilter && workers.length > 0) {
      const missingWorker = selectedServices.some((s) => !workerSelections[s.id]);
      if (missingWorker) {
        showToast(
          i18n.language?.startsWith("ar")
            ? "يرجى اختيار عاملة لكل خدمة عند تفعيل فلتر الموظفات"
            : "Please select a worker for each service when worker filter is enabled",
          "error"
        );
        setStep(3);
        return;
      }
    }

    setIsLoading(true);
    try {
      const subtotal = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
      const discountAmount = clientLoyaltyInfo ? Math.round(subtotal * (clientLoyaltyInfo.discount / 100)) : 0;
      const finalPrice = subtotal - discountAmount;
      const totalDuration = calculateTotalDuration(selectedServices);

      const appointmentInfo = {
        ...value,
        uid: userUid,
        clientId: checkedClientId,
        services: selectedServices.map(s => ({
          id: s.id,
          name: s.name,
          name_ar: s.name_ar || s.name,
          price: s.price || 0,
          duration: s.duration || 30,
          allowParallel: !!s.allowParallel,
          workerId: workerSelections[s.id] || null
        })),
        serviceId: selectedServices[0].id,
        service: selectedServices.length > 1 ? `${selectedServices[0].name} +${selectedServices.length - 1}` : selectedServices[0].name,
        service_ar: selectedServices.length > 1 ? `${selectedServices[0].name_ar || selectedServices[0].name} +${selectedServices.length - 1}` : (selectedServices[0].name_ar || selectedServices[0].name),
        workerIds: [...new Set(Object.values(workerSelections).filter(Boolean))],
        price: finalPrice,
        subtotal: subtotal,
        discount: discountAmount,
        loyaltyTier: clientLoyaltyInfo?.tierName || null,
        duration: totalDuration,
        addedBy: userData?.displayName || t('sidebar.admin'),
      };

      await addAppointements(appointmentInfo, user, {
        type: "pending",
        title: t('notifications.newAppointment'),
        clientName: value.name,
        amount: finalPrice,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        icon: "👤",
        uid: userUid,
      }, services);

      setIsSuccess(true);
      showToast(t('appointments.bookingSuccess'), "success");
      setTimeout(() => {
        toggle();
        setIsSuccess(false);
      }, 2000);
    } catch (error) {
      console.error("Booking error:", error);
      showToast(t('reports.error'), "error");
    } finally {
      setIsLoading(false);
    }
  };

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar-SA' : 'en-US', {
        calendar: 'islamic-umalqura',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch { return ""; }
  };

  return (
    <>
      <div className="fixed inset-0 bg-[#0f172a]/40 backdrop-blur-xl z-[9999] overflow-y-auto py-4 sm:py-8 px-4 flex justify-center modal-outer-container">
        <div className="bg-white w-full max-w-xl rounded-[2.5rem] shadow-2xl flex flex-col border-2 border-slate-200/60 h-fit my-auto relative overflow-hidden">
          
          {/* Header */}
          <div className="bg-[#1a2235] p-6 sm:p-8 text-white relative shrink-0">
            <button onClick={toggle} className="absolute left-4 sm:left-6 top-4 sm:top-6 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all active:scale-90">
              <Plus size={24} className="rotate-45" />
            </button>
            
            <div className="flex items-center gap-4 mb-6 mt-4 sm:mt-0">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                <Calendar size={28} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">{t('modal.newAppointment')}</h2>
                <p className="text-slate-400 text-xs sm:text-sm font-medium">{t('modal.newAppointmentDesc')}</p>
              </div>
            </div>

            {/* Stepper */}
            {!isSuccess && (
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4].map((i) => (
                  <React.Fragment key={i}>
                    <div className={`h-1.5 rounded-full transition-all duration-500 ${step >= i ? 'bg-blue-600 w-10 sm:w-12' : 'bg-slate-700 w-3 sm:w-4'}`} />
                    {i < 4 && <div className="w-1 h-1 rounded-full bg-slate-700" />}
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
              <h3 className="text-3xl font-black text-slate-900 mb-2">{t('appointments.bookingSuccess')}</h3>
              <p className="text-slate-500 font-bold">{t('appointments.bookingSuccessDesc')}</p>
            </div>
          ) : (
            <div className="p-6 sm:p-8">
              {/* Step 1: Services */}
              {step === 1 && (
                <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-black text-slate-800">{t('services.selectService')}</h3>
                    <span className="text-[10px] sm:text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1 rounded-full">
                      {t('services.selectedCount', { count: selectedServices.length })}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {serviceFiltred.map((srv) => {
                      const isSelected = selectedServices.some(s => s.id === srv.id);
                      const selectedIndex = selectedServices.findIndex(s => s.id === srv.id);
                      return (
                        <button key={srv.id} onClick={() => toggleService(srv)} className={`group relative flex items-center justify-between p-4 sm:p-5 rounded-3xl border-2 transition-all duration-300 ${isSelected ? "bg-blue-600 border-blue-600 text-white shadow-xl shadow-blue-200 -translate-y-1" : "bg-white border-slate-100 text-slate-600 hover:border-blue-200"}`}>
                          <div className="flex items-center gap-3 sm:gap-4">
                            <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center transition-colors font-bold ${isSelected ? "bg-white/20" : "bg-slate-50 group-hover:bg-blue-50"}`}>
                              {isSelected ? (
                                selectedServices.length > 1 ? (selectedIndex + 1) : <Check size={20} />
                              ) : <Plus size={20} />}
                            </div>
                            <div className="text-right">
                              <p className={`font-black text-xs sm:text-sm ${isSelected ? "text-white" : "text-slate-900"}`}>
                                {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                              </p>
                              <p className={`text-[10px] sm:text-[11px] font-bold ${isSelected ? "text-blue-100" : "text-slate-400"}`}>
                                {srv.duration} {t('common.minutes')}
                              </p>
                            </div>
                          </div>
                          <div className={`text-xs sm:text-sm font-black ${isSelected ? "text-white" : "text-blue-600"}`}>
                            {formatMoney(srv.price, userData?.currency, i18n.language)}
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
                      <Calendar className="text-blue-600" size={20} />
                      {t('modal.date')}
                    </h3>
                    <div className="relative group">
                        <input type="date" min={new Date().toISOString().split('T')[0]} className="w-full h-14 sm:h-16 bg-white border-2 border-slate-100 rounded-2xl px-12 font-black text-slate-900 focus:border-blue-500 outline-none transition-all appearance-none" onChange={(e) => setvalue({ ...value, date: e.target.value })} value={value.date} />
                        <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors" size={20} />
                      </div>
                    {value.date && (
                      <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 flex items-center justify-between">
                        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{t('common.hijriDate')}</span>
                        <span className="text-xs font-black text-slate-700">{getHijriDate(value.date)}</span>
                      </div>
                    )}
                  </div>

                  {value.date && (
                    <div className="space-y-4">
                      <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
                        <Clock className="text-blue-600" size={20} />
                        {t('modal.time')}
                      </h3>
                      {isFetchingSlots ? (
                        <div className="flex flex-col items-center py-12 gap-3">
                          <div className="w-10 h-10 border-4 border-blue-600/20 border-t-blue-600 rounded-full animate-spin" />
                          <p className="text-xs font-bold text-slate-400">{t('common.loading')}</p>
                        </div>
                      ) : availableSlots.length === 0 ? (
                        <div className="p-8 bg-slate-50 rounded-3xl text-center border-2 border-dashed border-slate-200">
                          <Clock size={32} className="text-slate-300 mx-auto mb-2" />
                          <p className="text-sm font-bold text-slate-400">{t('modal.noSlotsMsg')}</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                          {availableSlots.map((slot) => (
                            <button key={slot} onClick={() => setvalue({ ...value, time: slot })} className={`h-10 sm:h-12 rounded-xl font-black text-xs transition-all ${value.time === slot ? "bg-blue-600 text-white shadow-lg shadow-blue-200" : "bg-white border-2 border-slate-100 text-slate-600 hover:border-blue-200"}`}>
                              {slot}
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
                  <h3 className="text-lg font-black text-slate-800">{t('workers.selectWorker')}</h3>
                  {selectedServices.map((srv) => {
                    const available = getWorkersForService(srv.id);
                    const selectedId = workerSelections[srv.id] || null;
                    return (
                      <div key={srv.id} className="p-4 sm:p-6 bg-white rounded-3xl border-2 border-slate-100 space-y-4">
                        <div className="flex items-center gap-3">
                          <div className="w-1.5 h-6 bg-blue-600 rounded-full" />
                          <p className="font-black text-sm sm:text-base text-slate-900">{i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {!userData?.useWorkerFilter && (
                          <button onClick={() => setWorkerSelections(prev => ({ ...prev, [srv.id]: null }))} className={`p-3 sm:p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${!selectedId ? "bg-blue-50 border-blue-600 text-blue-600" : "bg-slate-50 border-transparent text-slate-500 hover:bg-slate-100"}`}>
                            <User size={18} />
                            <span className="text-[10px] font-black">{t('workers.anyAvailable')}</span>
                          </button>
                          )}
                          {available.map(w => (
                            <button key={w.id} onClick={() => setWorkerSelections(prev => ({ ...prev, [srv.id]: w.id }))} className={`p-3 sm:p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${selectedId === w.id ? "bg-blue-50 border-blue-600 text-blue-600" : "bg-slate-50 border-transparent text-slate-500 hover:bg-slate-100"}`}>
                              <User size={18} />
                              <span className="text-[10px] font-black text-center">{i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)}</span>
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
                    <h3 className="text-lg font-black text-slate-800">{t('modal.clientDetails')}</h3>
                    <div className="grid grid-cols-1 gap-4">
                      <div className="relative group">
                        <input type="tel" placeholder={t('modal.phonePlaceholder')} className="w-full h-14 sm:h-16 bg-white border-2 border-slate-100 rounded-2xl px-12 font-black text-slate-900 focus:border-blue-500 outline-none transition-all" value={value.number} onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "");
                          setvalue({ ...value, number: val });
                          setClientLoyaltyInfo(null);
                          setHasCheckedLoyalty(false);
                          setCheckedClientId(null);
                        }} />
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors" size={20} />
                      </div>
                      <div className="relative group">
                        <input type="text" placeholder={t('modal.fullNamePlaceholder')} className="w-full h-14 sm:h-16 bg-white border-2 border-slate-100 rounded-2xl px-12 font-black text-slate-900 focus:border-blue-500 outline-none transition-all" value={value.name} onChange={(e) => setvalue({ ...value, name: e.target.value })} />
                        <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors" size={20} />
                      </div>

                      {/* Loyalty Display */}
                      {hasCheckedLoyalty && (
                        clientLoyaltyInfo ? (
                          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center gap-3 animate-in fade-in zoom-in duration-300">
                            <div className="w-10 h-10 rounded-xl bg-white text-emerald-600 flex items-center justify-center shadow-sm shrink-0"><Gift size={20} /></div>
                            <div className="flex-1">
                              <h4 className="font-black text-emerald-900 text-xs flex items-center gap-1">{clientLoyaltyInfo.tierName}<Star size={10} className="fill-emerald-600" /></h4>
                              <p className="text-[10px] font-bold text-emerald-700/70">
                                {t('modal.loyaltyApplied', { discount: clientLoyaltyInfo.discount, count: clientLoyaltyInfo.count })}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3 animate-in fade-in zoom-in duration-300">
                            <div className="w-10 h-10 rounded-xl bg-white text-slate-400 flex items-center justify-center shadow-sm shrink-0"><Info size={20} /></div>
                            <div className="flex-1">
                              <h4 className="font-black text-slate-900 text-xs">{t('modal.noDiscount')}</h4>
                              <p className="text-[10px] font-bold text-slate-500">{t('modal.noDiscountDesc')}</p>
                            </div>
                          </div>
                        )
                      )}

                      {/* Summary */}
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center gap-2 px-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                          <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('services.servicesSelected')}</h3>
                        </div>
                        <div className="space-y-2">
                          {selectedServices.map((srv) => (
                            <div key={srv.id} className="flex items-center justify-between p-3 bg-slate-50/50 rounded-xl border border-slate-100">
                              <div className="flex items-center gap-3">
                                <div className="w-2 h-2 rounded-full bg-blue-400" />
                                <span className="text-xs font-bold text-slate-700">{i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}</span>
                              </div>
                              <div className="flex items-center gap-1 font-black text-blue-600">
                                <span className="text-[9px]">{userData?.currency || "SAR"}</span>
                                <span className="text-xs">{srv.price}</span>
                              </div>
                            </div>
                          ))}
                          
                          <div className="mt-4 p-4 bg-[#1a2235] rounded-2xl text-white shadow-lg">
                            <div className="flex justify-between items-center mb-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{t('modal.subtotal')}</span>
                              <span className="text-xs font-bold">{selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0)} {userData?.currency || "SAR"}</span>
                            </div>
                            {clientLoyaltyInfo && (
                              <div className="flex justify-between items-center mb-1 text-emerald-400">
                                <span className="text-[10px] font-bold uppercase tracking-wider">{t('modal.discount')} ({clientLoyaltyInfo.discount}%)</span>
                                <span className="text-xs font-bold">-{Math.round(selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0) * (clientLoyaltyInfo.discount / 100))} {userData?.currency || "SAR"}</span>
                              </div>
                            )}
                            <div className="h-px bg-white/10 my-2" />
                            <div className="flex justify-between items-center">
                              <span className="text-xs font-black uppercase tracking-wider">{t('modal.totalAmount')}</span>
                              <span className="text-lg font-black text-blue-400">
                                {(() => {
                                  const total = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
                                  const discount = clientLoyaltyInfo ? (total * (clientLoyaltyInfo.discount / 100)) : 0;
                                  return Math.round(total - discount);
                                })()} {userData?.currency || "SAR"}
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
              <button onClick={handleBackStep} className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-all active:scale-90"><ChevronLeft size={28} strokeWidth={3} /></button>
            ) : <div className="w-12 sm:w-14" />}

            {step === 4 && !hasCheckedLoyalty ? (
              <button onClick={checkClientByPhone} disabled={isCheckingPhone || !value.number || value.number.length < 8} className="flex-1 h-12 sm:h-14 bg-emerald-600 text-white rounded-2xl font-black text-sm sm:text-base shadow-lg shadow-emerald-100 hover:bg-emerald-700 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 disabled:translate-y-0 transition-all flex items-center justify-center gap-2">
                {isCheckingPhone ? <div className="w-5 h-5 sm:w-6 sm:h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" /> : <>{t('modal.checkClientLoyalty')}<Search size={18} strokeWidth={3} /></>}
              </button>
            ) : (
              <button onClick={step === 4 ? submit : handleNextStep} disabled={isLoading || (step === 1 && selectedServices.length === 0) || (step === 2 && (!value.date || !value.time)) || (step === 4 && (!value.name || !value.number))} className="flex-1 h-12 sm:h-14 bg-blue-600 text-white rounded-2xl font-black text-sm sm:text-base shadow-lg shadow-blue-100 hover:bg-blue-700 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 disabled:translate-y-0 transition-all flex items-center justify-center gap-2">
                {isLoading ? <div className="w-5 h-5 sm:w-6 sm:h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" /> : <>{step === 4 ? t('modal.confirmBooking') : t('common.next')}{step === 4 ? <Check size={18} strokeWidth={3} /> : <ChevronRight size={18} strokeWidth={3} />}</>}
              </button>
            )}
          </div>
        )}
      </div>
    </div>

    {/* Note Overlay - Using Portal for true full screen and independent position */}
    {showNoteOverlay && activeServiceNote && createPortal(
      <div className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-xl z-[100001] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
        <div className="bg-white w-full max-w-lg rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl animate-in zoom-in duration-300 border-2 border-white/20 overflow-hidden relative">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-amber-50 text-amber-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mb-6 sm:mb-8 mx-auto shadow-inner"><FileText size={32} /></div>
          <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mb-4 text-center">{t('modal.noteTitle', 'ملاحظة الخدمة')}</h3>
          <div className="max-h-[40vh] sm:max-h-[50vh] overflow-y-auto custom-scrollbar mb-8 sm:mb-10 text-center">
            <p className="text-slate-600 font-bold text-base sm:text-lg leading-relaxed px-2 sm:px-4">{activeServiceNote}</p>
          </div>
          <button onClick={() => setShowNoteOverlay(false)} className="w-full h-14 sm:h-16 bg-blue-600 text-white rounded-2xl sm:rounded-[1.5rem] font-black text-lg sm:text-xl hover:bg-blue-700 transition-all active:scale-[0.98] shadow-xl shadow-blue-500/20">
            {t('modal.understood', 'فهمت')}
          </button>
        </div>
      </div>,
      document.body
    )}
  </>
  );
};

export default Modul;
