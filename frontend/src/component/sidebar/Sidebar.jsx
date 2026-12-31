import "./sidebar.css";
import { createElement } from "react";
import { GoChevronLeft, GoChevronRight } from "react-icons/go";
import { MdOutlineLogout } from "react-icons/md";
import {
  CalendarClock,
  CalendarDays,
  ChartNoAxesColumn,
  Gift,
  LayoutDashboard,
  Package,
  Scissors,
  Settings,
  Star,
  Tag,
  UserRoundCog,
  UsersRound,
} from "lucide-react";
import useSidebarToggle from "./useSidebarToggle";
import { Link, useLocation } from "react-router-dom";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";

const Sidebar = () => {
  const sidestatus = useSidebarToggle((state) => state.sidebar);
  const toggle = useSidebarToggle((state) => state.togglesidebar);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const userData = useAnalyticsStore((state) => state.userData);
  const businessName =
    userData?.[0]?.name ||
    userData?.[0]?.displayName ||
    user?.displayName ||
    "";
  const userRole = user?.role || userData?.[0]?.role || "admin";
  const isReceptionist = String(userRole).toLowerCase() === "receptionist";
  const settingsPath = isReceptionist
    ? "/settings/change-password"
    : "/settings";
  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);
  const navItems = isReceptionist
    ? [
        { path: "/dashboard", Icon: LayoutDashboard, ar: "الرئيسية", en: "Home" },
        { path: "/appointments", Icon: CalendarDays, ar: "المواعيد", en: "Appointments" },
        { path: "/daily-appointments", Icon: CalendarClock, ar: "مواعيد اليوم", en: "Today's appointments" },
        { path: "/giftcards", Icon: Gift, ar: "بطاقات الهدايا", en: "Gift cards" },
      ]
    : [
        { path: "/dashboard", Icon: LayoutDashboard, ar: "الرئيسية", en: "Home" },
        { path: "/appointments", Icon: CalendarDays, ar: "المواعيد", en: "Appointments" },
        { path: "/daily-appointments", Icon: CalendarClock, ar: "مواعيد اليوم", en: "Today's appointments" },
        { path: "/clients", Icon: UsersRound, ar: "العملاء", en: "Clients" },
        { path: "/loyalty", Icon: Star, ar: "الولاء", en: "Loyalty" },
        { path: "/offers", Icon: Tag, ar: "العروض", en: "Offers" },
        { path: "/giftcards", Icon: Gift, ar: "بطاقات الهدايا", en: "Gift cards" },
        { path: "/reports", Icon: ChartNoAxesColumn, ar: "التقارير", en: "Reports" },
        { path: "/services", Icon: Scissors, ar: "الخدمات", en: "Services" },
        { path: "/packages", Icon: Package, ar: "الباقات", en: "Packages" },
        { path: "/workers", Icon: UserRoundCog, ar: "الفريق", en: "Team" },
        { path: "/settings", Icon: Settings, ar: "الإعدادات", en: "Settings" },
      ];

  return (
    <>
      {!sidestatus && (
        <div
          className="fixed inset-0 z-[999] bg-black/50 lg:hidden"
          onClick={toggle}
        />
      )}

      <div
        className={`sidebar ${sidestatus ? "hid" : ""} fixed z-[1000] transition-all duration-300 lg:transition-[width,transform]`}
      >
        <div className="aside">
          <div
            className={`side-head relative ${sidestatus ? "lg:justify-center" : ""}`}
          >
            {sidestatus && (
              <button
                onClick={toggle}
                className="absolute inset-0 hidden items-center justify-center lg:flex"
              >
                <GoChevronRight className="icn-side h-9 w-9 rounded-xl p-2 text-xl" />
              </button>
            )}
            <div
              className={`logo flex items-center gap-[10px] overflow-hidden transition-all duration-300 ${sidestatus ? "lg:max-w-0 lg:opacity-0" : "max-w-[200px] opacity-100"}`}
            >
              <img
                src="/images/logo-trimmed.png"
                alt=""
                className="sidebar-brand-mark h-[42px] w-[64px] shrink-0"
              />
              <div className="sidebar-brand-copy whitespace-nowrap">
                <span className="sidebar-brand-ar">محجز</span>
                <span className="sidebar-brand-en">MAHJZ</span>
              </div>
            </div>
            <button
              onClick={toggle}
              className={sidestatus ? "overflow-hidden lg:max-w-0 lg:opacity-0" : ""}
              aria-label={t("common.close", "Close")}
            >
              <GoChevronLeft className="icn-side h-9 w-9 rounded-xl p-2 text-xl" />
            </button>
          </div>

          <div className="sid-links">
            <div className="sidebar-links-container">
              {navItems.map(({ path, Icon, ar, en }) => (
                <div className="link" key={path}>
                  <Link
                    to={path}
                    className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive(path) ? "active" : ""}`}
                    title={sidestatus ? (isArabic ? ar : en) : undefined}
                  >
                    {createElement(Icon, { className: "icn-link" })}
                    <span
                      className={`overflow-hidden whitespace-nowrap transition-all duration-300 ${sidestatus ? "lg:max-w-0 lg:opacity-0" : "max-w-[200px] opacity-100"}`}
                    >
                      {isArabic ? ar : en}
                    </span>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="user">
          <div
            className={`user-profile transition-all duration-300 ${sidestatus ? "sidebar-user-collapsed lg:mx-auto lg:h-[50px] lg:w-[50px] lg:justify-center lg:gap-0 lg:p-0" : ""}`}
          >
            {!sidestatus && (
              <Link to={settingsPath} className="sidebar-user-identity">
                <span className="sidebar-user-avatar">
                  {user?.photoURL || userData?.[0]?.photoURL ? (
                    <img
                      src={user?.photoURL || userData?.[0]?.photoURL}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    (user?.displayName || userData?.[0]?.displayName)
                      ?.charAt(0)
                      ?.toUpperCase() || "U"
                  )}
                </span>
                <span className="sidebar-user-name" title={businessName}>
                  {businessName}
                </span>
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="sidebar-logout flex h-9 w-9 shrink-0 items-center justify-center rounded-mahj-md"
              title={t("navbar.signOut", "تسجيل الخروج")}
              aria-label={t("navbar.signOut", "تسجيل الخروج")}
            >
              <MdOutlineLogout size={17} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
