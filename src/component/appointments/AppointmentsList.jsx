import React, { useState, useEffect } from "react";
import { HiOutlineCalendar, HiOutlineMail } from "react-icons/hi";
import {
  MdOutlineAccessTime,
  MdOutlineDoneAll,
  MdOutlineClose,
  MdDelete
} from "react-icons/md";
import { IoTimerOutline } from "react-icons/io5";
import { BsThreeDots } from "react-icons/bs";
import useUiStore from "../../store/uiStore";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import FiltreStatus from "./FiltreStatus";
import FiltreService from "./FiltreService";
import "./appointments.css";
import useServiceStore from "../../store/serviceStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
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
  const user = useAuthStore((state) => state.user);
  const userData = useAnalyticsStore((state) => state.userData[0]);

  const deleteAppointment = useAppointmentsStore(
    (state) => state.deleteAppointment,
  );
  const fetchMore = useAppointmentsStore((state) => state.fetchMore);
  const hasMore = useAppointmentsStore((state) => state.hasMore);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    await fetchMore(user.uid);
    setIsLoadingMore(false);
  };

  const editeBookingServiceConfirme = useServiceStore(
    (state) => state.editeBookingServiceConfirme,
  );
  const editeBookingServiceCancel = useServiceStore(
    (state) => state.editeBookingServiceCancel,
  );

  const getHijriDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('en-u-ca-islamic-uma-nu-latn', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      }).format(date);
    } catch {
      return "";
    }
  };

  const handleConfirm = async (id, name, price, serviceId, currentStatus) => {
    // Only increment if it wasn't already confirmed
    if (currentStatus === "confirmed") return;

    await confirmBtn(id, {
      id: id,
      type: "confirmed",
      title: t('notifications.newConfirmed'),
      clientName: name,
      amount: price,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      uid: user.uid,
    });
    
    await editeBookingServiceConfirme(serviceId, price);
  };

  const handleCancel = async (id, name, price, serviceId, currentStatus) => {
    // Only decrement if it was confirmed
    const wasConfirmed = currentStatus === "confirmed";

    await cancelBtn(id, {
      id: id,
      type: "cancelled",
      title: t('notifications.newCancelled'),
      clientName: name,
      amount: price,
      timestamp: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      uid: user.uid,
    });

    if (wasConfirmed) {
      await editeBookingServiceCancel(serviceId, price);
    }
  };

  useEffect(() => {
    filterByStatus(status, service);
  }, [status, service]);

  return (
    <>
      <div className="filtre-appointments" data-aos="fade-up">
        <FiltreStatus onSelect={(status) => setStatus(status)} />
        <FiltreService onSelect={(service) => setService(service)} />
      </div>

      <div
        className="appointments-table-container relative z-10 w-full mt-3 overflow-x-auto bg-white rounded-2xl shadow-sm border border-slate-100"
        data-aos="fade-up"
      >
        <table className="w-full text-start border-collapse min-h-40">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-100">
              <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 w-[30%]">
                {t('appointments.tableClients')}
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 w-[20%]">
                {t('appointments.tableService')}
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 w-[20%]">
                {t('appointments.tableAppointment')}
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 w-[15%]">
                {t('appointments.tableStatus')}
              </th>
              <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 w-[10%]">
                {t('appointments.tableAmount')}
              </th>
              <th className="px-6 py-4 w-[5%]"></th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 w-full tbody min-h-50 ">
            {sortData && sortData.length > 0 ? (
              sortData.map((doc, i) => (
                <tr
                  key={doc.id}
                  style={{ zIndex: openMenuId === doc.id ? 100 : 1 }}
                  className="appointment hover:bg-slate-50/80 transition-all group w-full"
                  data-aos="fade-up"
                  data-aos-delay={i * 60}
                >
                  {/* Column 1: Client Info */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold shadow-sm">
                        {(doc.name || doc.clientName) ? (doc.name || doc.clientName).slice(0, 2).toUpperCase() : "??"}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800">
                          {doc.name || doc.clientName || "??"}
                        </h4>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-1 font-medium">
                          <HiOutlineMail
                            size={14}
                            className="text-indigo-400"
                          />
                          {doc.email || t('clients.noEmail')}
                        </p>
                      </div>
                    </div>
                  </td>
                  {/* Column 2: Service */}
                  <td className="px-6 py-4">
                    <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100">
                      {i18n.language?.startsWith('ar') && (doc.service_ar || doc.serviceName_ar)
                        ? (doc.service_ar || doc.serviceName_ar)
                        : (doc.service || doc.serviceName || "Unknown")}
                    </span>
                  </td>
                  {/* Column 3: Date & Time */}
                  <td className="px-6 py-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                        <HiOutlineCalendar className="text-indigo-500" />
                        {doc.date}
                      </div>
                      <div className="text-[10px] text-indigo-600 font-semibold uppercase tracking-wider ps-6">
                        {getHijriDate(doc.date)}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 ps-6">
                        <MdOutlineAccessTime className="text-slate-400" />
                        {doc.time}
                      </div>
                    </div>
                  </td>
                  {/* Column 4: Status Badge */}
                  <td className="px-6 py-4">
                    <div
                      className={`flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-black border w-26.5 uppercase transition-all ${
                        doc.status === "confirmed"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : doc.status === "cancelled"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {doc.status === "confirmed" && (
                        <MdOutlineDoneAll size={14} />
                      )}
                      {doc.status === "pending" && <IoTimerOutline size={14} />}
                      {doc.status === "cancelled" && (
                        <MdOutlineClose size={14} />
                      )}
                      <span>{doc.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 price font-semibold">
                    <h1>{formatMoney(doc.price, userData?.currency, i18n.language)}</h1>
                  </td>
                  {/* Column 5: Action Menu */}
                  <td className="px-6 py-4 text-end overflow-visible">
                    <div className="relative menu-container inline-block text-start">
                      <button
                        type="button"
                        className="p-2 hover:bg-slate-100 rounded-full transition-colors cursor-pointer "
                        onClick={() =>
                          setOpenMenuId(openMenuId === doc.id ? null : doc.id)
                        }
                      >
                        <BsThreeDots size={18} className="text-slate-600" />
                      </button>

                      {openMenuId === doc.id && (
                        <div
                          className="absolute end-0 top-full mt-1 w-48 bg-white shadow-2xl z-[2200] border border-slate-100 rounded-xl py-2 animate-in fade-in zoom-in duration-150"
                          style={{
                            position: "absolute",
                            top: "100%",
                          }}
                        >
                          <button
                            className={`w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-emerald-50 hover:text-emerald-700 ${doc.status === "confirmed" ? "hidden" : ""}`}
                            onClick={() => {
                              handleConfirm(
                                doc.id,
                                doc.name,
                                doc.price,
                                doc.serviceId,
                                doc.status
                              );
                              setOpenMenuId(null);
                            }}
                          >
                            <MdOutlineDoneAll size={16} /> {t('common.confirm')}
                          </button>
                          <button
                            className={`w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-rose-50 hover:text-rose-700 ${doc.status === "cancelled" ? "hidden" : ""}`}
                            onClick={() => {
                              handleCancel(
                                doc.id,
                                doc.name,
                                doc.price,
                                doc.serviceId,
                                doc.status
                              );
                              setOpenMenuId(null);
                            }}
                          >
                            <MdOutlineClose size={16} /> {t('common.cancel')}
                          </button>
                          <button
                            type="button"
                            className="w-full px-4 py-2 text-sm text-start flex items-center gap-2 cursor-pointer hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => {
                              showConfirm({
                                title: t('dashboard.deleteConfirmTitle'),
                                text: t('dashboard.deleteConfirmText'),
                                confirmButtonText: t('dashboard.deleteConfirmYes'),
                                cancelButtonText: t('dashboard.deleteConfirmNo'),
                                onConfirm: () => {
                                  deleteAppointment(doc.id, doc.serviceId, doc.price, doc.status);
                                  showToast(t('dashboard.deletedText') || "Appointment deleted", "success");
                                }
                              });
                            }}
                          >
                            <MdDelete size={16} /> {t('common.delete')}
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan="5"
                  className="px-6 py-12 text-center text-slate-400 italic"
                >
                  {t('appointments.noAppointments')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div className="flex justify-center mt-8 pb-10" data-aos="fade-up">
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="flex items-center gap-2 px-8 py-3 bg-white hover:bg-slate-50 text-indigo-600 border border-slate-200 rounded-xl font-bold shadow-sm transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoadingMore ? (
              <div className="h-4 w-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            ) : null}
            {t('common.loadMore', 'Load More')}
          </button>
        </div>
      )}
    </>
  );
};

export default AppointmentsList;
