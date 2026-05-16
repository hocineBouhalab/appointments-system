import React, { useEffect, useMemo, useState } from "react";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import useAnalyticsStore from "../../store/analyticsStore";
import ProSelect from "../ui/ProSelect";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { getAvailableSlotsForMultiService, calculateTotalDuration, getServiceTimeline, padTime } from "../../services/timeUtils";
import { FileText, Check, Plus, Trash2, User } from "lucide-react";
import { collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "../../firebase";
import useWorkersStore from "../../store/workersStore";

const Modul = () => {
  const { t, i18n } = useTranslation();
  const { showToast } = useUiStore();
  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const serviceFiltred = services.filter((sr) => sr.isActive === true);
  const data = useAppointmentsStore((state) => state.Appointments);

  const user = useAuthStore((state) => state.user);

  const toggle = useAppointmentsStore((state) => state.togglemodul);
  const addAppointements = useAppointmentsStore(
    (state) => state.addAPpointements,
  );
  useEffect(() => {
    fetchService();
  }, [fetchService]);

  const userUid = useAuthStore((state) => state.user?.uid);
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

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const workers = useWorkersStore((state) => state.workers);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      const locale = i18n.language === 'ar' ? 'ar-SA' : 'en-US';
      return new Intl.DateTimeFormat(locale, {
        calendar: 'islamic-umalqura',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch {
      return "";
    }
  };

  useEffect(() => {
    if (userUid) {
      const unsubscribeUser = fetchTotalUser(userUid);
      fetchWorkers(userUid);
      return unsubscribeUser;
    }
  }, [userUid, fetchTotalUser, fetchWorkers]);

  // Fetch booked slots from publicBookedSlots for 100% accuracy matching public link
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

  // Service Note logic for multiple services
  const latestServiceId = selectedServices[selectedServices.length - 1]?.id;
  useEffect(() => {
    if (latestServiceId) {
      const selectedService = services.find(s => s.id === latestServiceId);
      if (selectedService?.note && selectedService.note.trim()) {
        setActiveServiceNote(selectedService.note);
        setShowNoteOverlay(true);
      }
    }
  }, [latestServiceId, services]);

  const selectedDate = value.date || "";
  const selectedDayName = selectedDate
    ? new Date(selectedDate).toLocaleDateString("en-US", {
      weekday: "long",
    })
    : "";

  const selectedBusinessHours = selectedDayName
    ? userData?.workingHours?.[selectedDayName]
    : null;

  const isSelectedDateHoliday =
    selectedDate && Array.isArray(userData?.holidays)
      ? userData.holidays.includes(selectedDate)
      : false;

  const availableSlots = useMemo(() => {
    if (!selectedDate || !userData?.workingHours || selectedServices.length === 0) return [];

    const [year, month, day] = selectedDate.split('-');
    const safeLocalDate = new Date(year, month - 1, day);
    const dayName = safeLocalDate.toLocaleDateString('en-US', { weekday: 'long' });

    const dayCapacities = {};
    services.forEach(s => {
      if (s.capacityByDay && s.capacityByDay[dayName] !== undefined) {
        dayCapacities[s.id] = s.capacityByDay[dayName];
      } else {
        dayCapacities[s.id] = s.capacity ?? 1;
      }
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
      workers
    );
  }, [selectedDate, userData, bookedSlots, selectedServices, services, workers]);

  const toggleService = (srv) => {
    setSelectedServices(prev => {
      const exists = prev.find(s => s.id === srv.id);
      if (exists) return prev.filter(s => s.id !== srv.id);
      return [...prev, srv];
    });
  };

  const getWorkersForService = (serviceId) => {
    if (!workers || workers.length === 0) return [];
    let filtered = workers.filter(w => w.isActive && w.specializations?.includes(serviceId));
    if (selectedDate) {
      const d = new Date(selectedDate);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
      filtered = filtered.filter(w => w.workingDays?.[dayName]);
    }
    if (selectedDate && value.time && bookedSlots.length > 0) {
      const targetStart = new Date(`1970-01-01T${padTime(value.time)}:00`);
      const timeline = getServiceTimeline(targetStart, selectedServices);
      const targetSlot = timeline.find(s => s.id === serviceId);
      if (targetSlot) {
        filtered = filtered.filter(worker => {
          const isBusy = bookedSlots.some(booked => {
            if (booked.status === 'cancelled') return false;
            // Simplified busy check for internal use
            const appStart = new Date(`1970-01-01T${padTime(booked.time)}:00`);
            const appEnd = new Date(appStart.getTime() + (Number(booked.duration || 30) * 60000));
            return targetSlot.start < appEnd && targetSlot.end > appStart && (booked.workerIds?.includes(worker.id) || booked.workerId === worker.id);
          });

          // Also check if this worker is already selected for another overlapping service in this booking
          const isBusyInThisBooking = Object.entries(workerSelections).some(([srvId, selectedId]) => {
            if (srvId === serviceId || !selectedId) return false;
            if (selectedId !== worker.id) return false;
            
            const otherSlot = timeline.find(s => s.id === srvId);
            if (targetSlot && otherSlot) {
              return targetSlot.start < otherSlot.end && targetSlot.end > otherSlot.start;
            }
            return false;
          });

          return !isBusy && !isBusyInThisBooking;
        });
      }
    }
    return filtered;
  };

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const selectedDateTime = new Date(`${value.date}T${value.time}`);
      const now = new Date();

      if (selectedDateTime < now) {
        showToast(t('modal.invalidTimeText') || "Cannot pick a past time", "error");
        setIsLoading(false);
        return;
      }

      // 1. Basic checks for holiday and closed days
      if (isSelectedDateHoliday) {
        showToast(t('modal.holidayText') || "Business is closed on this holiday", "error");
        setIsLoading(false);
        return;
      }

      if (!selectedBusinessHours || selectedBusinessHours.isClosed) {
        showToast(t('modal.closedText', { day: selectedDayName }) || "Business is closed on this day", "error");
        setIsLoading(false);
        return;
      }

      // 2. Validate time selection
      if (!value.time) {
        showToast(t('modal.unavailableSlotText') || "Please select a time slot", "warning");
        setIsLoading(false);
        return;
      }

      if (availableSlots.length > 0 && !availableSlots.includes(value.time)) {
        showToast(t('modal.unavailableSlotText') || "Please select one of the available time slots", "warning");
        setIsLoading(false);
        return;
      }

      if (selectedServices.length === 0) {
        showToast(t('modal.serviceRequiredText') || "Please select at least one service", "warning");
        setIsLoading(false);
        return;
      }

      const totalPrice = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
      const totalDuration = calculateTotalDuration(selectedServices);

      const appointmentInfo = {
        ...value,
        uid: userUid,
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
        price: totalPrice,
        duration: totalDuration,
        addedBy: userData?.displayName || "Admin",
      };

      await addAppointements(appointmentInfo, user, {
        type: "pending",
        title: t('notifications.newAppointment'),
        clientName: value.name,
        amount: totalPrice,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        icon: "👤",
        uid: userUid,
      });

      setIsSuccess(true);
      showToast(t('appointments.bookingSuccess'), "success");

      setTimeout(() => {
        setvalue({
          date: "",
          name: "",
          email: "",
          number: "",
          time: "",
          note: "",
          status: "pending",
        });
        setSelectedServices([]);
        setWorkerSelections({});
        setIsSuccess(false);
        toggle();
      }, 2000);
    } catch {
      showToast(t('reports.error') || "Something went wrong", "error");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm sm:backdrop-blur-md z-9999 flex items-center justify-center p-4"
      data-aos="fade"
    >
      <div
        className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden transform transition-all max-h-[95vh] overflow-y-auto"
        data-aos="zoom-in"
        data-aos-delay="80"
      >
        <div className="bg-blue-600 p-6 text-white text-center relative">
          <button
            onClick={toggle}
            className="absolute right-4 top-4 text-white/80 hover:text-white transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <h2 className="text-2xl font-bold">{t('modal.newAppointment')}</h2>
          <p className="text-blue-100 text-sm mt-1">
            {t('modal.newAppointmentDesc')}
          </p>
        </div>

        <form className="p-6 space-y-4" onSubmit={submit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('modal.fullName')}
              </label>
              <input
                type="text"
                name="name"
                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm"
                placeholder={t('modal.fullNamePlaceholder')}
                required
                maxLength={40}
                onChange={(e) => {
                  setvalue({ ...value, name: e.target.value });
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('modal.phone')}
                </label>
                <input
                  type="number"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                  placeholder={t('modal.phonePlaceholder')}
                  required
                  onChange={(e) => setvalue({ ...value, number: e.target.value })}
                />
              </div>
              <div>
                <label className="flex items-center gap-1 text-sm font-semibold text-gray-700 mb-1.5">
                  {t('modal.email')}
                  <span className="text-[10px] font-normal text-gray-400">({t('modal.optional')})</span>
                </label>
                <input
                  type="email"
                  name="Email"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                  placeholder={t('modal.emailPlaceholder')}
                  maxLength={40}
                  onChange={(e) => setvalue({ ...value, email: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                {t('services.selectService')}
              </label>
              <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-2 bg-gray-50 rounded-xl border border-gray-100">
                {serviceFiltred.map((srv) => {
                  const isSelected = selectedServices.some(s => s.id === srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => toggleService(srv)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border flex items-center gap-2 ${
                        isSelected 
                        ? "bg-blue-600 border-blue-600 text-white shadow-md" 
                        : "bg-white border-gray-200 text-gray-600 hover:border-blue-300"
                      }`}
                    >
                      {isSelected ? <Check size={14} /> : <Plus size={14} />}
                      {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="relative">
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('modal.date')}
                </label>
                <input
                  type="date"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setvalue({ ...value, date: e.target.value })}
                />
                {value.date && (
                  <div className="mt-1.5 px-1">
                    <p className="text-[10px] font-medium text-blue-600 uppercase tracking-wider">
                      {t('common.hijriDate')}
                    </p>
                    <p className="text-xs font-semibold text-gray-600">
                      {getHijriDate(value.date)}
                    </p>
                  </div>
                )}
              </div>
              <div className="hidden">
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('modal.time')}
                </label>
                <input
                  type="time"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                  required
                  value={value.time}
                  onChange={(e) => setvalue({ ...value, time: e.target.value })}
                />
              </div>
            </div>

            {value.date && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    {t('modal.availableSlots')}
                  </p>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    {isFetchingSlots ? "..." : availableSlots.length} {t('modal.slots')}
                  </span>
                </div>

                {isSelectedDateHoliday ? (
                  <p className="text-xs font-semibold text-rose-600">{t('modal.holidayMsg')}</p>
                ) : selectedBusinessHours?.isClosed ? (
                  <p className="text-xs font-semibold text-rose-600">{t('modal.closedMsg')}</p>
                ) : isFetchingSlots ? (
                  <div className="py-4 flex justify-center"><div className="animate-spin h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full"></div></div>
                ) : availableSlots.length === 0 ? (
                  <p className="text-xs text-slate-500">{t('modal.noSlotsMsg')}</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setvalue({ ...value, time: slot })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${value.time === slot
                          ? "border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-200"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                          }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Worker Selection Section */}
            {value.time && selectedServices.length > 0 && workers.length > 0 && (
              <div className="space-y-3 pt-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-600">{t('workers.selectWorker')}</p>
                {selectedServices.map((srv) => {
                  const available = getWorkersForService(srv.id);
                  const selectedWorkerId = workerSelections[srv.id] || null;
                  return (
                    <div key={srv.id} className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm">
                      <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">
                        {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setWorkerSelections(prev => ({ ...prev, [srv.id]: null }))}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${!selectedWorkerId ? 'bg-violet-600 border-violet-600 text-white' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                        >
                          {t('workers.anyAvailable')}
                        </button>
                        {available.map(w => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => setWorkerSelections(prev => ({ ...prev, [srv.id]: w.id }))}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold border transition-all ${selectedWorkerId === w.id ? 'bg-violet-600 border-violet-600 text-white' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                          >
                            {i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {showNoteOverlay && activeServiceNote && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-3 animate-in fade-in zoom-in duration-200">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-amber-100 rounded-lg shrink-0">
                    <FileText size={16} className="text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-amber-900">{t('modal.noteTitle') || 'ملاحظة الخدمة'}</p>
                    <p className="mt-1 text-sm text-amber-800/80 leading-relaxed">{activeServiceNote}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNoteOverlay(false)}
                  className="w-full py-2.5 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 transition-all shadow-lg shadow-amber-200 active:scale-[0.98]"
                >
                  {t('modal.understood') || 'فهمت'}
                </button>
              </div>
            )}

            {selectedServices.length > 0 && (
              <div className="space-y-2">
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex justify-between items-center">
                  <span className="text-sm font-semibold text-blue-900">{t('modal.servicePrice')}</span>
                  <span className="text-lg font-bold text-blue-600">
                    {formatMoney(selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0), userData?.currency, i18n.language)}
                  </span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-500">{t('services.duration')}</span>
                  <span className="text-sm font-bold text-slate-700">
                    {calculateTotalDuration(selectedServices)} {t('common.minutes')}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 flex gap-3">
            <button
              type="button"
              onClick={toggle}
              className="flex-1 px-4 py-3 border border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50 transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-[2] px-4 py-3 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>{t('common.loading') || "Processing..."}</span>
                </>
              ) : t('modal.bookAppointment')}
            </button>
          </div>
        </form>

        {/* Success Overlay */}
        {isSuccess && (
          <div className="absolute inset-0 bg-white z-50 flex flex-col items-center justify-center p-6 animate-fade-in text-center">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4 animate-bounce">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-gray-800 mb-2">{t('appointments.bookingSuccess')}</h3>
            <p className="text-gray-500">
              {t('appointments.bookingSuccessDesc') || (i18n.language === 'ar' ? "تمت إضافة الموعد بنجاح" : "Appointment added successfully")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Modul;
