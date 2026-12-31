import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./dailyAppointments.css";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useWorkersStore from "../../store/workersStore";
import { formatMoney } from "../../services/currencyUtils";
import { getAppointmentServicesText } from "../../services/appointmentDisplayUtils";
import { clientsService } from "../../services/clientsService";
import { useTranslation } from "react-i18next";
import {
  HiOutlineCalendar,
  HiOutlineCheck,
  HiOutlineClock,
  HiOutlineMail,
  HiOutlinePhone,
  HiOutlineChatAlt2,
  HiOutlineX,
  HiDotsVertical,
} from "react-icons/hi";
import { MdOutlinePersonOutline } from "react-icons/md";
import { FaTag, FaWhatsapp } from "react-icons/fa";
import { IoCashOutline } from "react-icons/io5";
import { MdOutlineEdit } from "react-icons/md";

const CALENDAR_PIXELS_PER_HOUR = 64;
const UNASSIGNED_WORKER_ID = "__unassigned__";

const getDisplayServiceName = (serviceLike, isArabic = false) => {
  if (!serviceLike) return "";
  if (typeof serviceLike === "string") return serviceLike;
  if (typeof serviceLike === "object") {
    return isArabic
      ? serviceLike.nameAr || serviceLike.name_ar || serviceLike.name || ""
      : serviceLike.name || serviceLike.nameEn || serviceLike.name_en || serviceLike.nameAr || "";
  }
  return String(serviceLike);
};

const toMinutes = (time) => {
  const [hours, minutes] = String(time || "00:00").split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return Math.max(0, Math.min(24 * 60, hours * 60 + minutes));
};

const getAppointmentCalendarEvents = (appointments, isArabic) =>
  appointments.flatMap((appointment) => {
    const snapshotServices = appointment.publicSlot?.services;
    const services =
      Array.isArray(snapshotServices) && snapshotServices.length > 0
        ? snapshotServices
        : appointment.services || [];
    const hasOrderedSnapshot =
      Array.isArray(snapshotServices) && snapshotServices.length > 0;
    const appointmentStart = toMinutes(appointment.time);
    const appointmentDuration = Math.max(1, Number(appointment.duration) || 30);

    if (services.length === 0) {
      return [{
        id: `${appointment.id}-appointment`,
        appointment,
        workerId: appointment.workerId || UNASSIGNED_WORKER_ID,
        start: appointmentStart,
        duration: appointmentDuration,
        serviceName: getAppointmentServicesText(appointment, isArabic),
      }];
    }

    let currentStart = appointmentStart;
    let elapsed = 0;
    return services.flatMap((service, index) => {
      if (elapsed >= appointmentDuration) return [];
      const quantity = Math.max(1, Number(service.quantity) || 1);
      const serviceDuration = Math.max(1, Number(service.duration) || 30) * quantity;
      const duration = Math.max(
        1,
        Math.min(serviceDuration, appointmentDuration - elapsed),
      );
      const workerId =
        service.workerId ||
        (services.length === 1 ? appointment.workerId : null) ||
        UNASSIGNED_WORKER_ID;
      const entry = {
        id: `${appointment.id}-service-${index}`,
        appointment,
        workerId,
        start: currentStart,
        duration,
        serviceName: (() => {
          const relatedService = (appointment.services || []).find(
            (item) =>
              item.serviceId === service.serviceId ||
              item.serviceId === service.id,
          );
          return isArabic
            ? relatedService?.service?.nameAr ||
                service.nameAr ||
                service.serviceName ||
                service.name ||
                ""
            : relatedService?.service?.name ||
                service.serviceName ||
                service.name ||
                "";
        })(),
      };
      const restDuration = hasOrderedSnapshot
        ? Math.max(0, Number(service.restDuration) || 0)
        : 0;
      currentStart += duration + restDuration;
      elapsed += duration + restDuration;
      return [entry];
    });
  });

const layoutOverlappingEvents = (events) => {
  const sortedEvents = [...events].sort(
    (a, b) => a.start - b.start || b.duration - a.duration,
  );
  const positionedEvents = [];
  let cluster = [];
  let laneEnds = [];
  let clusterEnd = -1;

  const flushCluster = () => {
    const laneCount = laneEnds.length;
    positionedEvents.push(
      ...cluster.map((event) => ({ ...event, laneCount })),
    );
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  sortedEvents.forEach((event) => {
    if (cluster.length > 0 && event.start >= clusterEnd) flushCluster();

    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= event.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = event.start + event.duration;
    cluster.push({ ...event, lane });
    clusterEnd = Math.max(clusterEnd, event.start + event.duration);
  });

  if (cluster.length > 0) flushCluster();
  return positionedEvents;
};

const DailyAppointments = () => {
  const { t, i18n } = useTranslation();
  const data = useAppointmentsStore((state) => state.allDataForAnalytics);
  const trigger = useAppointmentsStore((state) => state.fetchAppoint);
  const user = useAuthStore((state) => state.user);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const workers = useWorkersStore((state) => state.workers);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);

  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [activeNote, setActiveNote] = useState("");
  const [activeCalendarActionsId, setActiveCalendarActionsId] = useState(null);

  const handleShowNote = (note) => {
    setActiveNote(note);
    setShowNoteOverlay(true);
  };

  // Use state for date to allow navigation
  const [selectedDate, setSelectedDate] = React.useState(new Date());
  const [viewMode, setViewMode] = useState("timeline");

  useEffect(() => {
    if (businessUid) {
      const unsub = trigger(businessUid);
      return () => unsub && unsub();
    }
  }, [businessUid, trigger]);

  useEffect(() => {
    if (workers.length === 0) return fetchWorkers();
  }, [workers.length, fetchWorkers]);

  const dateStr = selectedDate.toLocaleDateString("en-CA");

  const todaysAppointments =
    data?.filter((app) => {
      return (
        app.date === dateStr &&
        (app.status === "confirmed" || app.status === "pending")
      );
    }) || [];

  todaysAppointments.sort((a, b) => {
    return (a.time || "").localeCompare(b.time || "");
  });
  const confirmedAppointments = todaysAppointments.filter(
    (app) => app.status === "confirmed",
  );
  const pendingAppointments = todaysAppointments.filter(
    (app) => app.status === "pending",
  );
  const confirmedRevenue = confirmedAppointments.reduce(
    (sum, app) => sum + Number(app.price || 0),
    0,
  );
  const isArabic = i18n.language?.startsWith("ar");
  const dayName = selectedDate.toLocaleDateString("en-US", {
    weekday: "long",
  });
  const workingHours = userData?.workingHours?.[dayName];
  const workerColumns = [
    ...workers.map((worker) => ({
      id: worker.id,
      name: worker.name || worker.nameEn || worker.name_en || "",
      photo: worker.photo || worker.image || "",
    })),
    {
      id: UNASSIGNED_WORKER_ID,
      name: isArabic ? "غير محددة" : "Unassigned",
      photo: "",
    },
  ];
  const workerIds = new Set(workers.map((worker) => worker.id));
  const calendarEvents = getAppointmentCalendarEvents(
    todaysAppointments,
    isArabic,
  ).map((event) => ({
    ...event,
    workerId:
      event.workerId === UNASSIGNED_WORKER_ID || workerIds.has(event.workerId)
        ? event.workerId
        : UNASSIGNED_WORKER_ID,
  }));
  const scheduledStart =
    workingHours?.isOpen === false ? 9 * 60 : toMinutes(workingHours?.start || "09:00");
  const scheduledEnd =
    workingHours?.isOpen === false ? 17 * 60 : toMinutes(workingHours?.end || "17:00");
  const earliestAppointment = calendarEvents.reduce(
    (earliest, event) => Math.min(earliest, event.start),
    scheduledStart,
  );
  const latestAppointment = calendarEvents.reduce(
    (latest, event) => Math.max(latest, event.start + event.duration),
    scheduledEnd,
  );
  const calendarStartHour = Math.floor(earliestAppointment / 60);
  const calendarEndHour = Math.max(
    calendarStartHour + 1,
    Math.min(24, Math.ceil(latestAppointment / 60)),
  );
  const calendarStartMinutes = calendarStartHour * 60;
  const calendarHours = Array.from(
    { length: calendarEndHour - calendarStartHour },
    (_, index) => calendarStartHour + index,
  );
  const calendarHeight =
    calendarHours.length * CALENDAR_PIXELS_PER_HOUR;
  const eventsByWorker = Object.fromEntries(
    workerColumns.map((worker) => [
      worker.id,
      layoutOverlappingEvents(
        calendarEvents.filter((event) => event.workerId === worker.id),
      ),
    ]),
  );

  const confirmBtn = useAppointmentsStore((state) => state.confirmBtn);
  const cancelBtn = useAppointmentsStore((state) => state.cancelBtn);
  const openEditModal = useAppointmentsStore((state) => state.openEditModal);

  const handleStatusUpdate = async (app, action) => {
    if (action === "confirm") {
      await confirmBtn(app.id, app);
    } else {
      await cancelBtn(app.id, app);
    }
  };

  const changeDate = (days) => {
    const newDate = new Date(selectedDate);
    newDate.setDate(selectedDate.getDate() + days);
    setSelectedDate(newDate);
  };

  const goToToday = () => {
    setSelectedDate(new Date());
  };

  const formatCalendarTime = (minutes) => {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  };

  const renderCalendarEvent = (event) => {
    const appointment = event.appointment;
    const isPending = appointment.status === "pending";
    const clientName = appointment.clientName || appointment.name || "—";
    const serviceName = getDisplayServiceName(event.serviceName, isArabic);
    const top =
      ((event.start - calendarStartMinutes) / 60) *
      CALENDAR_PIXELS_PER_HOUR;
    const height = Math.max(
      30,
      (event.duration / 60) * CALENDAR_PIXELS_PER_HOUR,
    );

    return (
      <article
        key={event.id}
        className={`daily-calendar-event ${appointment.status} ${height < 52 ? "compact" : ""} ${activeCalendarActionsId === event.id ? "menu-open" : ""}`}
        aria-label={`${appointment.clientName || appointment.name || ""} ${appointment.status} ${event.serviceName || ""}`}
        style={{
          top: `${top}px`,
          height: `${height}px`,
          insetInlineStart: `${(event.lane / event.laneCount) * 100}%`,
          width: `${100 / event.laneCount}%`,
        }}
      >
        <div className="daily-calendar-event-time">
          {formatCalendarTime(event.start)}
          <span> · {event.duration} {isArabic ? "د" : "min"}</span>
          {(appointment.number || isPending) && (
            <button
              type="button"
              className="daily-calendar-event-menu-toggle"
              onClick={() =>
                setActiveCalendarActionsId((currentId) =>
                  currentId === event.id ? null : event.id,
                )
              }
              aria-label={isArabic ? "إجراءات الموعد" : "Appointment actions"}
              aria-expanded={activeCalendarActionsId === event.id}
            >
              <HiDotsVertical aria-hidden="true" />
            </button>
          )}
        </div>
        <strong
          className={`daily-calendar-event-client ${height < 52 ? "compact" : ""}`}
        >
          {clientName}
          {height < 52 && serviceName && (
            <span className="daily-calendar-event-service-inline">
              {" · "}{serviceName}
            </span>
          )}
        </strong>
        {height >= 52 && serviceName && (
          <span className="daily-calendar-event-service">
            {serviceName}
          </span>
        )}
        {height >= 52 && (
          <span className="daily-calendar-event-status">
            {t(`common.${appointment.status}`) !==
            `common.${appointment.status}`
              ? t(`common.${appointment.status}`)
              : appointment.status}
          </span>
        )}
        {activeCalendarActionsId === event.id && (
          <div className="daily-calendar-event-actions" role="group">
            {appointment.number && (
              <button
                type="button"
                onClick={() => {
                  handleWhatsApp(appointment);
                  setActiveCalendarActionsId(null);
                }}
                title={t("common.whatsappReminder")}
                aria-label={t("common.whatsappReminder")}
              >
                <FaWhatsapp aria-hidden="true" />
                <span>{t("common.whatsappReminder")}</span>
              </button>
            )}
            {isPending && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    openEditModal(appointment);
                    setActiveCalendarActionsId(null);
                  }}
                  title={t("common.edit", "Edit")}
                >
                  <MdOutlineEdit aria-hidden="true" />
                  <span>{t("common.edit", "Edit")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStatusUpdate(appointment, "confirm");
                    setActiveCalendarActionsId(null);
                  }}
                  title={t("common.confirm")}
                >
                  <HiOutlineCheck aria-hidden="true" />
                  <span>{t("common.confirm")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleStatusUpdate(appointment, "cancel");
                    setActiveCalendarActionsId(null);
                  }}
                  title={t("common.cancel")}
                >
                  <HiOutlineX aria-hidden="true" />
                  <span>{t("common.cancel")}</span>
                </button>
              </>
            )}
          </div>
        )}
      </article>
    );
  };

  const handleWhatsApp = (doc) => {
    const name = doc.name;
    const service = getAppointmentServicesText(doc, i18n.language === "ar");
    const date = doc.date;
    const time = doc.time;
    const status = doc.status || "pending";

    let worker = "";
    if (doc.services && doc.services.length > 0) {
      worker = doc.services
        .map((s) => s.workerName || s.worker?.name)
        .filter(Boolean)
        .join(" - ");
    }
    if (!worker) {
      worker = i18n.language === "ar" ? "غير محدد" : "Not specified";
    }

    let message = "";
    const canUseTemplates =
      userData?.socialMedia?.showWhatsappTemplates !== false &&
      userData?.whatsappTemplates?.enabled !== false;
    const customTemplate = canUseTemplates
      ? userData?.whatsappTemplates?.[status]
      : null;

    if (canUseTemplates && customTemplate && customTemplate.trim()) {
      message = customTemplate
        .replace(/{name}/g, name)
        .replace(/{service}/g, service)
        .replace(/{date}/g, date)
        .replace(/{time}/g, time)
        .replace(/{worker}/g, worker);
    } else {
      message = t(`notifications.whatsappMessages.${status}`, {
        name,
        service,
        date,
        time,
      });
    }

    const phone = clientsService.formatWhatsAppWithDefaultPrefix(doc.number);
    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phone}?text=${encodedMessage}`;
    window.open(whatsappUrl, "_blank");
  };

  return (
    <div className="daily-appointments-page section p-2 sm:p-6">
      <div className="daily-page-heading head mb-4 sm:mb-6 px-2 sm:px-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800 flex items-center gap-2">
            <HiOutlineCalendar className="text-blue-600" />
            {i18n.language === "ar" ? "المواعيد اليومية" : "Daily Appointments"}
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            {i18n.language === "ar"
              ? `${selectedDate.toLocaleDateString("ar-SA", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`
              : `${selectedDate.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`}
          </p>
        </div>

        <div className="daily-page-controls flex items-center gap-2 self-end sm:self-auto">
          <div className="daily-view-toggle" role="group" aria-label={i18n.language === "ar" ? "طريقة عرض المواعيد" : "Appointment view"}>
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`daily-view-button ${viewMode === "timeline" ? "active" : ""}`}
              aria-pressed={viewMode === "timeline"}
            >
              {i18n.language === "ar" ? "الخط الزمني" : "Timeline"}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`daily-view-button ${viewMode === "calendar" ? "active" : ""}`}
              aria-pressed={viewMode === "calendar"}
            >
              {i18n.language === "ar" ? "التقويم" : "Calendar"}
            </button>
          </div>
          <div className="flex items-center bg-white rounded-xl shadow-sm border border-slate-200 p-1">
            <button
              onClick={() => changeDate(-1)}
              className="p-2 hover:bg-slate-50 rounded-lg text-slate-600 transition-colors"
            >
              <svg
                className="w-5 h-5 rtl:rotate-180"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>
            <button
              onClick={goToToday}
              className="px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border-x border-slate-100"
            >
              {i18n.language === "ar" ? "اليوم" : "Today"}
            </button>
            <button
              onClick={() => changeDate(1)}
              className="p-2 hover:bg-slate-50 rounded-lg text-slate-600 transition-colors"
            >
              <svg
                className="w-5 h-5 rtl:rotate-180"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>

      <div className="daily-summary-grid">
        <article className="daily-summary-card">
          <span>{i18n.language === "ar" ? "إجمالي المواعيد" : "Total appointments"}</span>
          <strong>{todaysAppointments.length}</strong>
        </article>
        <article className="daily-summary-card">
          <span>{i18n.language === "ar" ? "مؤكدة" : "Confirmed"}</span>
          <strong>{confirmedAppointments.length}</strong>
        </article>
        <article className="daily-summary-card">
          <span>{i18n.language === "ar" ? "قيد الانتظار" : "Pending"}</span>
          <strong>{pendingAppointments.length}</strong>
        </article>
        <article className="daily-summary-card">
          <span>{i18n.language === "ar" ? "إيراد المؤكد" : "Confirmed revenue"}</span>
          <strong>{formatMoney(confirmedRevenue, userData?.currency, i18n.language)}</strong>
        </article>
      </div>

      <div className="timeline-container bg-white rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm border border-slate-100 min-h-[60vh] max-w-6xl mx-auto">
        {todaysAppointments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[40vh] text-center">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4 border-2 border-dashed border-slate-200">
              <HiOutlineCalendar className="text-slate-300 w-6 h-6 sm:w-8 sm:h-8" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-700">
              {i18n.language === "ar"
                ? "لا توجد مواعيد اليوم"
                : "No appointments today"}
            </h3>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">
              {i18n.language === "ar"
                ? "يمكنك أخذ قسط من الراحة!"
                : "You can take a break!"}
            </p>
          </div>
        ) : viewMode === "calendar" ? (
          <div className="daily-calendar-scroll" dir={isArabic ? "rtl" : "ltr"}>
            <div
              className="daily-calendar-grid"
              style={{
                gridTemplateColumns: `64px repeat(${workerColumns.length}, minmax(156px, 1fr))`,
                minWidth: `${64 + workerColumns.length * 156}px`,
              }}
            >
              <div className="daily-calendar-corner">
                {isArabic ? "الوقت" : "Time"}
              </div>
              {workerColumns.map((worker) => (
                <div className="daily-calendar-worker-heading" key={worker.id}>
                  {worker.photo ? (
                    <img src={worker.photo} alt="" />
                  ) : (
                    <span className="daily-calendar-worker-initial">
                      {(worker.name || "?").slice(0, 1)}
                    </span>
                  )}
                  <span title={worker.name}>{worker.name}</span>
                </div>
              ))}

              <div
                className="daily-calendar-time-axis"
                style={{ height: `${calendarHeight}px` }}
              >
                {calendarHours.map((hour) => (
                  <span
                    key={hour}
                    style={{
                      top: `${(hour - calendarStartHour) * CALENDAR_PIXELS_PER_HOUR + (hour === calendarStartHour ? 10 : 0)}px`,
                    }}
                  >
                    {formatCalendarTime(hour * 60)}
                  </span>
                ))}
              </div>
              {workerColumns.map((worker) => (
                <div
                  className="daily-calendar-column"
                  key={worker.id}
                  style={{ height: `${calendarHeight}px` }}
                  aria-label={worker.name}
                >
                  {eventsByWorker[worker.id].map(renderCalendarEvent)}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="timeline mt-2">
            {todaysAppointments.map((app, index) => {
              const isLast = index === todaysAppointments.length - 1;
              const isConfirmed = app.status === "confirmed";
              const isPending = app.status === "pending";

              return (
                <div
                  key={app.id || index}
                  className="flex relative timeline-item"
                >
                  {/* الوقت */}
                  <div className="w-14 sm:w-20 shrink-0 text-end pt-2 rtl:pl-2 sm:rtl:pl-3 ltr:pr-2 sm:ltr:pr-3">
                    <span className="text-sm font-bold text-slate-700">
                      {app.time}
                    </span>
                  </div>

                  {/* النقطة والخط العمودي */}
                  <div className="relative flex flex-col items-center shrink-0 w-3 sm:w-4">
                    <div
                      className={`w-3 h-3 sm:w-4 sm:h-4 rounded-full z-10 border-2 sm:border-[3px] border-white shadow-sm mt-3 shrink-0
                    ${isConfirmed ? "bg-emerald-500" : isPending ? "bg-amber-400" : "bg-rose-500"}`}
                    />
                    {!isLast && (
                      <div className="w-[2px] bg-slate-200 grow -mt-1"></div>
                    )}
                  </div>

                  {/* بطاقة الموعد */}
                  <div className="flex-1 pb-3 sm:pb-5 rtl:pr-2 sm:rtl:pr-4 ltr:pl-2 sm:ltr:pl-4">
                    <div
                      className={`appointment-card p-3 sm:p-4 rounded-2xl border transition-all hover:shadow-md
                    ${
                      isConfirmed
                        ? "bg-emerald-50/30 border-emerald-100 hover:border-emerald-200"
                        : isPending
                          ? "bg-amber-50/30 border-amber-100 hover:border-amber-200"
                          : "bg-rose-50/30 border-rose-100 hover:border-rose-200"
                    }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-2 sm:mb-3">
                        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                          <div
                            className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-bold shrink-0
                          ${isConfirmed ? "bg-emerald-100 text-emerald-700" : isPending ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}
                          >
                            <MdOutlinePersonOutline className="text-lg sm:text-xl" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-slate-800 text-sm sm:text-base flex items-center min-w-0">
                                {app.isGiftCard && (
                                  <span
                                    className="me-2 inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-amber-100 text-amber-600 text-[10px]"
                                    title={
                                      i18n.language?.startsWith("ar")
                                        ? "بطاقة إهداء"
                                        : "Gift Card"
                                    }
                                  >
                                    🎁
                                  </span>
                                )}
                                <span className="truncate">{app.name}</span>
                              </h4>
                              {app.customerNote && (
                                <button
                                  onClick={() =>
                                    handleShowNote(app.customerNote)
                                  }
                                  className="w-6 h-6 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center hover:bg-amber-100 transition-all shadow-sm border border-amber-100 animate-pulse"
                                  title={t("settings.viewCustomerNote")}
                                >
                                  <HiOutlineChatAlt2 size={14} />
                                </button>
                              )}
                            </div>
                            <span
                              className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full inline-block mt-0.5
                            ${isConfirmed ? "bg-emerald-100 text-emerald-700" : isPending ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"}`}
                            >
                              {t(`common.${app.status}`) !==
                              `common.${app.status}`
                                ? t(`common.${app.status}`)
                                : app.status}
                            </span>
                          </div>
                        </div>
                        <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2">
                          {app.number && (
                            <button
                              onClick={() => handleWhatsApp(app)}
                              className="p-2 bg-green-50 text-green-600 rounded-xl hover:bg-green-100 transition-all shadow-sm border border-green-100 shrink-0"
                              title={t("common.whatsappReminder")}
                            >
                              <FaWhatsapp size={18} />
                            </button>
                          )}
                          <div className="flex flex-1 sm:flex-none flex-wrap items-center justify-end gap-2 sm:gap-1.5 sm:ms-2 sm:border-s sm:border-black/5 sm:ps-2 min-w-0">
                            {isPending && (
                              <>
                                <button
                                  onClick={() => openEditModal(app)}
                                  className="flex-1 sm:flex-none min-w-[88px] px-3 py-2 bg-blue-100 text-blue-700 text-[10px] font-black rounded-lg hover:bg-blue-200 transition-all flex items-center justify-center gap-1"
                                >
                                  <MdOutlineEdit size={12} />
                                  {t("common.edit", "تعديل")}
                                </button>
                                <button
                                  onClick={() =>
                                    handleStatusUpdate(app, "confirm")
                                  }
                                  className="flex-1 sm:flex-none min-w-[88px] px-3 py-2 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-lg hover:bg-emerald-200 transition-all"
                                >
                                  {t("common.confirm") || "Confirm"}
                                </button>
                                <button
                                  onClick={() =>
                                    handleStatusUpdate(app, "cancel")
                                  }
                                  className="flex-1 sm:flex-none min-w-[88px] px-3 py-2 bg-rose-100 text-rose-700 text-[10px] font-black rounded-lg hover:bg-rose-200 transition-all"
                                >
                                  {t("common.cancel") || "Cancel"}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 mt-3 pt-3 sm:mt-4 sm:pt-4 border-t border-black/5">
                        {/* معلومات التواصل */}
                        <div className="flex flex-col gap-1.5 sm:gap-2">
                          {app.number && (
                            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 font-medium">
                              <HiOutlinePhone
                                className="text-slate-400 shrink-0"
                                size={12}
                              />
                              <span dir="ltr">{app.number}</span>
                            </div>
                          )}
                          {app.email && (
                            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                              <HiOutlineMail
                                className="text-slate-400 shrink-0"
                                size={12}
                              />
                              <span className="truncate">{app.email}</span>
                            </div>
                          )}
                          {!app.number && !app.email && (
                            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-400 italic">
                              <span>
                                {i18n.language === "ar"
                                  ? "لا توجد معلومات تواصل"
                                  : "No contact info"}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* معلومات الخدمة */}
                        <div className="flex flex-col gap-1.5 sm:gap-2 items-start sm:items-end min-w-0">
                          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-700">
                            <FaTag
                              className="text-blue-500 shrink-0"
                              size={11}
                            />
                            <div className="flex flex-wrap gap-1 mt-1 min-w-0">
                              {app.services && app.services.length > 0 ? (
                                app.services.map((s, i) => (
                                  <span
                                    key={i}
                                    className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100 whitespace-nowrap"
                                  >
                                    <span className="opacity-60 me-1">
                                      {i + 1}.
                                    </span>
                                    {i18n.language === "ar"
                                      ? getDisplayServiceName(s?.service?.nameAr || s?.service?.name || s?.serviceName)
                                      : getDisplayServiceName(s?.service?.name || s?.serviceName || s?.name || s?.service)}
                                    {(s.workerName || s.worker?.name) && (
                                      <span className="text-violet-500 ms-1">
                                        • {s.workerName || s.worker?.name}
                                      </span>
                                    )}
                                    {s.allowParallel && (
                                      <span className="ms-1.5 text-amber-600">
                                        ({t("services.parallel")})
                                      </span>
                                    )}
                                  </span>
                                ))
                              ) : (
                                <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100">
                                  {i18n.language === "ar"
                                    ? getDisplayServiceName(app.service_ar || app.service)
                                    : getDisplayServiceName(app.service || app.service_ar)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 sm:gap-3 mt-0.5">
                            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100 shadow-sm">
                              <IoCashOutline size={12} />
                              <span>
                                {formatMoney(
                                  app.price,
                                  userData?.currency,
                                  i18n.language,
                                )}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 shadow-sm">
                              <HiOutlineClock size={12} />
                              <span>
                                {app.duration || 30} {t("common.minutes")}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Note Overlay - Using Portal for true full screen and independent position */}
      {showNoteOverlay &&
        activeNote &&
        createPortal(
          <div className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-xl z-[100001] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl animate-in zoom-in duration-300 border-2 border-white/20 overflow-hidden relative">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-amber-50 text-amber-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mb-6 sm:mb-8 mx-auto shadow-inner">
                <HiOutlineChatAlt2 size={32} />
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mb-4 text-center">
                {t("services.customerNote")}
              </h3>
              <div className="max-h-[40vh] sm:max-h-[50vh] overflow-y-auto custom-scrollbar mb-8 sm:mb-10 text-center">
                <p className="text-slate-600 font-bold text-base sm:text-lg leading-relaxed px-2 sm:px-4">
                  {activeNote}
                </p>
              </div>
              <button
                onClick={() => setShowNoteOverlay(false)}
                className="w-full h-14 sm:h-16 bg-blue-600 text-white rounded-2xl sm:rounded-[1.5rem] font-black text-lg sm:text-xl hover:bg-blue-700 transition-all active:scale-[0.98] shadow-xl shadow-blue-500/20"
              >
                {t("modal.understood", "فهمت")}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

export default DailyAppointments;
