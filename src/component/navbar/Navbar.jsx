import React, { useState, useEffect } from "react";
import "./navbar.css";
import { CiSearch } from "react-icons/ci";
import { IoIosAdd } from "react-icons/io";
import { FaRegBell } from "react-icons/fa6";
import useAppointmentsStore from "../../store/appointmentsStore";
import useNotificationsStore from "../../store/notificationsStore";
import useAuthStore from "../../store/useAuthStore";
import { FiLogOut } from "react-icons/fi";
import useSidebarToggle from "../sidebar/useSidebarToggle";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";
import { IoLanguageOutline } from "react-icons/io5";
import { IoMenuOutline } from "react-icons/io5";
import useClientsStore from "../../store/clientsStore";
import useServiceStore from "../../store/serviceStore";
import useWorkersStore from "../../store/workersStore";

const Navbar = () => {
  const openCreateModal = useAppointmentsStore((state) => state.openCreateModal)
  const ToggleNotification = useNotificationsStore(
    (state) => state.ToggleNotification,
  );
  const notification = useNotificationsStore((state) => state.notification);
  const searchAppointments = useAppointmentsStore(
    (state) => state.searchAppointments,
  );
  const user = useAuthStore((state) => state.user);
  const sidestatus = useSidebarToggle((state) => state.sidebar);
  const toggleSidebar = useSidebarToggle((state) => state.togglesidebar);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const notificationsEnabled = userData?.notificationsEnabled ?? true;
  const { t, i18n } = useTranslation();

  const notificationFiltred = notification.filter(
    (not) => not.uid === user.uid,
  );
  const logout = useAuthStore((state) => state.logout);

  const ModulAdd = useAppointmentsStore((state) => state.Modul);
  const notificationModul = useNotificationsStore(
    (state) => state.notificationModul,
  );
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const scroll = isLogoutModalOpen || notificationModul || ModulAdd;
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
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const fetchWorkers = useWorkersStore((state) => state.fetchWorkers);
  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

  useEffect(() => {
    if (businessUid) {
      const unsubApp = fetchAppoint(businessUid);
      const unsubCli = fetchClient(businessUid);
      const unsubSer = fetchService();
      const unsubCat = fetchCategory();
      const unsubUser = fetchTotalUser(businessUid);
      const unsubWorkers = fetchWorkers();
      
      return () => {
        if (unsubApp) unsubApp();
        if (unsubCli) unsubCli();
        if (unsubSer) unsubSer();
        if (unsubCat) unsubCat();
        if (unsubUser) unsubUser();
        if (unsubWorkers) unsubWorkers();
      };
    }
  }, [businessUid, fetchAppoint, fetchClient, fetchService, fetchCategory, fetchTotalUser, fetchWorkers]);

  const toggleLanguage = () => {
    const newLang = i18n.language === 'ar' ? 'en' : 'ar';
    i18n.changeLanguage(newLang);
  };


  return (
    <>
      <div
        className="navbar flex items-center justify-between gap-2 md:gap-6 transition-all duration-300"
      >
        <div className="flex items-center gap-2 md:gap-4 flex-none">
          <button
            onClick={toggleSidebar}
            className="flex justify-center items-center w-10 h-10 bg-[#0F1729] shrink-0 text-white rounded-lg lg:hidden transition-all duration-300 shadow-md"
          >
            <IoMenuOutline size={22} />
          </button>

          <div
            className={`search-bar relative flex items-center transition-all w-[150px] sm:w-[240px] md:w-[320px] lg:w-[480px]`}
          >
            <CiSearch
              style={{ insetInlineStart: "14px" }}
              className="absolute text-slate-400 text-[18px] shrink-0"
            />
            <input
              className="w-full"
              style={{
                paddingInlineStart: '42px',
                paddingInlineEnd: '16px'
              }}
              type="text"
              placeholder={t('navbar.search')}
              onChange={(e) => searchAppointments(e.target.value)}
            />
          </div>
        </div>


        <div className="Add-btn flex items-center gap-2 lg:gap-5 shrink-0">
          <button
            onClick={toggleLanguage}
            className="lang-toggle-btn flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/50 border border-slate-700/50 text-slate-300 hover:bg-slate-700/60 hover:text-white transition-all text-xs font-bold cursor-pointer"
            title={t('navbar.lang')}
          >
            <IoLanguageOutline size={16} />
            <span className="sm:inline hidden whitespace-nowrap">{t('navbar.lang')}</span>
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
            onClick={() => {
              console.log("🔵 NAVBAR - openCreateModal clicked");
              openCreateModal();
            }}
            className="flex items-center justify-center w-auto min-w-10.5 lg:w-47.5 px-2 lg:px-0"
          >
            <IoIosAdd className="icn-add" />
            <span className="lg:inline">{t('navbar.newAppointment')}</span>
          </button>

          <FiLogOut
            onClick={() => setIsLogoutModalOpen(true)}
            className="logout-icn m-0"
          />
        </div>
      </div>

      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-2000 flex items-center justify-center p-4" data-aos="fade">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setIsLogoutModalOpen(false)}
          ></div>
          <div className="relative bg-white w-full max-w-sm rounded-3xl p-8 shadow-2xl text-center" data-aos="zoom-in" data-aos-delay="60">
            <h3 className="text-2xl font-bold text-slate-800 mb-3">{t('navbar.signOut')}</h3>
            <p className="text-slate-500 mb-8">
              {t('navbar.signOutConfirm')}
            </p>
            <div className="flex gap-4">
              <button
                onClick={async () => {
                  setIsLogoutModalOpen(false);
                  await logout();
                }}
                className="flex-1 px-6 py-3 rounded-2xl border-2 cursor-pointer border-slate-100 font-semibold"
              >
                {t('common.yes')}
              </button>
              <button
                onClick={() => setIsLogoutModalOpen(false)}
                className="flex-1 px-6 py-3 rounded-2xl cursor-pointer bg-red-500 text-white font-semibold"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
