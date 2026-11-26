import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  HiOutlineCalendar,
  HiOutlineMail,
  HiOutlineChatAlt2,
} from "react-icons/hi";
import {
  MdOutlineAccessTime,
  MdOutlineDoneAll,
  MdOutlineClose,
  MdOutlineEdit,
  MdDelete,
} from "react-icons/md";
import { IoTimerOutline } from "react-icons/io5";
import { BsThreeDots } from "react-icons/bs";
import { FaWhatsapp } from "react-icons/fa";
import useUiStore from "../../store/uiStore";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import FiltreStatus from "./FiltreStatus";
import FiltreService from "./FiltreService";
import "./appointments.css";

import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
import { getAppointmentServicesText } from "../../services/appointmentDisplayUtils";
import { clientsService } from "../../services/clientsService";
import { formatTimeTo12Hour } from "../../services/timeUtils";
import { useTranslation } from "react-i18next";

const AppointmentsList = () => {
  const { t, i18n } = useTranslation();
  const { showConfirm, showToast } = useUiStore();
  const [status, setStatus] = useState("All Status");
  const [service, setService] = useState("All Service");
  const [openMenuId, setOpenMenuId] = useState(null);

  const data = useAppointmentsStore((state) => state.filteredData);
  const sortData = [...data].sort((a, b) => {
    return new Date(b.date) - new Date(a.date);
  });

  const filterByStatus = useAppointmentsStore((state) => state.filterByStatus);
  const confirmBtn = useAppointmentsStore((state) => state.confirmBtn);
  const cancelBtn = useAppointmentsStore((state) => state.cancelBtn);
  const openEditModal = useAppointmentsStore((state) => state.openEditModal);
  const user = useAuthStore((state) => state.user?.user || state.user);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessId || user?.businessUid || null
      : user?.businessId || user?.uid;
  const userData = useAnalyticsStore((state) => state.userData[0]);

  const deleteAppointment = useAppointmentsStore(
    (state) => state.deleteAppointment,
  );
  const fetchMore = useAppointmentsStore((state) => state.fetchMore);
  const hasMore = useAppointmentsStore((state) => state.hasMore);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useEffect(() => {
    // Show professional welcome warning immediately once per session
    const hasSeenWarning = sessionStorage.getItem("nexus_welcome_warning");
    if (!hasSeenWarning) {
      showConfirm({
        title: t("appointments.welcomeWarningTitle"),
        text: t("appointments.welcomeWarningDesc"),
        confirmButtonText: t("common.yes"),
        cancelButtonText: t("common.cancel"),
        onConfirm: () => {
          sessionStorage.setItem("nexus_welcome_warning", "true");
        },
      });
    }
  }, [showConfirm, t]);

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    await fetchMore(businessUid);
    setIsLoadingMore(false);
  };

  const handleConfirm = async (id, name, price, currentStatus) => {
    if (currentStatus === "confirmed") return;
    try {
      const success = await confirmBtn(id, {
        title: t("notifications.confirmedAppointment"),
        clientName: name,
        amount: price,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        icon: "✅",
        uid: user.uid,
      });
      if (success) {
        showToast(t("notifications.confirmedAppointment"), "success");
      }
    } catch {
      showToast(t("common.error"), "error");
    }
  };

  const handleCancel = async (id, name, price, currentStatus) => {
    if (currentStatus === "cancelled") return;
    try {
      const success = await cancelBtn(id, {
        title: t("notifications.cancelledAppointment"),
        clientName: name,
        amount: price,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        icon: "❌",
        uid: user.uid,
      });
      if (success) {
        showToast(t("notifications.cancelledAppointment"), "warning");
      }
    } catch {
      showToast(t("common.error"), "error");
    }
  };

  const [showNoteOverlay, setShowNoteOverlay] = useState(false);
  const [activeNote, setActiveNote] = useState("");
  const [activeNoteType, setActiveNoteType] = useState("service"); // 'service' or 'customer'

  const handleShowNote = (note, type = "service") => {
    setActiveNote(note);
    setActiveNoteType(type);
    setShowNoteOverlay(true);
  };

  const getDisplayServiceName = (serviceLike) => {
    if (!serviceLike) return "---";
    if (typeof serviceLike === "string") return serviceLike;
    if (typeof serviceLike === "object") {
      return (
        serviceLike.nameAr ||
        serviceLike.name ||
        serviceLike.serviceName ||
        serviceLike.title ||
        "---"
      );
    }
    return String(serviceLike);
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

    // Simple fix for local numbers starting with 0 (Common in GCC)
    // If it starts with 0 and has 10 digits, it's likely a local Saudi/UAE number.
    // We'll leave it to the user's input for now to avoid wrong country codes.

    const encodedMessage = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${phone}?text=${encodedMessage}`;
    window.open(whatsappUrl, "_blank");
  };

  useEffect(() => {
    filterByStatus(status, service);
  }, [status, service, filterByStatus]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".menu-container")) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="appointments-list-container bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
      <div className="p-6 border-b border-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/30">
        <div className="flex flex-wrap items-center gap-3">
          <FiltreStatus setStatus={setStatus} status={status} />
          <FiltreService setService={setService} service={service} />
        </div>
        <div className="text-sm font-bold text-slate-400">
          {sortData.length} {t("appointments.title")}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-start border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/50">
              <th className="px-6 py-4 text-[11px] font-black uppercase tracking-wider text-slate-500 text-start">
                {t("clients.infoName")}
              </th>
              <th className="px-6 py-4 text-[11px] font-black uppercase tracking-wider text-slate-500 text-start">
                {t("sidebar.services")}
              </th>
              <th className="px-6 py-4 text-[11px] font-black uppercase tracking-wider text-slate-500 text-start">
                {t("appointments.date")}
              </th>
              <th className="px-6 py-4 text-[11px] font-black uppercase tracking-wider text-slate-500 text-start">
                {t("appointments.price")}
              </th>
              <th className="px-6 py-4 text-[11px] font-black uppercase tracking-wider text-slate-500 text-start">
                {t("appointments.status")}
              </th>
              <th className="px-6 py-4 text-[11px] font-black uppercase tracking-wider text-slate-500 text-center">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {sortData.map((doc) => (
              <tr
                key={doc.id}
                className={`transition-colors group ${doc.giftCardId ? "bg-amber-50/50 hover:bg-amber-50" : "hover:bg-slate-50/80"}`}
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm ${doc.isGiftCard ? "bg-amber-100 text-amber-600" : "bg-blue-50 text-blue-600"}`}
                    >
                      {doc.giftCardId
                        ? "🎁"
                        : doc.name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="text-sm font-bold text-slate-800">
                          {doc.name}
                        </div>
                        {doc.customerNote && (
                          <button
                            onClick={() =>
                              handleShowNote(doc.customerNote, "customer")
                            }
                            className="w-6 h-6 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center hover:bg-amber-100 transition-all shadow-sm border border-amber-100 animate-pulse"
                            title={t("settings.viewCustomerNote")}
                          >
                            <HiOutlineChatAlt2 size={14} />
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                        <HiOutlineMail size={12} />{" "}
                        {doc.email || doc.number || "---"}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-1.5 items-center max-w-[200px]">
                    {doc.services && doc.services.length > 0 ? (
                      doc.services.map((s, i) => {
                        // استخراج اسم الخدمة بدقة باللغتين اعتماداً على الـ JSON الفعلي
                        const serviceObj = s?.service;
                        const serviceName =
                          i18n.language === "ar"
                            ? getDisplayServiceName(serviceObj?.nameAr || s?.serviceName)
                            : getDisplayServiceName(serviceObj?.name || s?.serviceName);

                        return (
                          <span
                            key={i}
                            className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 text-[10px] font-bold border border-blue-100 whitespace-nowrap"
                          >
                            <span className="opacity-60 me-1">{i + 1}.</span>
                            {serviceName || "---"}

                            {(s?.worker?.name || s?.workerName) && (
                              <span className="text-violet-500 ms-1">
                                • {s.worker?.name || s.workerName}
                              </span>
                            )}

                            {serviceObj?.allowParallel && (
                              <span className="ms-1.5 text-amber-600 font-black">
                                ({t("services.parallel")})
                              </span>
                            )}
                          </span>
                        );
                      })
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600 text-xs font-bold border border-blue-100">
                        {i18n.language === "ar"
                          ? getDisplayServiceName(doc.service_ar || doc.service)
                          : getDisplayServiceName(doc.service || doc.service_ar)}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <HiOutlineCalendar className="text-blue-500" /> {doc.date}
                  </div>
                  <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mt-0.5">
                    <MdOutlineAccessTime />{" "}
                    {formatTimeTo12Hour(doc.time, i18n.language)}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-black text-slate-900">
                    {formatMoney(doc.price, userData?.currency, i18n.language)}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span
                    className={`status-badge px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                      doc.status === "confirmed"
                        ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                        : doc.status === "pending"
                          ? "bg-amber-50 text-amber-600 border-amber-100"
                          : "bg-rose-50 text-rose-600 border-rose-100"
                    }`}
                  >
                    {t(`appointments.${doc.status}`) !==
                    `appointments.${doc.status}`
                      ? t(`appointments.${doc.status}`)
                      : doc.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <div className="relative menu-container flex justify-center">
                    <button
                      onClick={() =>
                        setOpenMenuId(openMenuId === doc.id ? null : doc.id)
                      }
                      className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer"
                    >
                      <BsThreeDots size={18} />
                    </button>

                    {openMenuId === doc.id && (
                      <div
                        className={`absolute z-50 w-48 bg-white border border-slate-100 rounded-2xl shadow-xl py-2 animate-in fade-in zoom-in duration-150 top-10 ${i18n.language === "ar" ? "left-0" : "right-0"}`}
                      >
                        <button
                          className="w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-blue-50 hover:text-blue-700"
                          onClick={() => {
                            openEditModal(doc);
                            setOpenMenuId(null);
                          }}
                        >
                          <MdOutlineEdit size={16} />{" "}
                          {t("common.edit", "تعديل")}
                        </button>
                        <button
                          className={`w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-emerald-50 hover:text-emerald-700 ${doc.status === "confirmed" ? "hidden" : ""}`}
                          onClick={() => {
                            handleConfirm(
                              doc.id,
                              doc.name,
                              doc.price,
                              doc.status,
                            );
                            setOpenMenuId(null);
                          }}
                        >
                          <MdOutlineDoneAll size={16} /> {t("common.confirm")}
                        </button>
                        <button
                          className={`w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-rose-50 hover:text-rose-700 ${doc.status === "cancelled" ? "hidden" : ""}`}
                          onClick={() => {
                            handleCancel(
                              doc.id,
                              doc.name,
                              doc.price,
                              doc.status,
                            );
                            setOpenMenuId(null);
                          }}
                        >
                          <MdOutlineClose size={16} /> {t("common.cancel")}
                        </button>
                        <button
                          className="w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-green-50 hover:text-green-700 border-t border-slate-50"
                          onClick={() => {
                            handleWhatsApp(doc);
                            setOpenMenuId(null);
                          }}
                        >
                          <FaWhatsapp size={16} className="text-green-500" />{" "}
                          {t("common.whatsappReminder")}
                        </button>
                        {/* Feature Toggle for Deletion */}
                        {/* eslint-disable-next-line no-constant-condition */}
                        {false ? (
                          <button
                            type="button"
                            className="w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => {
                              showConfirm({
                                title: t("dashboard.deleteConfirmTitle"),
                                text: t("dashboard.deleteConfirmText"),
                                confirmButtonText: t(
                                  "dashboard.deleteConfirmYes",
                                ),
                                cancelButtonText: t(
                                  "dashboard.deleteConfirmNo",
                                ),
                                onConfirm: () => {
                                  deleteAppointment(doc.id);
                                  showToast(
                                    t("dashboard.deletedText") ||
                                      "Appointment deleted",
                                    "success",
                                  );
                                },
                              });
                            }}
                          >
                            <MdDelete size={16} /> {t("common.delete")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-not-allowed opacity-50 bg-slate-50 text-slate-400"
                            title="قريباً / Coming Soon"
                            disabled
                          >
                            <MdDelete size={16} /> {t("common.delete")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div className="p-6 flex justify-center bg-slate-50/30">
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="px-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-2 shadow-sm"
          >
            {isLoadingMore ? (
              <div className="spinner-small" />
            ) : (
              t("common.loadMore")
            )}
          </button>
        </div>
      )}

      {/* Note Overlay - Using Portal for true full screen and independent position */}
      {showNoteOverlay &&
        activeNote &&
        createPortal(
          <div className="fixed inset-0 bg-[#0f172a]/80 backdrop-blur-xl z-[100001] flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-300">
            <div className="bg-white w-full max-w-lg rounded-[2.5rem] sm:rounded-[3rem] p-6 sm:p-10 shadow-2xl animate-in zoom-in duration-300 border-2 border-white/20 overflow-hidden relative">
              <div
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl flex items-center justify-center mb-6 sm:mb-8 mx-auto shadow-inner ${activeNoteType === "customer" ? "bg-amber-50 text-amber-500" : "bg-blue-50 text-blue-500"}`}
              >
                <HiOutlineChatAlt2 size={32} />
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mb-4 text-center">
                {activeNoteType === "customer"
                  ? t("services.customerNote")
                  : t("modal.noteTitle")}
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

export default AppointmentsList;
