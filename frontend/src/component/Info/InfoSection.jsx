import React, { useEffect, useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import "./info.css";
import useUiStore from "../../store/uiStore";
import { LuCalendar } from "react-icons/lu";
import { FaArrowTrendUp } from "react-icons/fa6";
import { GoPeople } from "react-icons/go";
import { IoCashOutline } from "react-icons/io5";
import { MdAccessTime } from "react-icons/md";
import { IoCallOutline } from "react-icons/io5";
import { BsThreeDots } from "react-icons/bs";
import { HiOutlineChatAlt2 } from "react-icons/hi";
import useAppointmentsStore from "../../store/appointmentsStore";
import useClientsStore from "../../store/clientsStore";
import useAuthStore from "../../store/useAuthStore";
import useServiceStore from "../../store/serviceStore";
import useAnalyticsStore from "../../store/analyticsStore";
import AppointmentSkeleton from "./AppointmentSkeleton";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const TwoDotsText = ({ text, className }) => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [displayText, setDisplayText] = useState(text);

  useLayoutEffect(() => {
    const checkTruncation = () => {
      const container = containerRef.current;
      const textNode = textRef.current;
      if (!container || !textNode) return;

      textNode.textContent = text;

      if (textNode.offsetWidth > container.clientWidth) {
        let low = 0;
        let high = text.length;
        let best = text;

        while (low <= high) {
          const mid = Math.floor((low + high) / 2);
          const trial = text.slice(0, mid) + "..";
          textNode.textContent = trial;

          if (textNode.offsetWidth <= container.clientWidth) {
            best = trial;
            low = mid + 1;
          } else {
            high = mid - 1;
          }
        }
        setDisplayText(best);
        textNode.textContent = best;
      } else {
        setDisplayText(text);
      }
    };

    checkTruncation();
    const timeoutId = setTimeout(checkTruncation, 50);
    window.addEventListener("resize", checkTruncation);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("resize", checkTruncation);
    };
  }, [text]);

  return (
    <h1
      ref={containerRef}
      className={`w-full min-w-0 overflow-hidden ${className || ""}`}
    >
      <span
        ref={textRef}
        dir="ltr"
        className="whitespace-nowrap inline-block max-w-none"
      >
        {displayText}
      </span>
    </h1>
  );
};

const InfoSection = () => {
  const { t, i18n } = useTranslation();
  const { showConfirm, showToast } = useUiStore();
  const openCreateModal = useAppointmentsStore(
    (state) => state.openCreateModal,
  );

  const trigger = useAppointmentsStore((state) => state.fetchAppoint);
  const data = useAppointmentsStore((state) => state.allDataForAnalytics); // ✅ استخدام كل البيانات للحسابات
  const data2 = useAppointmentsStore((state) => state.filteredData); // القائمة المرئية (المفلترة والمجزأة)
  const userInfo = useAuthStore((state) => state.user);
  const user = userInfo?.user;
  const businessUid =
    userInfo?.role === "receptionist" ? user?.businessId || null : user?.id;

  console.log("userInfo", userInfo);

  console.log("user", user);
  console.log("businessUid", businessUid);

  const confirmBtn = useAppointmentsStore((state) => state.confirmBtn);
  const cancelBtn = useAppointmentsStore((state) => state.cancelBtn);
  const clients = useClientsStore((state) => state.clients);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const filterByStatus = useAppointmentsStore((state) => state.filterByStatus);
  console.log("data", data);
  console.log("data2", data2);

  const sortData = [...data2].sort((a, b) => {
    return new Date(b.date) - new Date(a.date);
  });
  console.log("sortData", sortData);

  const confirmeLength = data.filter((item) => item.status === "confirmed");
  const pendingLength = data.filter((item) => item.status === "pending");

  const calcNewClients = useClientsStore((state) => state.calcNewClients);

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const calcGrowth = useAnalyticsStore((state) => state.calcGrowth);
  const growthPercent = useAnalyticsStore((state) => state.growthPercent);

  const deleteAppointment = useAppointmentsStore(
    (state) => state.deleteAppointment,
  );

  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth();

  const computeTotal = useAnalyticsStore(
    (state) => state.computeTotalFromAppointments,
  );
  const total = useAnalyticsStore((state) => state.total);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  console.log("userData", userData);

  const currency = useAnalyticsStore((state) => state.currency);
  const updateTotal = useAnalyticsStore((state) => state.updateTotal);
  const monthlyRevenu = useAnalyticsStore((state) => state.chartReport);
  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );
  const growthMonthPercent = useAnalyticsStore(
    (state) => state.growthMonthPercent,
  );
  const calcAppointmentsGrowth = useAnalyticsStore(
    (state) => state.calcAppointmentsGrowth,
  );
  let Revenu = monthlyRevenu(month, data);
  console.log("Revenu", Revenu);

  useEffect(() => {
    if (!businessUid) return;

    const sendMonthlyRevenu = async () => {
      const revenue = monthlyRevenu(month, data);
      const monthlyKey = `${year}-${month}`;

      if ((monthlyKey && revenue) || revenue === 0) {
        await updateTotal(monthlyKey, revenue, businessUid);
      }
    };

    sendMonthlyRevenu();
  }, [month, year, data, monthlyRevenu, updateTotal, businessUid]);

  useEffect(() => {
    if (data) {
      computeTotal(data);
    }
  }, [data, computeTotal]);

  useEffect(() => {
    if (data && businessUid) {
      calcMonthlyAppointments(data, businessUid);
    }
  }, [data, businessUid, calcMonthlyAppointments]);

  useEffect(() => {
    if (data && user?.uid && userData) {
      calcGrowth(data);
      calcAppointmentsGrowth(data);
    }
  }, [data, user?.uid, userData, calcGrowth, calcAppointmentsGrowth]);

  useEffect(() => {
    if (businessUid) {
      const unsubTrigger = trigger(businessUid);
      const unsubfetchClient = fetchClient(businessUid);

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

      return () => {
        unsubTrigger && unsubTrigger();
        unsubfetchClient && unsubfetchClient();
      };
    }
  }, [businessUid, fetchClient, trigger, showConfirm, t]);

  useEffect(() => {
    if (businessUid) {
      fetchTotalUser(businessUid);
      console.log("fetchTotalUser", fetchTotalUser(businessUid));
    }
  }, [businessUid, fetchTotalUser]);

  const [color, setcolor] = useState("all");
  const [openMenuId, setOpenMenuId] = useState(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [showCustomerNoteOverlay, setShowCustomerNoteOverlay] = useState(false);
  const [activeCustomerNote, setActiveCustomerNote] = useState("");

  const fetchMore = useAppointmentsStore((state) => state.fetchMore);
  const hasMore = useAppointmentsStore((state) => state.hasMore);

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    await fetchMore(businessUid);
    setIsLoadingMore(false);
  };

  const handleShowCustomerNote = (note) => {
    setActiveCustomerNote(note);
    setShowCustomerNoteOverlay(true);
  };

  const handleConfirm = async (id, name, price) => {
    try {
      await confirmBtn(id, {
        id: id,
        type: "confirmed",
        title: t("notifications.newConfirmed"),
        clientName: name,
        amount: price,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        uid: user.uid,
      });
      showToast(t("notifications.confirmedAppointment"), "success");
    } catch (err) {
      console.error("Confirm error:", err);
      showToast(t("common.error"), "error");
    }
  };

  const handleCancel = async (id, name, price) => {
    try {
      await cancelBtn(id, {
        id: id,
        type: "cancelled",
        title: t("notifications.newCancelled"),
        clientName: name,
        amount: price,
        timestamp: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        uid: user.uid,
      });
      showToast(t("notifications.cancelledAppointment"), "warning");
    } catch (err) {
      console.error("Cancel error:", err);
      showToast(t("common.error"), "error");
    }
  };

  const isInitialLoading = !user || !data || !clients;

  if (isInitialLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#050816]">
        <div className="relative">
          <div className="h-16 w-16 animate-spin rounded-full border-4 border-blue-500/20 border-t-blue-500"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-8 w-8 bg-blue-500/10 rounded-full animate-pulse"></div>
          </div>
        </div>
        <p className="mt-4 text-blue-400 font-medium animate-pulse">
          {t("dashboard.loadingDashboard")}
        </p>
      </div>
    );
  }

  const newClientsCount =
    typeof calcNewClients === "function" ? calcNewClients(clients) : 0;

  return (
    <>
      <div className="info" data-aos="fade-up">
        <div className="info-head" data-aos="fade-up">
          <div className="welcome" data-aos="fade-right">
            <h1>
              {t("dashboard.welcomeBack", {
                name: userData?.displayName || user?.displayName,
              })}
            </h1>
            <p>{t("dashboard.activitySummary")}</p>
          </div>
          <div className="carts">
            <div
              className="card shadow-lg "
              data-aos="zoom-in"
              data-aos-delay="0"
            >
              <div className="card-decoration"></div>
              <div className="card-info">
                <h4>{t("dashboard.totalAppointments")}</h4>
                <h1> {data?.length || 0} </h1>
                <p>
                  {growthMonthPercent}% {t("common.fromLastMonth")}
                </p>
              </div>
              <LuCalendar className="icn-calen" />
            </div>
            <div
              className="card shadow-lg"
              data-aos="zoom-in"
              data-aos-delay="100"
            >
              <div className="card-decoration"></div>
              <div className="card-info">
                <h4>{t("dashboard.confirmed")}</h4>
                <h1>{confirmeLength?.length || 0}</h1>
                <h3 className="text-gray-500 font-medium text-sm ">
                  {pendingLength?.length || 0} {t("dashboard.pending")}
                </h3>
              </div>
              <FaArrowTrendUp className="icn-calen" />
            </div>
            <div
              className="card shadow-lg "
              data-aos="zoom-in"
              data-aos-delay="200"
            >
              <div className="card-decoration"></div>
              <div className="card-info">
                <h4>{t("dashboard.clients")}</h4>
                <h1>{clients?.length || 0}</h1>
                <p>
                  +{newClientsCount} {t("common.new")}{" "}
                  {newClientsCount === 1
                    ? t("dashboard.client")
                    : t("dashboard.clients")}{" "}
                  {t("common.thisDay")}
                </p>
              </div>
              <GoPeople className="icn-calen" />
            </div>
            <div
              className="card shadow-lg"
              data-aos="zoom-in"
              data-aos-delay="300"
            >
              <div className="card-decoration"></div>
              <div className="card-info">
                <h4>{t("dashboard.revenue")}</h4>
                <div className="relative group w-full min-w-0 cursor-default">
                  <div className="absolute inset-0 z-10"></div>
                  <TwoDotsText
                    text={formatMoney(total || 0, currency, i18n.language)}
                    className="transition-all group-hover:text-blue-600 select-none block"
                  />
                  <div className="absolute top-full mt-2 start-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 bg-[#1e293b] text-white text-[13px] font-black py-2.5 px-4 rounded-xl shadow-2xl z-[100] whitespace-nowrap scale-95 group-hover:scale-100 origin-top-left border border-slate-700/50 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    <span dir="ltr">
                      {formatMoney(total || 0, currency, i18n.language)}
                    </span>
                  </div>
                </div>
                <p>
                  {growthPercent > 0 && "+"}
                  {growthPercent}% {t("common.growthFromLastMonth")}
                </p>
              </div>
              <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-black text-xl shadow-md border border-blue-100">
                {getCurrencySymbol(currency)}
              </div>
            </div>
          </div>
        </div>
        <div className="info-body" data-aos="fade-up">
          <div className="info-body-head">
            <h1>{t("dashboard.upcomingAppointments")}</h1>
            <div className="category-status">
              <button
                onClick={() => {
                  setcolor("all");
                  filterByStatus("All Status");
                }}
                className={`${color === "all" && "all"}`}
              >
                {t("common.all")}
              </button>
              <button
                onClick={() => {
                  setcolor("confirmed");
                  filterByStatus("confirmed");
                }}
                className={`${color === "confirmed" && "confirmed"}`}
              >
                {t("dashboard.confirmed")}
              </button>
              <button
                onClick={() => {
                  setcolor("pending");
                  filterByStatus("pending");
                }}
                className={`${color === "pending" && "pending"}`}
              >
                {t("dashboard.pending")}
              </button>
              <button
                onClick={() => {
                  setcolor("cancelled");
                  filterByStatus("cancelled");
                }}
                className={`${color === "cancelled" && "cancelled"}`}
              >
                {t("dashboard.cancelled")}
              </button>
            </div>
          </div>
          <div className="appointments-dashboard">
            {!sortData ? (
              <>
                <AppointmentSkeleton />
                <AppointmentSkeleton />
                <AppointmentSkeleton />
              </>
            ) : (
              sortData.map((doc) => (
                <div
                  className="appointment-dashboard hover:shadow-lg transition-all duration-300 "
                  key={doc.id}
                >
                  <div className="name-logo">
                    <div className="h-10 w-10 rounded-full bg-[#D1EAFB] flex items-center justify-center text-[#3A63EB] text-sm font-semibold shadow-sm">
                      {doc.name || doc.clientName
                        ? (doc.name || doc.clientName).slice(0, 2).toUpperCase()
                        : "??"}
                    </div>
                    <div className="name">
                      <div className="flex items-center gap-2">
                        <h2> {doc.name || doc.clientName || "??"} </h2>
                        {doc.customerNote && (
                          <button
                            type="button"
                            onClick={() =>
                              handleShowCustomerNote(doc.customerNote)
                            }
                            className="w-6 h-6 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center hover:bg-amber-100 transition-all shadow-sm border border-amber-100 animate-pulse"
                            title={t("services.viewCustomerNote")}
                          >
                            <HiOutlineChatAlt2 size={14} />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {doc.services && doc.services.length > 0 ? (
                          doc.services.map((s, i) => (
                            <span
                              key={i}
                              className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100 whitespace-nowrap"
                            >
                              {i18n.language?.startsWith("ar") && s.name_ar
                                ? s.name_ar
                                : s.name || s.service || s.serviceName}
                            </span>
                          ))
                        ) : (
                          <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100">
                            {i18n.language?.startsWith("ar") &&
                            (doc.service_ar || doc.serviceName_ar)
                              ? doc.service_ar || doc.serviceName_ar
                              : doc.service || doc.serviceName || "Unknown"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="time-date min-w-36 info-appionetment">
                    <MdAccessTime />
                    <div className="time">
                      {doc.time} | {doc.date}
                    </div>
                  </div>
                  <div className="phone min-w-20 info-appionetment">
                    <IoCallOutline className=" w-3.5 " />
                    <h3> {doc.number || doc.phone || "No Number"} </h3>
                  </div>
                  <div className="price font-semibold relative group max-w-[80px] sm:max-w-[110px] cursor-default">
                    <div className="absolute inset-0 z-10"></div>
                    <TwoDotsText
                      text={formatMoney(doc.price, currency, i18n.language)}
                      className="transition-all group-hover:text-blue-600 select-none block"
                    />
                    <div className="absolute bottom-full mb-2 end-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 bg-[#1e293b] text-white text-[13px] font-black py-2.5 px-4 rounded-xl shadow-2xl z-[100] whitespace-nowrap scale-95 group-hover:scale-100 origin-bottom-right border border-slate-700/50 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      <span dir="ltr">
                        {formatMoney(doc.price, currency, i18n.language)}
                      </span>
                    </div>
                  </div>
                  <div className="status ">
                    <span className={`${doc.status}`}>{doc.status}</span>
                  </div>
                  <div className="edite">
                    <button
                      type="button"
                      className="edite-btn"
                      onClick={() =>
                        setOpenMenuId(openMenuId === doc.id ? null : doc.id)
                      }
                    >
                      <BsThreeDots />
                    </button>
                    {openMenuId === doc.id && (
                      <div className="edite-menu">
                        <button
                          type="button"
                          className={`edite-item cursor-pointer transition-all ${doc.status === "confirmed" ? "hidden" : ""} `}
                          onClick={() => {
                            handleConfirm(
                              doc.id,
                              doc.name,
                              doc.price,
                              doc.serviceId,
                            );
                            setOpenMenuId(null);
                          }}
                        >
                          {t("common.confirm")}
                        </button>
                        <button
                          type="button"
                          className={`edite-item cursor-pointer transition-all ${doc.status === "cancelled" ? "hidden" : ""} `}
                          onClick={() => {
                            handleCancel(
                              doc.id,
                              doc.name,
                              doc.price,
                              doc.serviceId,
                            );
                            setOpenMenuId(null);
                          }}
                        >
                          {t("common.cancel")}
                        </button>
                        {/* Feature Toggle for Deletion */}
                        {/* eslint-disable-next-line no-constant-condition */}
                        {false ? (
                          <button
                            type="button"
                            className="edite-item cursor-pointer text-red-600 hover:bg-red-50 transition-all"
                            onClick={() => {
                              setOpenMenuId(null);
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
                                  deleteAppointment(
                                    doc.id,
                                    doc.serviceId,
                                    doc.price,
                                  );
                                  showToast(
                                    t("dashboard.deletedText") || "Deleted",
                                    "success",
                                  );
                                },
                              });
                            }}
                          >
                            {t("common.delete")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="edite-item cursor-not-allowed opacity-50 bg-slate-50 text-slate-400"
                            title="قريباً / Coming Soon"
                            disabled
                          >
                            {t("common.delete")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {hasMore && sortData.length > 0 && (
              <div className="flex justify-center mt-8 mb-4">
                <button
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="px-8 py-3 bg-white border border-slate-200 rounded-2xl text-sm font-bold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-all flex items-center gap-2 shadow-sm active:scale-95 disabled:opacity-50"
                >
                  {isLoadingMore ? (
                    <div className="spinner-small" />
                  ) : (
                    <BsThreeDots />
                  )}
                  {t("common.loadMore")}
                </button>
              </div>
            )}
            {sortData.length === 0 && (
              <div
                className="flex flex-col items-center justify-center py-12 px-4 text-center bg-gray-50/50 rounded-xl border-2 border-dashed border-gray-200"
                data-aos="zoom-in"
              >
                <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                  <LuCalendar className="text-4xl text-blue-500 opacity-20" />
                </div>
                <h2 className="text-xl font-bold text-gray-800 mb-2">
                  {t("dashboard.noAppointments")}
                </h2>
                <p className="text-gray-500 max-w-xs mx-auto mb-6">
                  {t("dashboard.noAppointmentsDesc")}
                </p>
                <button
                  onClick={() => openCreateModal()}
                  className="bg-blue-600 hover:bg-blue-700 cursor-pointer text-white px-6 py-2 rounded-lg font-medium transition-all shadow-md active:scale-95"
                >
                  {t("dashboard.scheduleNow")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {showCustomerNoteOverlay &&
        activeCustomerNote &&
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
                  {activeCustomerNote}
                </p>
              </div>
              <button
                onClick={() => setShowCustomerNoteOverlay(false)}
                className="w-full h-14 sm:h-16 bg-blue-600 text-white rounded-2xl sm:rounded-[1.5rem] font-black text-lg sm:text-xl hover:bg-blue-700 transition-all active:scale-[0.98] shadow-xl shadow-blue-500/20"
              >
                {t("modal.understood")}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export default InfoSection;
