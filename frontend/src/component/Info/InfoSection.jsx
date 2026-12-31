import React, { useEffect, useState, useRef, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import "./info.css";
import useUiStore from "../../store/uiStore";
import { LuCalendar } from "react-icons/lu";
import { FaArrowTrendUp } from "react-icons/fa6";
import { GoPeople } from "react-icons/go";
import { MdAccessTime } from "react-icons/md";
import { IoCallOutline } from "react-icons/io5";
import { BsThreeDots } from "react-icons/bs";
import { HiOutlineChatAlt2 } from "react-icons/hi";
import useAppointmentsStore from "../../store/appointmentsStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useWorkersStore from "../../store/workersStore";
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
  const isArabic = i18n.language?.startsWith("ar");
  const { showConfirm, showToast } = useUiStore();
  const openCreateModal = useAppointmentsStore(
    (state) => state.openCreateModal,
  );

  const data2 = useAppointmentsStore((state) => state.filteredData); // القائمة المرئية (المفلترة والمجزأة)
  const allAppointments = useAppointmentsStore(
    (state) => state.allDataForAnalytics,
  );
  const teamMembers = useWorkersStore((state) => state.workers);
  const isFetchingAppointments = useAppointmentsStore(
    (state) => state.isFetchingAppointments,
  );
  const appointmentsError = useAppointmentsStore(
    (state) => state.appointmentsError,
  );
  const userInfo = useAuthStore((state) => state.user);
  const user = userInfo?.user;
  const businessUid =
    user?.businessUid ||
    user?.primaryAccountUid ||
    user?.businessId ||
    user?.id ||
    null;

  const confirmBtn = useAppointmentsStore((state) => state.confirmBtn);
  const cancelBtn = useAppointmentsStore((state) => state.cancelBtn);
  const filterByStatus = useAppointmentsStore((state) => state.filterByStatus);

  const sortData = [...data2].sort((a, b) => {
    const getSortValue = (doc) => {
      const dateValue = `${doc?.date || ""}T${String(doc?.time || "00:00").padStart(5, "0")}:00`;
      const parsed = new Date(dateValue).getTime();
      return Number.isNaN(parsed) ? 0 : parsed;
    };
    return getSortValue(b) - getSortValue(a);
  });

  const statusBreakdown = useAnalyticsStore((state) => state.statusBreakdown);
  const confirmedCount = Number(statusBreakdown.confirmed || 0);
  const pendingCount = Number(statusBreakdown.pending || 0);
  const totalAppointments = useAnalyticsStore(
    (state) => state.totalAppointments,
  );
  const totalClients = useAnalyticsStore((state) => state.totalClients);
  const newClientsToday = useAnalyticsStore((state) => state.newClientsToday);
  const growthMonthPercent = useAnalyticsStore(
    (state) => state.growthMonthPercent,
  );
  const fetchSummaryReport = useAnalyticsStore(
    (state) => state.fetchSummaryReport,
  );
  const growthPercent = useAnalyticsStore((state) => state.growthPercent);
  const isLoadingSummary = useAnalyticsStore(
    (state) => state.isLoadingSummary,
  );

  const deleteAppointment = useAppointmentsStore(
    (state) => state.deleteAppointment,
  );

  const total = useAnalyticsStore((state) => state.total);
  const currency = useAnalyticsStore((state) => state.currency);
  const normalizedCurrency = String(currency || "").trim().toLowerCase();
  const revenueCurrencySymbol =
    normalizedCurrency === "mad" ||
    normalizedCurrency === "درهم" ||
    normalizedCurrency === "د.م" ||
    normalizedCurrency === "د.م."
      ? "د.م."
      : getCurrencySymbol(currency);
  useEffect(() => {
    if (businessUid) {
      fetchSummaryReport();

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

    }
  }, [businessUid, fetchSummaryReport, showConfirm, t]);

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
      const confirmed = await confirmBtn(id, {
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
      if (confirmed) {
        showToast(t("notifications.confirmedAppointment"), "success");
      }
    } catch (err) {
      console.error("Confirm error:", err);
      showToast(t("common.error"), "error");
    }
  };

  const handleCancel = async (id, name, price) => {
    try {
      const cancelled = await cancelBtn(id, {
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
      if (cancelled) {
        showToast(t("notifications.cancelledAppointment"), "warning");
      }
    } catch (err) {
      console.error("Cancel error:", err);
      showToast(t("common.error"), "error");
    }
  };

  const isInitialLoading = !user || isFetchingAppointments;

  if (isInitialLoading) {
    return (
      <div className="flex min-h-[calc(100dvh-70px)] w-full flex-col items-center justify-center bg-white">
        <div className="relative">
          <div className="h-16 w-16 animate-spin rounded-full border-4 border-mahj-violet/20 border-t-mahj-violet"></div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-8 w-8 animate-pulse rounded-full bg-mahj-violet/10"></div>
          </div>
        </div>
        <p className="mt-4 animate-pulse font-medium text-mahj-muted">
          {t("dashboard.loadingDashboard")}
        </p>
      </div>
    );
  }
  return (
    <>
      <div className="info" data-aos="fade-up">
        <div className="info-head" data-aos="fade-up">
          <div className="carts">
            <div
              className="card shadow-lg "
              data-aos="zoom-in"
              data-aos-delay="0"
            >
              <div className="card-decoration"></div>
              <div className="card-info">
                <h4>{t("dashboard.totalAppointments")}</h4>
                <h1>{isLoadingSummary ? "—" : totalAppointments}</h1>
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
                <h1>{isLoadingSummary ? "—" : confirmedCount}</h1>
                <h3 className="text-gray-500 font-medium text-sm ">
                  {pendingCount} {t("dashboard.pending")}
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
                <h1>{isLoadingSummary ? "—" : totalClients}</h1>
                <p>
                  +{newClientsToday} {t("common.new")}{" "}
                  {newClientsToday === 1
                    ? t("dashboard.client")
                    : t("dashboard.clients")}{" "}
                  {t("common.thisDay")}
                </p>
              </div>
              <GoPeople className="icn-calen" />
            </div>
            <div
              className="card revenue-stat-card shadow-lg"
              data-aos="zoom-in"
              data-aos-delay="300"
            >
              <div className="card-decoration"></div>
              <div className="card-info">
                <h4>{t("dashboard.revenue")}</h4>
                <div className="relative group w-full min-w-0 cursor-default">
                  <div className="absolute inset-0 z-10"></div>
                  <TwoDotsText
                    text={
                      isLoadingSummary
                        ? "—"
                        : Number(total || 0).toLocaleString("en-US")
                    }
                    className="transition-all group-hover:text-blue-600 select-none block"
                  />
                  <div className="absolute top-full mt-2 start-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 bg-[#1e293b] text-white text-[13px] font-black py-2.5 px-4 rounded-xl shadow-2xl z-[100] whitespace-nowrap scale-95 group-hover:scale-100 origin-top-left border border-slate-700/50 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    <span dir="ltr">
                      {isLoadingSummary
                        ? "—"
                        : formatMoney(total || 0, currency, i18n.language)}
                    </span>
                  </div>
                </div>
                <p>
                  {growthPercent > 0 && "+"}
                  {growthPercent}% {t("common.growthFromLastMonth")}
                </p>
              </div>
              <div className="icn-calen revenue-currency" aria-label={revenueCurrencySymbol}>
                {revenueCurrencySymbol}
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
          <div className="dashboard-workspace">
          <div className="appointments-dashboard">
            {isFetchingAppointments ? (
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
                              {i18n.language?.startsWith("ar") &&
                                s?.service?.name_ar
                                ? s?.service?.name_ar
                                : s?.service?.name || s?.serviceName}
                            </span>
                          ))
                        ) : (
                          <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[9px] font-black rounded border border-blue-100">
                            {i18n.language?.startsWith("ar") &&
                              (doc.service_ar || doc.service)
                              ? doc.service_ar || doc.service
                              : doc.service || "Unknown"}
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
                            handleConfirm(doc.id, doc.name, doc.price);
                            setOpenMenuId(null);
                          }}
                        >
                          {t("common.confirm")}
                        </button>
                        <button
                          type="button"
                          className={`edite-item cursor-pointer transition-all ${doc.status === "cancelled" ? "hidden" : ""} `}
                          onClick={() => {
                            handleCancel(doc.id, doc.name, doc.price);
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
            {!isFetchingAppointments && appointmentsError && (
              <div className="flex flex-col items-center justify-center py-10 px-4 text-center rounded-xl border border-red-100 bg-red-50/60">
                <h2 className="text-base font-bold text-red-700">
                  {t("reports.error", "Error")}
                </h2>
                <p className="mt-2 text-sm text-red-600">{appointmentsError}</p>
              </div>
            )}
            {!isFetchingAppointments && !appointmentsError && sortData.length === 0 && (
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
          <aside className="dashboard-aside" aria-label={isArabic ? "ملخص اليوم" : "Today's summary"}>
            <div className="dashboard-team-card">
              <div className="dashboard-aside-head">
                <h2>{isArabic ? "الفريق اليوم" : "Team today"}</h2>
                <span>{isArabic ? "عدد المواعيد" : "Appointments"}</span>
              </div>
              {(() => {
                const todayKey = (() => {
                  const now = new Date();
                  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                })();
                const todaysAppointments = (allAppointments || []).filter(
                  (app) =>
                    app.date === todayKey &&
                    app.status !== "cancelled",
                );
                const workerCounts = todaysAppointments.reduce((acc, app) => {
                  const names = (app.services || [])
                    .map((service) => service.workerName || service.worker?.name)
                    .filter(Boolean);
                  const appNames = names.length
                    ? [...new Set(names)]
                    : app.workerName
                      ? [app.workerName]
                      : [];
                  appNames.forEach((name) => {
                    acc[name] = (acc[name] || 0) + 1;
                  });
                  return acc;
                }, {});
                const workers = Object.entries(workerCounts)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 5);
                if (workers.length === 0) {
                  return (
                    <p className="text-xs font-bold text-mahj-muted">
                      {isArabic ? "لا توجد عاملات لديها مواعيد اليوم" : "No staff appointments today"}
                    </p>
                  );
                }
                return workers.map(([name, count]) => {
                  const teamMember = teamMembers.find(
                    (worker) =>
                      worker.name === name || worker.name_en === name,
                  );
                  return (
                    <div className="dashboard-team-row" key={name}>
                      <span className="dashboard-team-avatar">
                        {teamMember?.photo ? (
                          <img src={teamMember.photo} alt="" />
                        ) : (
                          name.trim().charAt(0).toLocaleUpperCase()
                        )}
                      </span>
                      <div className="dashboard-team-meta">
                        <span className="dashboard-team-name">{name}</span>
                        <div
                          className="dashboard-team-progress"
                          role="progressbar"
                          aria-label={
                            isArabic
                              ? `${name}: ${count} من ${todaysAppointments.length} موعد`
                              : `${name}: ${count} of ${todaysAppointments.length} appointments`
                          }
                          aria-valuemin={0}
                          aria-valuemax={todaysAppointments.length}
                          aria-valuenow={count}
                        >
                          <span
                            style={{
                              width: `${Math.min(
                                (count / todaysAppointments.length) * 100,
                                100,
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                      <strong>
                        {count}
                        <small>/{todaysAppointments.length}</small>
                      </strong>
                    </div>
                  );
                });
              })()}
            </div>
            <div className="dashboard-revenue-card">
              <div className="dashboard-revenue-label">
                <LuCalendar className="text-mahj-violet" size={18} />
                <span>{isArabic ? "صورة اليوم" : "Today's overview"}</span>
              </div>
              <strong className="dashboard-revenue-value">
                {isLoadingSummary
                  ? "—"
                  : formatMoney(
                      (allAppointments || [])
                        .filter((app) => {
                          const now = new Date();
                          const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                          return app.date === todayKey && app.status === "confirmed";
                        })
                        .reduce((sum, app) => sum + Number(app.price || 0), 0),
                      currency,
                      i18n.language,
                    )}
              </strong>
              <p>
                {isArabic
                  ? `${(allAppointments || []).filter((app) => {
                      const now = new Date();
                      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                      return app.date === todayKey && app.status === "confirmed";
                    }).length} موعدًا مؤكدًا`
                  : `${(allAppointments || []).filter((app) => {
                      const now = new Date();
                      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
                      return app.date === todayKey && app.status === "confirmed";
                    }).length} appointments confirmed`}
              </p>
              <span className="dashboard-revenue-note">
                {isArabic ? "تعمل الإحصاءات من الحجوزات المؤكدة" : "Based on confirmed appointments"}
              </span>
            </div>
          </aside>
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
