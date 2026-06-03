import { React, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./appointments.css";
import useAppointmentsStore from "../../store/appointmentsStore";
import AppointmentsList from "./AppointmentsList";
import AppointmentCalendar from "./AppointmentCalendar";

import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";
import { HiOutlineCalendar, HiOutlineListBullet } from "react-icons/hi2";
import { HiOutlineChatAlt2 } from "react-icons/hi";

const Appointments = () => {
  const { t } = useTranslation();
  const data = useAppointmentsStore((state) => state.allDataForAnalytics);
  const trigger = useAppointmentsStore((state) => state.fetchAppoint);
  const user = useAuthStore((state) => state.user);
  const confirmed = data.filter((app) => app.status === "confirmed");
  const pending = data.filter((app) => app.status === "pending");
  const cancelled = data.filter((app) => app.status === "cancelled");

  const [viewMode, setViewMode] = useState("calendar"); // 'calendar' or 'list'

  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [activeNote, setActiveNote] = useState("");

  const handleShowNote = (note) => {
    setActiveNote(note);
    setShowNoteOverlay(true);
  };

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  useEffect(() => {
    if (data && user?.uid) {
      calcMonthlyAppointments(data, user?.uid);
    }
  }, [data, user?.uid, calcMonthlyAppointments]);

  useEffect(() => {
    if (user?.uid) {
      const unsub = trigger(user.uid);
      return () => unsub && unsub();
    }
  }, [user?.uid, trigger]);

  return (
    <>
      <div className="appointments section">
        <div className="appointments-head head flex justify-between items-center">
          <div>
            <h1>{t('appointments.title')}</h1>
            <p>{t('appointments.subtitle')}</p>
          </div>
          
          <div className="flex items-center bg-white border border-slate-200 rounded-2xl p-1 shadow-sm">
            <button 
              onClick={() => setViewMode("calendar")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                viewMode === "calendar" 
                ? "bg-blue-600 text-white shadow-md shadow-blue-100" 
                : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <HiOutlineCalendar size={18} />
              <span className="hidden sm:inline">{t('common.calendar') || 'Calendar'}</span>
            </button>
            <button 
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                viewMode === "list" 
                ? "bg-blue-600 text-white shadow-md shadow-blue-100" 
                : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <HiOutlineListBullet size={18} />
              <span className="hidden sm:inline">{t('common.list') || 'List'}</span>
            </button>
          </div>
        </div>

        <div className="carts-appointments">
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t('appointments.total')}</p>
            <h1 className="text-blue-600">{data?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t('appointments.confirmed')}</p>
            <h1 className="text-green-600">{confirmed?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t('appointments.pending')}</p>
            <h1 className="text-orange-400">{pending?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t('appointments.cancelled')}</p>
            <h1 className="text-red-500">{cancelled?.length}</h1>
          </div>
        </div>

        <div className="mt-8">
          {viewMode === "calendar" ? <AppointmentCalendar /> : <AppointmentsList />}
        </div>
      </div>

      {/* Full Screen Note Viewer Portal */}
      {showNoteOverlay && activeNote && createPortal(
        <div className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-xl z-[100001] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl animate-in zoom-in duration-300 border-2 border-white/20 overflow-hidden relative">
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-amber-50 text-amber-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mb-6 sm:mb-8 mx-auto shadow-inner">
              <HiOutlineChatAlt2 size={32} />
            </div>
            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mb-4 text-center">{t('dashboard.customerNoteTitle')}</h3>
            <div className="max-h-[40vh] sm:max-h-[50vh] overflow-y-auto custom-scrollbar mb-8 sm:mb-10 text-center">
              <p className="text-slate-600 font-bold text-base sm:text-lg leading-relaxed px-2 sm:px-4">{activeNote}</p>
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

export default Appointments;
