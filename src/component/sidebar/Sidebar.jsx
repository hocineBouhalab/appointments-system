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

  React.useEffect(() => {
    if (user?.uid) {
      fetchTotalUser(user.uid);
    }
  }, [fetchTotalUser, user?.uid]);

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
          <div className={`side-head ${sidestatus && "side-hid"}`}>
            {sidestatus && (
              <button onClick={toggle}>
                <GoChevronRight
                  className={`icn-side text-xl w-9 h-9 p-2 rounded-xl  `}
                />
              </button>
            )}
            <div className={` logo ${sidestatus && "hid-link"}`}>
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                <MdOutlineDashboard className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white">
                Nexus <span className="text-blue-500">Tech</span>
              </h2>
            </div>
            <button onClick={toggle}>
              <GoChevronLeft
                className={`icn-side text-xl w-9 h-9 p-2 rounded-xl ${sidestatus && "hid-link"
                  } `}
              />
            </button>
          </div>

          <div className="sid-links">
            <div className="sidebar-links-container">
              <div className="link">
                <Link to="/dashboard" className={`a ${sidestatus && "hiddd"} ${isActive("/dashboard") ? "active" : ""}`}>
                  <MdOutlineDashboard className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.dashboard')}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/appointments" className={`a ${sidestatus && "hiddd"} ${isActive('/appointments') ? "active" : ""}`}>
                  <CiCalendar className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.appointments')}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/daily-appointments" className={`a ${sidestatus && "hiddd"} ${isActive('/daily-appointments') ? "active" : ""}`}>
                  <CiCalendar className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{i18n.language === 'ar' ? 'المواعيد اليومية' : 'Daily Schedule'}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/clients" className={`a ${sidestatus && "hiddd"} ${isActive('/clients') ? "active" : ""}`}>
                  <GoPeople className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.clients')}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/loyalty" className={`a ${sidestatus && "hiddd"} ${isActive('/loyalty') ? "active" : ""}`}>
                  <div className="relative">
                    <span className="absolute -top-1 -end-1 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                    </span>
                    <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" className="icn-link" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path fill="none" d="M0 0h24v24H0V0z"></path><path d="M12 2l-5.5 9h11L12 2zm0 3.84L13.93 9h-3.87L12 5.84zM17.5 13c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5zm0 7c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5zM3 21.5h8v-8H3v8zm2-6h4v4H5v-4z"></path></svg>
                  </div>
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.loyalty')}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/offers" className={`a ${sidestatus && "hiddd"} ${isActive('/offers') ? "active" : ""}`}>
                  <IoCashOutline className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.offers') || 'Offers'}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/giftcards" className={`a ${sidestatus && "hiddd"} ${isActive('/giftcards') ? "active" : ""}`}>
                  <LuGift className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{i18n.language === 'ar' ? 'بطاقات الإهداء' : 'Gift Cards'}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/reports" className={`a ${sidestatus && "hiddd"} ${isActive('/reports') ? "active" : ""}`}>
                  <FaRegChartBar className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.reports')}</span>
                </Link>
              </div>

              <div className="link">
                <Link to="/services" className={`a ${sidestatus && "hiddd"} ${isActive('/services') ? "active" : ""}`}>
                  <FaRegFolder className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.services')}</span>
                </Link>
              </div>
              <div className="link">
                <Link to="/packages" className={`a ${sidestatus && "hiddd"} ${isActive('/packages') ? "active" : ""}`}>
                  <LuPackage className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.packages', 'Packages')}</span>
                </Link>
              </div>
              <div className="link">
                <Link to="/workers" className={`a ${sidestatus && "hiddd"} ${isActive('/workers') ? "active" : ""}`}>
                  <HiOutlineUsers className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.workers')}</span>
                </Link>
              </div>
              <div className="link">
                <Link to="/settings" className={`a ${sidestatus && "hiddd"} ${isActive('/settings') ? "active" : ""}`}>
                  <IoSettingsOutline className="icn-link" />
                  <span className={`${sidestatus && "hid-link"}`}>{t('sidebar.settings')}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="user">
          <div className={`user-profile ${sidestatus && "hiddd-user"} `}>
            <Link to="/settings" className={`cursor-pointer ${sidestatus ? "flex items-center justify-center w-full" : ""}`}>
              {userData[0]?.photoURL ? (
                <div className={`rounded-xl overflow-hidden shadow-lg shadow-blue-500/30 transition-transform hover:scale-105 active:scale-95 ring-2 ring-blue-500/30 ${sidestatus ? "w-9 h-9" : "w-10 h-10"}`}>
                  <img src={userData[0].photoURL} alt="Profile" className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className={`bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30 transition-transform hover:scale-105 active:scale-95 font-bold text-sm ${sidestatus ? "w-9 h-9" : "w-10 h-10"}`}>
                  {userData[0]?.displayName?.charAt(0)?.toUpperCase() || user?.displayName?.charAt(0)?.toUpperCase() || "U"}
                </div>
              )}
            </Link>
            <div className={`user-name ${sidestatus && "hid-link"} `}>
              <h4 className="w-full overflow-hidden">{userData[0]?.displayName ? (userData[0].displayName.charAt(0).toUpperCase() + userData[0].displayName.slice(1)) : (user?.displayName || "User")}</h4>
              <h5>{t('sidebar.admin')}</h5>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
