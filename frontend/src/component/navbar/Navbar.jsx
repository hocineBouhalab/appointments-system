import React, { useEffect } from "react";
import "./navbar.css";
import { IoIosAdd } from "react-icons/io";
import { FaRegBell } from "react-icons/fa6";
import useAppointmentsStore from "../../store/appointmentsStore";
import useNotificationsStore from "../../store/notificationsStore";
import useAuthStore from "../../store/useAuthStore";
import useSidebarToggle from "../sidebar/useSidebarToggle";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";
import { IoMenuOutline } from "react-icons/io5";
import useClientsStore from "../../store/clientsStore";
import useServiceStore from "../../store/serviceStore";
import useWorkersStore from "../../store/workersStore";
import { useLocation, useNavigate } from "react-router-dom";
import { LuCalendarDays, LuStar } from "react-icons/lu";

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isSettingsPage = location.pathname.startsWith("/settings");
  const [now, setNow] = React.useState(() => new Date());
  const isAfternoon = now.getHours() >= 12;
  const [isScrolled, setIsScrolled] = React.useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const updateScrolledState = () => setIsScrolled(window.scrollY > 4);
    updateScrolledState();
    window.addEventListener("scroll", updateScrolledState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrolledState);
  }, []);
  const openCreateModal = useAppointmentsStore((state) => state.openCreateModal)
  const ToggleNotification = useNotificationsStore(
    (state) => state.ToggleNotification,
  );
  const notification = useNotificationsStore((state) => state.notification);
  const user = useAuthStore((state) => state.user);
  const toggleSidebar = useSidebarToggle((state) => state.togglesidebar);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const notificationsEnabled = userData?.notificationsEnabled ?? true;
  const salonRating = Number(userData?.rating || 0);
  const salonReviewCount = Number(userData?.reviews || 0);
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const dateLocale = isArabic ? "ar-SA-u-nu-latn" : "en-US";
  const welcomeTitle = isSettingsPage
    ? t("settings.headerTitle", "Settings")
    : isArabic
      ? `${isAfternoon ? "مساء الخير" : "صباح الخير"}، ${user?.displayName || userData?.displayName || "مرحبًا"}`
      : `${isAfternoon ? "Good evening" : "Good morning"}, ${user?.displayName || userData?.displayName || "Welcome"}`;
  const welcomeDescription = isSettingsPage
    ? t("settings.headerDesc", "Manage your account settings and preferences")
    : `${now.toLocaleDateString(dateLocale, {
        weekday: "long",
        year: "numeric",
        month: "short",
        day: "numeric",
      })} · ${now.toLocaleTimeString(dateLocale, {
        hour: "2-digit",
        minute: "2-digit",
      })}`;

  const notificationFiltred = notification.filter(
    (not) => not.uid === user.uid,
  );

  const ModulAdd = useAppointmentsStore((state) => state.Modul);
  const notificationModul = useNotificationsStore(
    (state) => state.notificationModul,
  );
  const scroll = notificationModul || ModulAdd;
  useEffect(() => {
    const handleScroll = () => {
      document.body.style.overflow = scroll ? "hidden" : "";
    };
    handleScroll();
    return () => {
      document.body.style.overflow = "";
    };
  }, [scroll]);

  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const fetchService = useServiceStore((state) => state.fetchService);
  const fetchCategory = useServiceStore((state) => state.fetchCategory);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);
  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

  useEffect(() => {
    if (businessUid) {
      const unsubApp = fetchAppoint(businessUid);
      const unsubCli = fetchClient(businessUid);
      const unsubSer = fetchService();
      const unsubCat = fetchCategory();
      const unsubWorkers = fetchWorkers();
      
      return () => {
        if (unsubApp) unsubApp();
        if (unsubCli) unsubCli();
        if (unsubSer) unsubSer();
        if (unsubCat) unsubCat();
        if (unsubWorkers) unsubWorkers();
      };
    }
  }, [businessUid, fetchAppoint, fetchClient, fetchService, fetchCategory, fetchWorkers]);

  return (
    <>
      <div
        className={`navbar${isScrolled ? " is-scrolled" : ""} flex items-center justify-between gap-2 md:gap-6 transition-all duration-300`}
      >
        <div className="navbar-mobile-top">
          <div className="navbar-mobile-tools">
            <button
              onClick={toggleSidebar}
              className="navbar-mobile-menu"
              aria-label={t("common.open", "Open menu")}
            >
              <IoMenuOutline size={19} />
            </button>
          </div>
          <div className="navbar-mobile-brand" dir="rtl">
            <img src="/images/logo-trimmed.png" alt="" />
            <span>محجز</span>
          </div>
        </div>

        <div className="navbar-greeting-group flex items-center gap-3 md:gap-4 flex-none">
          <button
            onClick={toggleSidebar}
            className="navbar-tablet-menu"
            aria-label={t("common.open", "Open menu")}
          >
            <IoMenuOutline size={22} />
          </button>
          <div
            className={`navbar-welcome${isSettingsPage ? " navbar-welcome-settings" : ""}`}
            dir={isArabic ? "rtl" : "ltr"}
          >
            <div>
              <strong>{welcomeTitle}</strong>
              <span>{welcomeDescription}</span>
            </div>
          </div>
        </div>

        <div className="Add-btn flex items-center gap-2 lg:gap-5 shrink-0">
          {salonRating > 0 && (
            <button
              type="button"
              className="navbar-rating"
              title={i18n.language === "ar" ? "تقييم الصالون" : "Salon rating"}
            >
              <LuStar size={16} className="fill-mahj-clay text-mahj-clay" />
              <span className="font-black">{salonRating.toFixed(1)}</span>
              {salonReviewCount > 0 && (
                <span className="hidden xl:inline text-mahj-muted">({salonReviewCount})</span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate("/daily-appointments")}
            className="navbar-daily"
            title={i18n.language === "ar" ? "دفتر اليوم" : "Daily schedule"}
          >
            <LuCalendarDays size={17} />
            <span className="hidden lg:inline">
              {i18n.language === "ar" ? "دفتر اليوم" : "Today"}
            </span>
          </button>

          <div className="notification relative">
            {notificationsEnabled && notificationFiltred?.length > 0 && (
              <span className="red-note">{notificationFiltred.length}</span>
            )}
            <span
              onClick={() => {
                if (notificationsEnabled) {
                  ToggleNotification();
                }
              }}
              className={`icn-bell ${notificationsEnabled ? "cursor-pointer" : "opacity-45 cursor-not-allowed"} ${notificationsEnabled && notificationFiltred?.length > 0 ? "icn-notification" : ""}`}
            >
              <FaRegBell />
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              console.log("🔵 NAVBAR - openCreateModal clicked");
              openCreateModal();
            }}
            className="navbar-new-appointment flex items-center justify-center w-auto min-w-10.5 lg:w-47.5 px-2 lg:px-0"
          >
            <IoIosAdd className="icn-add" />
            <span className="lg:inline">{t('navbar.newAppointment')}</span>
          </button>

        </div>
      </div>
    </>
  );
};

export default Navbar;
