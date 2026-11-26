import React, { useMemo, useEffect } from "react";
import moment from "moment/min/moment-with-locales"; // ✅ استخدام النسخة التي تحتوي على كل اللغات
import { useTranslation } from "react-i18next";
import { HiOutlineChevronLeft, HiOutlineChevronRight } from "react-icons/hi";
import { MdOutlineAccessTime } from "react-icons/md";
import { IoCalendarOutline } from "react-icons/io5";
import { FaWhatsapp } from "react-icons/fa"; // ✅ إضافة الأيقونة المفقودة
import { MdOutlineEdit } from "react-icons/md";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { getAppointmentServicesText } from "../../services/appointmentDisplayUtils";
import { clientsService } from "../../services/clientsService";
import "./appointments.css";

const AppointmentCalendar = () => {
  const { t, i18n } = useTranslation();
  const [currentDate, setCurrentDate] = React.useState(moment());
  const [view, setView] = React.useState('day');

  const appointments = useAppointmentsStore((state) => state.allDataForAnalytics);
  const user = useAnalyticsStore((state) => state.userData[0]);

  const getDisplayServiceName = (serviceLike, fallback = "Unknown") => {
    if (!serviceLike) return fallback;
    if (typeof serviceLike === "string") return serviceLike;
    if (typeof serviceLike === "object") {
      return (
        serviceLike.nameAr ||
        serviceLike.name ||
        serviceLike.serviceName ||
        serviceLike.title ||
        fallback
      );
    }
    return String(serviceLike) || fallback;
  };

  // Force language sync
  const currentLang = i18n.language.startsWith('ar') ? 'ar' : 'en';

  React.useEffect(() => {
    moment.locale(currentLang);
  }, [currentLang]);

  // Use formatted string as dependency for reactive stability (Force English for DB matching)
  const currentDateStr = useMemo(() => {
    return currentDate.clone().locale('en').format('YYYY-MM-DD');
  }, [currentDate]);

  // Unify start of week calculation to be consistent across views (Force Sunday as start)
  const startOfWeek = useMemo(() => {
    return moment(currentDate).clone().locale('en').startOf('week');
  }, [currentDate]);

  // Working Hours & Holidays logic
  const { workingHours, isHoliday, isDayOff } = useMemo(() => {
    // For DB key lookup, we ALWAYS use English day names
    const currentDayNameEn = moment(currentDate).clone().locale('en').format('dddd');
    const dayConfig = user?.workingHours?.[currentDayNameEn] || { start: "08:00", end: "20:00", isOpen: true };
    const normalizedDayConfig = {
      ...dayConfig,
      isOpen: dayConfig.isOpen ?? !dayConfig.isClosed,
      isClosed: dayConfig.isClosed ?? !dayConfig.isOpen,
    };

    const isHoliday = user?.holidays?.includes(currentDateStr);
    const isDayOff = normalizedDayConfig.isOpen === false || normalizedDayConfig.isClosed === true;

    return { workingHours: normalizedDayConfig, isHoliday, isDayOff };
  }, [user, currentDate, currentDateStr]);

  // Filter appointments for the current date (Strict comparison to match DailyAppointments)
  const dailyAppointments = useMemo(() => {
    const safeApps = appointments || [];
    return safeApps.filter(app => app.date === currentDateStr);
  }, [appointments, currentDateStr]);

  // Group appointments by hour
  const appointmentsByHour = useMemo(() => {
    if (isHoliday || isDayOff) return {};

    const groups = {};
    const startHourStr = workingHours.start || "08:00";
    const endHourStr = workingHours.end || "20:00";

    const startHour = parseInt(startHourStr.split(':')[0]);
    const endHour = endHourStr === "00:00" ? 24 : parseInt(endHourStr.split(':')[0]);

    if (startHour <= endHour) {
      for (let i = startHour; i < endHour; i++) {
        groups[i] = [];
      }
    } else {
      // Overnight shift (e.g., 14:00 to 01:00)
      for (let i = startHour; i < 24; i++) {
        groups[i] = [];
      }
      for (let i = 0; i < endHour; i++) {
        groups[i] = [];
      }
    }

    dailyAppointments.forEach(app => {
      const hour = moment(app.time, "HH:mm").hour();
      if (groups[hour]) groups[hour].push(app);
    });
    return groups;
  }, [dailyAppointments, workingHours, isHoliday, isDayOff]);

  // Week Counts (Accurate string comparison and robust parsing)
  const weekCounts = useMemo(() => {
    const counts = [];
    const safeApps = appointments || [];
    for (let i = 0; i < 7; i++) {
      const date = moment(startOfWeek).clone().add(i, 'days');

      
      const count = safeApps.filter(app => {
        if (!app.date) return false;
        const appDate = moment(app.date);
        return appDate.isValid() && appDate.isSame(date, 'day');
      }).length;
      
      counts.push({ date, count });
    }
    return counts;
  }, [appointments, startOfWeek]);

  // Month Weeks (Using same robust logic)
  const monthWeeks = useMemo(() => {
    const startOfMonth = moment(currentDate).clone().startOf('month');
    const endOfMonth = moment(currentDate).clone().endOf('month');
    const weeks = [];
    const safeApps = appointments || [];
    let current = moment(startOfMonth).clone().locale('en').startOf('week');

    while (current.isBefore(endOfMonth) || current.isSame(endOfMonth, 'week')) {
      const weekStart = moment(current).clone();
      const weekEnd = moment(current).clone().add(6, 'days'); // Explicit 7 days
      
      const count = safeApps.filter(app => {
        if (!app.date) return false;
        const appDate = moment(app.date);
        return appDate.isValid() && appDate.isBetween(weekStart, weekEnd, 'day', '[]');
      }).length;
      
      weeks.push({ weekStart, weekEnd, count });
      current.add(1, 'week');
    }
    return weeks;
  }, [appointments, currentDate]);

  // Smooth scroll to top on view or date change
  useEffect(() => {
    const container = document.querySelector('.appointment-calendar-container');
    if (container) {
      container.scrollIntoView({ behavior: 'smooth' });
    }
  }, [view, currentDateStr]);

  const handleNavigate = (action) => {
    if (action === 'PREV') setCurrentDate(prev => moment(prev).subtract(1, view === 'month' ? 'month' : view));
    if (action === 'NEXT') setCurrentDate(next => moment(next).add(1, view === 'month' ? 'month' : view));
    if (action === 'TODAY') setCurrentDate(moment());
  };

  const confirmBtn = useAppointmentsStore((state) => state.confirmBtn);
  const cancelBtn = useAppointmentsStore((state) => state.cancelBtn);
  const openEditModal = useAppointmentsStore((state) => state.openEditModal);

  const handleWhatsApp = (doc) => {
    const name = doc.name;
    const service = getAppointmentServicesText(doc, i18n.language.startsWith('ar'));
    const date = doc.date;
    const time = doc.time;
    const status = doc.status || 'pending';

    let worker = "";
    if (doc.services && doc.services.length > 0) {
      worker = doc.services
        .map((s) => s.workerName || s.worker?.name)
        .filter(Boolean)
        .join(" - ");
    }
    if (!worker) {
      worker = i18n.language.startsWith('ar') ? "غير محدد" : "Not specified";
    }

    let message = "";
    const canUseTemplates =
      user?.socialMedia?.showWhatsappTemplates !== false && user?.whatsappTemplates?.enabled !== false;
    const customTemplate = canUseTemplates
      ? user?.whatsappTemplates?.[status]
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
    window.open(whatsappUrl, '_blank');
  };

  const handleStatusUpdate = async (app, action) => {
    if (action === 'confirm') {
      await confirmBtn(app.id, app);
    } else {
      await cancelBtn(app.id, app);
    }
  };

  const AppointmentCard = ({ app }) => {
    const isConfirmed = app.status === "confirmed";
    const isPending = app.status === "pending";
    const statusText = t(`common.${app.status}`) !== `common.${app.status}` ? t(`common.${app.status}`) : app.status;

    return (
      <div className={`flex-1 min-w-[260px] sm:min-w-[300px] max-w-full p-4 rounded-[1.8rem] border-l-[6px] shadow-sm transition-all hover:shadow-lg border-slate-200 ${
        isConfirmed ? "bg-emerald-50/20 border-emerald-500 text-emerald-900" :
        isPending ? "bg-amber-50/20 border-amber-500 text-amber-900" :
        "bg-rose-50/20 border-rose-500 text-rose-900"
      }`}>
        <div className="flex justify-between items-start gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <h4 className="font-black text-base tracking-tight truncate flex items-center">
              {app.isGiftCard && <span className="me-2 inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-100 text-amber-600 text-[10px]" title={i18n.language?.startsWith('ar') ? 'بطاقة إهداء' : 'Gift Card'}>🎁</span>}
              {app.name}
            </h4>
            <div className="flex items-center gap-2 opacity-50 text-[10px] font-bold">
               <span>{app.time}</span>
               <span>•</span>
               <span>{app.duration || 30}m</span>
            </div>
          </div>
          {app.number && (
            <button 
              onClick={() => handleWhatsApp(app)}
              className="p-2 bg-green-50 text-green-600 rounded-xl hover:bg-green-100 transition-all shadow-sm border border-green-100 shrink-0"
              title={t('common.whatsappReminder')}
            >
              <FaWhatsapp size={18} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1 mb-4">
          {app.services && app.services.length > 0 ? (
            app.services.map((s, i) => (
              <span key={i} className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100 whitespace-nowrap">
                <span className="opacity-60 me-1">{i + 1}.</span>
                {i18n.language.startsWith('ar') && s.name_ar ? s.name_ar : (s.name || s.service.nameAr)}
                {(s.workerName || s.worker?.name) && <span className="text-violet-500 ms-1">• {s.workerName || s.worker?.name}</span>}
                {s.allowParallel && <span className="ms-1.5 text-amber-600">({t('services.parallel')})</span>}
              </span>
            ))
          ) : (
            <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100">
              {i18n.language.startsWith('ar')
                ? getDisplayServiceName(app.service_ar || app.service)
                : getDisplayServiceName(app.service || app.service_ar)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-black/5">
          <div className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
            isConfirmed ? 'bg-emerald-500 text-white' : isPending ? 'bg-amber-500 text-white' : 'bg-rose-500 text-white'
          }`}>
            {statusText}
          </div>
          
          <div className="flex items-center gap-2">
            {isPending && (
              <>
                <button
                  onClick={() => openEditModal(app)}
                  className="px-4 py-1.5 bg-blue-100 text-blue-700 text-[10px] font-black rounded-xl hover:bg-blue-200 transition-all flex items-center gap-1"
                >
                  <MdOutlineEdit size={12} />
                  {t('common.edit', 'تعديل')}
                </button>
                <button 
                  onClick={() => handleStatusUpdate(app, 'confirm')}
                  className="px-4 py-1.5 bg-emerald-100 text-emerald-700 text-[10px] font-black rounded-xl hover:bg-emerald-200 transition-all"
                >
                  {t('common.confirm') || 'Confirm'}
                </button>
                <button 
                  onClick={() => handleStatusUpdate(app, 'cancel')}
                  className="px-4 py-1.5 bg-rose-100 text-rose-700 text-[10px] font-black rounded-xl hover:bg-rose-200 transition-all"
                >
                  {t('common.cancel') || 'Cancel'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="appointment-calendar-container bg-white rounded-3xl p-4 md:p-8 border border-slate-100 w-full overflow-x-hidden shadow-sm">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-10">
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tighter capitalize">
            {view === 'day' ? moment(currentDate).locale(currentLang).format('dddd, D MMMM') :
              view === 'week' ? `${moment(startOfWeek).locale(currentLang).format('D MMMM')} - ${moment(startOfWeek).clone().add(6, 'days').locale(currentLang).format('D MMMM')}` :
                moment(currentDate).locale(currentLang).format('MMMM YYYY')}
          </h2>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-50 p-1 rounded-xl border border-slate-100">
              <button onClick={() => handleNavigate('PREV')} className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-slate-500 transition-all">
                <HiOutlineChevronLeft size={20} className={i18n.language.startsWith('ar') ? 'rotate-180' : ''} />
              </button>
              <button onClick={() => handleNavigate('TODAY')} className="text-xs font-black text-slate-700 px-4 py-1.5 hover:bg-white hover:shadow-sm rounded-lg mx-1 transition-all">
                {t('common.today')}
              </button>
              <button onClick={() => handleNavigate('NEXT')} className="p-2 hover:bg-white hover:shadow-sm rounded-lg text-slate-500 transition-all">
                <HiOutlineChevronRight size={20} className={i18n.language.startsWith('ar') ? 'rotate-180' : ''} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center bg-slate-50 p-1.5 rounded-[1.2rem] border border-slate-100 overflow-x-auto no-scrollbar">
          {[
            { id: 'day', label: t('common.day') },
            { id: 'week', label: t('common.week') },
            { id: 'month', label: t('common.month') }
          ].map((v) => (
            <button
              key={v.id}
              onClick={() => setView(v.id)}
              className={`px-8 py-2.5 text-xs font-black rounded-xl transition-all whitespace-nowrap ${view === v.id ? "bg-white text-blue-600 shadow-xl shadow-blue-500/10" : "text-slate-400 hover:text-slate-700"
                }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="w-full">
        {view === 'day' && (
          <div className="space-y-6 max-h-[800px] overflow-y-auto pr-3 custom-scrollbar animate-fadeIn">
            {(isHoliday || isDayOff) ? (
              <div className="flex flex-col items-center justify-center py-32 bg-slate-50/50 rounded-[2.5rem] border-2 border-dashed border-slate-200">
                <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center text-rose-300 mb-6">
                  <IoCalendarOutline size={40} />
                </div>
                <h3 className="text-xl font-black text-slate-400">
                  {isHoliday ? t('settings.holidays') : t('common.closed')}
                </h3>
              </div>
            ) : (
              Object.keys(appointmentsByHour)
                .sort((a, b) => {
                  const startHour = parseInt((workingHours.start || "08:00").split(':')[0]);
                  const endHour = parseInt((workingHours.end || "20:00").split(':')[0]);
                  const numA = parseInt(a);
                  const numB = parseInt(b);
                  
                  // If it's an overnight shift, hours less than startHour should be rendered after 23:00
                  const isOvernight = startHour > (endHour === 0 ? 24 : endHour);
                  const adjustedA = isOvernight && numA < startHour ? numA + 24 : numA;
                  const adjustedB = isOvernight && numB < startHour ? numB + 24 : numB;
                  
                  return adjustedA - adjustedB;
                })
                .map((hour) => {
                  const apps = appointmentsByHour[hour];
                  return (
                    <div key={hour} className="flex flex-col md:flex-row gap-4 md:gap-8 group">
                  <div className="w-16 shrink-0 pt-2 md:pt-6">
                    <span className="text-lg font-black text-slate-300 group-hover:text-blue-500 transition-colors">
                      {hour.padStart(2, '0')}:00
                    </span>
                  </div>

                  <div className="flex-1 bg-slate-50/30 p-4 md:p-6 rounded-[1.8rem] border border-slate-100 flex flex-wrap gap-4 items-start transition-all hover:bg-white hover:border-blue-100 hover:shadow-2xl hover:shadow-blue-500/5 min-h-[80px]">
                    {apps.length > 0 ? (
                      apps.map((app) => <AppointmentCard key={app.id} app={app} />)
                    ) : (
                      <div className="flex items-center h-full">
                        <span className="text-[10px] font-bold text-slate-200 uppercase tracking-widest">{t('common.noData')}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
            )}
          </div>
        )}

        {view === 'week' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-4 animate-fadeIn">
            {weekCounts.map(({ date, count }, idx) => (
              <div
                key={idx}
                onClick={() => { setCurrentDate(date); setView('day'); }}
                className={`p-6 md:p-8 rounded-[2rem] border cursor-pointer transition-all text-center group hover:scale-[1.02] ${date.isSame(moment(), 'day')
                    ? 'bg-blue-600 border-blue-600 text-white shadow-2xl shadow-blue-500/20'
                    : 'bg-white border-slate-100 text-slate-900 hover:border-blue-200'
                  }`}>
                <div className={`text-[10px] font-black mb-2 uppercase tracking-widest ${date.isSame(moment(), 'day') ? 'opacity-80' : 'text-slate-400'}`}>
                  {moment(date).locale(currentLang).format('dddd')}
                </div>
                <div className="text-2xl md:text-3xl font-black mb-6">{date.format('D')}</div>
                <div className={`py-2 rounded-xl text-xs font-black ${date.isSame(moment(), 'day') ? 'bg-white/20' : 'bg-slate-50 group-hover:bg-blue-50'}`}>
                  {count} {t('appointments.title')}
                </div>
              </div>
            ))}
          </div>
        )}

        {view === 'month' && (
          <div className="space-y-3 animate-fadeIn">
            {monthWeeks.map(({ weekStart, weekEnd, count }, idx) => (
              <div
                key={idx}
                onClick={() => { setCurrentDate(weekStart); setView('week'); }}
                className="flex items-center justify-between p-6 bg-white rounded-2xl border border-slate-100 cursor-pointer transition-all hover:border-blue-200 hover:translate-x-2 group"
              >
                <div className="flex items-center gap-6">
                  <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-slate-300 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <IoCalendarOutline size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-800">{t('common.week')} {idx + 1}</h3>
                    <p className="text-xs text-slate-400 font-bold">
                      {moment(weekStart).locale(currentLang).format('D MMM')} - {moment(weekEnd).locale(currentLang).format('D MMM')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <div className="text-2xl font-black text-slate-900 group-hover:text-blue-600">{count}</div>
                  </div>
                  <HiOutlineChevronRight size={22} className="text-slate-200 group-hover:text-blue-500" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};


export default AppointmentCalendar;
