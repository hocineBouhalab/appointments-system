import React from "react";
import "./sidebar.css";
import { GoChevronLeft, GoChevronRight, GoPeople } from "react-icons/go";
import { HiOutlineUsers } from "react-icons/hi2";
import { MdOutlineDashboard } from "react-icons/md";
import { CiCalendar } from "react-icons/ci";
import { FaRegChartBar, FaRegFolder } from "react-icons/fa";
import { FiNavigation2 } from "react-icons/fi";
import { IoMenuOutline, IoCashOutline } from "react-icons/io5";
import useSidebarToggle from "./useSidebarToggle";
import { useLocation, Link } from "react-router-dom";
import useAuthStore from "../../store/useAuthStore";
import { IoSettingsOutline } from "react-icons/io5";
import { LuGift, LuPackage } from "react-icons/lu";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";

const Sidebar = () => {
  const sidestatus = useSidebarToggle((state) => state.sidebar);
  const toggle = useSidebarToggle((state) => state.togglesidebar);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const isActive = (path) => location.pathname === path;
  const { t, i18n } = useTranslation();

  const userData = useAnalyticsStore((state) => state.userData);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const userRole = user?.role || userData?.[0]?.role || "admin";
  const isReceptionist = String(userRole).toLowerCase() === "receptionist";

  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

  React.useEffect(() => {
    if (businessUid) {
      fetchTotalUser(businessUid);
    }
  }, [fetchTotalUser, businessUid]);

  return (
    <>

      {!sidestatus && (
        <div
          className="fixed inset-0 bg-black/50 z-[999] lg:hidden"
          onClick={toggle}
        />
      )}

      <div className={`sidebar ${sidestatus && "hid"} 
        fixed z-[1000] transition-all duration-300 lg:transition-[width,transform]`}
      >
        <div className="aside">
          <div className={`side-head relative ${sidestatus ? "lg:justify-center" : ""}`}>
            {sidestatus && (
              <button onClick={toggle} className="hidden lg:flex absolute inset-0 items-center justify-center">
                <GoChevronRight
                  className={`icn-side text-xl w-9 h-9 p-2 rounded-xl`}
                />
              </button>
            )}
            <div className={`logo flex gap-[10px] items-center transition-all duration-300 overflow-hidden ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>
              <div className="w-10 h-10 bg-gradient-primary rounded-xl flex items-center justify-center text-white shadow-glow shrink-0">
                <MdOutlineDashboard className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white whitespace-nowrap">
                Nexus <span className="text-primary-light">Tech</span>
              </h2>
            </div>
            <button onClick={toggle} className={`${sidestatus ? "lg:opacity-0 lg:max-w-0 overflow-hidden" : ""}`}>
              <GoChevronLeft
                className={`icn-side text-xl w-9 h-9 p-2 rounded-xl`}
              />
            </button>
          </div>

          <div className="sid-links">
            <div className="sidebar-links-container">
              {(!isReceptionist ? (
                <>
                  <div className="link">
                    <Link to="/dashboard" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive("/dashboard") ? "active" : ""}`}>
                      <MdOutlineDashboard className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.dashboard')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/appointments" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/appointments') ? "active" : ""}`}>
                      <CiCalendar className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.appointments')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/daily-appointments" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/daily-appointments') ? "active" : ""}`}>
                      <CiCalendar className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{i18n.language === 'ar' ? 'المواعيد اليومية' : 'Daily Schedule'}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/clients" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/clients') ? "active" : ""}`}>
                      <GoPeople className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.clients')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/loyalty" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/loyalty') ? "active" : ""}`}>
                      <div className="relative">
                        <span className="absolute -top-1 -end-1 flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-warning"></span>
                        </span>
                        <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" className="icn-link" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path fill="none" d="M0 0h24v24H0V0z"></path><path d="M12 2l-5.5 9h11L12 2zm0 3.84L13.93 9h-3.87L12 5.84zM17.5 13c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5zm0 7c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5zM3 21.5h8v-8H3v8zm2-6h4v4H5v-4z"></path></svg>
                      </div>
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.loyalty')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/offers" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/offers') ? "active" : ""}`}>
                      <IoCashOutline className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.offers') || 'Offers'}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/giftcards" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/giftcards') ? "active" : ""}`}>
                      <LuGift className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{i18n.language === 'ar' ? 'بطاقات الإهداء' : 'Gift Cards'}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/reports" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/reports') ? "active" : ""}`}>
                      <FaRegChartBar className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.reports')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/services" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/services') ? "active" : ""}`}>
                      <FaRegFolder className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.services')}</span>
                    </Link>
                  </div>
                  <div className="link">
                    <Link to="/packages" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/packages') ? "active" : ""}`}>
                      <LuPackage className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.packages', 'Packages')}</span>
                    </Link>
                  </div>
                  <div className="link">
                    <Link to="/workers" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/workers') ? "active" : ""}`}>
                      <HiOutlineUsers className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.workers')}</span>
                    </Link>
                  </div>
                  <div className="link">
                    <Link to="/settings" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/settings') ? "active" : ""}`}>
                      <IoSettingsOutline className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.settings')}</span>
                    </Link>
                  </div>
                  <div className="link">
                    <Link to="/staff-accounts" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/staff-accounts') ? "active" : ""}`}>
                      <IoSettingsOutline className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>حسابات الموظفين</span>
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <div className="link">
                    <Link to="/dashboard" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/dashboard') ? "active" : ""}`}>
                      <MdOutlineDashboard className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.dashboard')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/appointments" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/appointments') ? "active" : ""}`}>
                      <CiCalendar className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{t('sidebar.appointments')}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/daily-appointments" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/daily-appointments') ? "active" : ""}`}>
                      <CiCalendar className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{i18n.language === 'ar' ? 'المواعيد اليومية' : 'Daily Schedule'}</span>
                    </Link>
                  </div>

                  <div className="link">
                    <Link to="/giftcards" className={`a ${sidestatus ? "lg:justify-center lg:px-0" : ""} ${isActive('/giftcards') ? "active" : ""}`}>
                      <LuGift className="icn-link" />
                      <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[200px]"}`}>{i18n.language === 'ar' ? 'بطاقات الإهداء' : 'Gift Cards'}</span>
                    </Link>
                  </div>
                </>
              ))}
            </div>
          </div>
        </div>

        <div className="user">
          <div className={`user-profile transition-all duration-300 overflow-hidden ${sidestatus ? "lg:justify-center lg:p-0 lg:gap-0 lg:w-[50px] lg:h-[50px] lg:mx-auto" : "w-[90%] h-[80%] px-[15px] gap-[13px]"}`}>
            <Link to="/settings" className={`cursor-pointer shrink-0 ${sidestatus ? "lg:flex lg:items-center lg:justify-center lg:w-full lg:h-full" : ""}`}>
              {(user?.photoURL || userData[0]?.photoURL) ? (
                <div className={`rounded-xl overflow-hidden shadow-glow transition-all ring-2 ring-primary/30 shrink-0 ${sidestatus ? "lg:w-9 lg:h-9 w-10 h-10" : "w-10 h-10"}`}>
                  <img src={user?.photoURL || userData[0]?.photoURL} alt="Profile" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className={`bg-gradient-primary rounded-xl flex items-center justify-center text-white shadow-glow transition-all shrink-0 font-bold text-sm ${sidestatus ? "lg:w-9 lg:h-9 w-10 h-10" : "w-10 h-10"}`}>
                  {(user?.displayName || userData[0]?.displayName)?.charAt(0)?.toUpperCase() || "U"}
                </div>
              )}
            </Link>
            <div className={`user-name transition-all duration-300 flex flex-col justify-center overflow-hidden whitespace-nowrap ${sidestatus ? "lg:opacity-0 lg:max-w-0" : "opacity-100 max-w-[150px]"}`}>
              <h4 className="w-full overflow-hidden truncate">{(user?.displayName || userData[0]?.displayName || "User").charAt(0).toUpperCase() + (user?.displayName || userData[0]?.displayName || "User").slice(1)}</h4>
              <h5>{isReceptionist ? "Receptionist" : t('sidebar.admin')}</h5>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
