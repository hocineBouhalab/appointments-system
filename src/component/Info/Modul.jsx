import React, { useEffect, useMemo, useState } from "react";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import Swal from "sweetalert2";
import useAnalyticsStore from "../../store/analyticsStore";
import ProSelect from "../ui/ProSelect";
import { getCurrencySymbol } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const Modul = () => {
  const { t } = useTranslation();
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
  }, []);

  const uid = useAuthStore((state) => state.user);
  const [value, setvalue] = useState({
    date: "",
    service: "",
    name: "",
    email: "",
    number: "",
    price: "",
    time: "",
    serviceId: "",
    status: "pending",
  });

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currencySymbol = getCurrencySymbol(userData?.currency);
  const slotIntervalMinutes = 30;

  const toMinutes = (timeValue) => {
    const [h, m] = String(timeValue || "00:00")
      .split(":")
      .map(Number);
    return h * 60 + m;
  };

  const toTimeLabel = (minutes) => {
    const hours = Math.floor(minutes / 60)
      .toString()
      .padStart(2, "0");
    const mins = (minutes % 60).toString().padStart(2, "0");
    return `${hours}:${mins}`;
  };

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('en-u-ca-islamic-uma-nu-latn', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch (e) {
      return "";
    }
  };

  useEffect(() => {
    if (user) {
      const unsubscribe = fetchTotalUser(uid.uid);
      return unsubscribe;
    }
  }, [user]);

  const selectedDate = value.date || "";
  const selectedDayName = selectedDate
    ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-US", {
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
    if (!selectedDate || !selectedBusinessHours || isSelectedDateHoliday) {
      return [];
    }
    if (selectedBusinessHours.isClosed) return [];

    const start = toMinutes(selectedBusinessHours.start);
    const end = toMinutes(selectedBusinessHours.end);
    if (start >= end) return [];

    const now = new Date();
    const takenSlots = new Set(
      (data || [])
        .filter(
          (app) =>
            app.date === selectedDate &&
            (app.status === "pending" || app.status === "confirmed"),
        )
        .map((app) => app.time),
    );

    const slots = [];
    for (
      let minute = start;
      minute + slotIntervalMinutes <= end;
      minute += slotIntervalMinutes
    ) {
      const slot = toTimeLabel(minute);
      const slotDate = new Date(`${selectedDate}T${slot}`);
      const isPastSlot = slotDate <= now;
      const isTakenSlot = takenSlots.has(slot);
      if (!isPastSlot && !isTakenSlot) {
        slots.push(slot);
      }
    }
    return slots;
  }, [selectedDate, selectedBusinessHours, isSelectedDateHoliday, data]);

  const submit = async (e) => {
    e.preventDefault();

    const selectedDateTime = new Date(`${value.date}T${value.time}`);
    const now = new Date();

    if (selectedDateTime < now) {
      Swal.fire({
        icon: "error",
        title: t('modal.invalidTimeTitle'),
        text: t('modal.invalidTimeText'),
        confirmButtonColor: "#ef4444",
      });
      return;
    }

    if (userData?.holidays?.includes(value.date)) {
      Swal.fire({
        icon: "error",
        title: t('modal.holidayTitle'),
        text: t('modal.holidayText'),
        confirmButtonColor: "#ef4444",
      });
      return;
    }

    const dayOfWeek = selectedDateTime.toLocaleDateString("en-US", {
      weekday: "long",
    });
    const businessHours = userData?.workingHours?.[dayOfWeek];

    if (!businessHours || businessHours.isClosed) {
      Swal.fire({
        icon: "error",
        title: t('modal.closedTitle'),
        text: t('modal.closedText', { day: dayOfWeek }),
        confirmButtonColor: "#ef4444",
      });
      return;
    }

    const [startH, startM] = businessHours.start.split(":").map(Number);
    const [endH, endM] = businessHours.end.split(":").map(Number);
    const [selH, selM] = value.time.split(":").map(Number);

    const startTimeInMinutes = startH * 60 + startM;
    const endTimeInMinutes = endH * 60 + endM;
    const selectedTimeInMinutes = selH * 60 + selM;

    if (
      selectedTimeInMinutes < startTimeInMinutes ||
      selectedTimeInMinutes >= endTimeInMinutes
    ) {
      Swal.fire({
        icon: "error",
        title: t('modal.outsideHoursTitle'),
        text: t('modal.outsideHoursText', { day: dayOfWeek, start: businessHours.start, end: businessHours.end }),
        confirmButtonColor: "#ef4444",
      });
      return;
    }

    if (availableSlots.length > 0 && !availableSlots.includes(value.time)) {
      Swal.fire({
        icon: "warning",
        title: t('modal.unavailableSlotTitle'),
        text: t('modal.unavailableSlotText'),
        confirmButtonColor: "#f59e0b",
      });
      return;
    }

    const isTimeSlotTaken = data.some((app) => {
      return (
        app.date === value.date &&
        app.time === value.time &&
        (app.status === "pending" || app.status === "confirmed")
      );
    });

    if (isTimeSlotTaken) {
      Swal.fire({
        icon: "warning",
        title: t('modal.conflictTitle'),
        text: t('modal.conflictText'),
        confirmButtonColor: "#f59e0b",
      });
      return;
    }

    if (value) {
      await addAppointements({ ...value, uid: uid?.uid }, uid, {
        type: "pending",
        title: t('notifications.newAppointment'),
        clientName: value.name,
        amount: value.price,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        icon: "👤",
        uid: uid?.uid,
      });

      setvalue({
        date: "",
        service: "",
        name: "",
        email: "",
        number: "",
        price: "",
        time: "",
        serviceId: "",
        status: "pending",
      });
    }
    toggle();
  };

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-md z-9999 flex items-center justify-center p-4"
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

            <div className="grid grid-cols-2 gap-4">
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
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('modal.emailOptional')}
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
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t('modal.serviceType')}
              </label>
              <ProSelect
                options={serviceFiltred.map((service) => ({
                  label: service.name.charAt(0).toUpperCase() + service.name.slice(1),
                  value: service.id,
                }))}
                value={value.serviceId}
                placeholder={t('modal.selectService')}
                onChange={(serviceId) => {
                  const serviceName = services.find((service) => service.id === serviceId);
                  setvalue({
                    ...value,
                    serviceId,
                    service: serviceName?.name,
                    price: serviceName?.price || "",
                  });
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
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
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  {t('modal.time')}
                </label>
                <input
                  type="time"
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-sm"
                  required
                  step={slotIntervalMinutes * 60}
                  onChange={(e) => setvalue({ ...value, time: e.target.value })}
                />
                {value.date && (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {t('modal.agendaFor')} {selectedDayName || "selected day"}{" "}
                    {selectedBusinessHours?.isClosed
                      ? `(${t('common.closed')})`
                      : selectedBusinessHours
                        ? `(${selectedBusinessHours.start} - ${selectedBusinessHours.end})`
                        : ""}
                  </p>
                )}
              </div>
            </div>

            {value.date && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    {t('modal.availableSlots')}
                  </p>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    {availableSlots.length} {t('modal.slots')}
                  </span>
                </div>

                {isSelectedDateHoliday ? (
                  <p className="text-xs font-semibold text-rose-600">
                    {t('modal.holidayMsg')}
                  </p>
                ) : selectedBusinessHours?.isClosed ? (
                  <p className="text-xs font-semibold text-rose-600">
                    {t('modal.closedMsg')}
                  </p>
                ) : availableSlots.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    {t('modal.noSlotsMsg')}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setvalue({ ...value, time: slot })}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          value.time === slot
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

            {value.serviceId && (
              <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex justify-between items-center">
                <span className="text-sm font-semibold text-blue-900">{t('modal.servicePrice')}</span>
                <span className="text-lg font-bold text-blue-600">{currencySymbol}{value.price || 0}</span>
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
              className="flex-[2] px-4 py-3 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95"
            >
              {t('modal.bookAppointment')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Modul;
