import { createElement } from "react";
import { CalendarDays, LayoutDashboard, Menu, UsersRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useSidebarToggle from "./useSidebarToggle";

const MobileBottomNav = () => {
  const location = useLocation();
  const { i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const userData = useAnalyticsStore((state) => state.userData);
  const toggleSidebar = useSidebarToggle((state) => state.togglesidebar);
  const sidebarIsHidden = useSidebarToggle((state) => state.sidebar);
  const userRole = user?.role || userData?.[0]?.role || "admin";
  const isReceptionist = String(userRole).toLowerCase() === "receptionist";
  const isArabic = i18n.language?.startsWith("ar");

  const navItems = [
    {
      path: "/dashboard",
      Icon: LayoutDashboard,
      ar: "الرئيسية",
      en: "Home",
    },
    {
      path: "/appointments",
      Icon: CalendarDays,
      ar: "المواعيد",
      en: "Appointments",
    },
    isReceptionist
      ? {
          path: "/daily-appointments",
          Icon: CalendarDays,
          ar: "مواعيد اليوم",
          en: "Today",
        }
      : {
          path: "/clients",
          Icon: UsersRound,
          ar: "العملاء",
          en: "Clients",
        },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label={isArabic ? "التنقل الرئيسي" : "Main navigation"}>
      {navItems.map(({ path, Icon, ar, en }) => {
        const isActive =
          location.pathname === path || location.pathname.startsWith(`${path}/`);

        return (
          <Link
            key={path}
            to={path}
            className={`mobile-bottom-nav-item${isActive ? " active" : ""}`}
            aria-current={isActive ? "page" : undefined}
          >
            {createElement(Icon, { "aria-hidden": true })}
            <span>{isArabic ? ar : en}</span>
          </Link>
        );
      })}
      <button
        type="button"
        className="mobile-bottom-nav-item"
        onClick={toggleSidebar}
        aria-expanded={!sidebarIsHidden}
        aria-label={isArabic ? "المزيد" : "More"}
      >
        <Menu aria-hidden="true" />
        <span>{isArabic ? "المزيد" : "More"}</span>
      </button>
    </nav>
  );
};

export default MobileBottomNav;
