import "./App.css";
import Modul from "./component/Info/Modul";
import Navbar from "./component/navbar/Navbar";
import Sidebar from "./component/sidebar/Sidebar";
import useNotificationsStore from "./store/notificationsStore";
import NotificationPanel from "./component/Info/Notification";
import useAuthStore from "./store/useAuthStore";
import Toaster from "./component/ui/Toaster";
import ConfirmModal from "./component/ui/ConfirmModal";
import OfflineWarning from "./component/ui/OfflineWarning";
import { lazy, Suspense, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { browserLocalPersistence, setPersistence } from "firebase/auth";
import { auth } from "./firebase";
import AOS from "aos";
import useAppointmentsStore from "./store/appointmentsStore";
import useServiceStore from "./store/serviceStore";
import useWorkersStore from "./store/workersStore";
import ServiceModal from "./component/servicees/ServiceModul";
import WorkerModal from "./component/workers/WorkerModal";
import Settings from "./component/settings/Settings";
import ErrorBoundary from "./component/ErrorBoundary";
import SuspendedAccount from "./login/SuspendedAccount";
import useAnalyticsStore from "./store/analyticsStore";
import { APP_CONFIG } from "./config"; // ✅ استيراد الإعدادات
import {
  isPathAllowedForRole,
  isReceptionistRole,
} from "./utils/accessControl";

const MainPage = lazy(() => import("./login/MainPage"));
const LoginUI = lazy(() => import("./login/Login"));
const SignUp = lazy(() => import("./login/SignUp")); // ✅ إضافة SignUp
const InfoSection = lazy(() => import("./component/Info/InfoSection"));
const Appointments = lazy(
  () => import("./component/appointments/Appointments"),
);
const DailyAppointments = lazy(
  () => import("./component/appointments/DailyAppointments"),
);
const Clients = lazy(() => import("./component/clients/Clients"));
const ClientPage = lazy(
  () => import("./component/clients/clientPage/ClientPage"),
);
const Reports = lazy(() => import("./component/reports/Reports"));
const Loyalty = lazy(() => import("./component/loyalty/Loyalty"));
const Offers = lazy(() => import("./component/offers/Offers"));
const Service = lazy(() => import("./component/servicees/Service"));
const Workers = lazy(() => import("./component/workers/Workers"));
const BookingGateway = lazy(() => import("./component/booking/BookingGateway"));
const PrivacyPolicy = lazy(() => import("./login/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./login/TermsOfService"));
const GiftCards = lazy(() => import("./component/giftcards/GiftCards"));
const Packages = lazy(() => import("./component/packages/Packages"));
const StaffAccounts = lazy(() => import("./component/settings/StaffAccounts"));
import MaintenancePage from "./component/MaintenancePage";

// 🛠️ تفعيل وضع الصيانة فوراً على كامل المنصة أثناء ترحيل قاعدة البيانات
const IS_MAINTENANCE_MODE = true;

const PageFallback = () => (
  <div className="w-full min-h-[calc(100vh-70px)] flex items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600"></div>
  </div>
);

const DashboardPage = ({ status }) => (
  <>
    <InfoSection />
    {status && <Modul />}
  </>
);

const AppointmentsPage = ({ status }) => (
  <>
    <Appointments />
    {status && <Modul />}
  </>
);

const DailyAppointmentsPage = ({ status }) => (
  <>
    <DailyAppointments />
    {status && <Modul />}
  </>
);

const GiftCardsPage = ({ status }) => (
  <>
    <GiftCards />
    {status && <Modul />}
  </>
);

const ClientsPage = ({ status }) => (
  <>
    <Clients />
    {status && <Modul />}
  </>
);

const ClientDetailsPage = ({ status }) => (
  <>
    <ClientPage />
    {status && <Modul />}
  </>
);

const LoyaltyPage = ({ status }) => (
  <>
    <Loyalty />
    {status && <Modul />}
  </>
);

const ReportsPage = ({ status }) => (
  <>
    <Reports />
    {status && <Modul />}
  </>
);

const ServicesPage = ({ status, serviceModul }) => (
  <>
    <Service />
    {status && <Modul />}
    {serviceModul && <ServiceModal />}
  </>
);

const PackagesPage = ({ status }) => (
  <>
    <Packages />
    {status && <Modul />}
  </>
);

const WorkersPage = ({ status, workerModul }) => (
  <>
    <Workers />
    {status && <Modul />}
    {workerModul && <WorkerModal />}
  </>
);

const SettingsPage = ({ status, serviceModul }) => (
  <>
    <Settings />
    {status && <Modul />}
    {serviceModul && <ServiceModal />}
  </>
);

const StaffAccountsPage = ({ status }) => (
  <>
    <StaffAccounts />
    {status && <Modul />}
  </>
);

function App() {
  if (IS_MAINTENANCE_MODE) {
    return <MaintenancePage />;
  }

  const status = useAppointmentsStore((state) => state.Modul);
  console.log("🔴 APP RENDER - Modul status:", status);
  const notificationModul = useNotificationsStore(
    (state) => state.notificationModul,
  );
  const loading = useAuthStore((state) => state.loading);
  const initAuth = useAuthStore((state) => state.initAuth);
  const user = useAuthStore((state) => state.user);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const location = useLocation();
  const currentAccessProfile = {
    ...userData,
    role: user?.role || userData?.role || "admin",
    isActive: userData?.isActive ?? user?.isActive ?? true,
  };
  const isReceptionist = isReceptionistRole(currentAccessProfile);
  const isCurrentPathAllowed = isPathAllowedForRole(currentAccessProfile, location.pathname);
  const serviceModul = useServiceStore((state) => state.serviceModul);
  const workerModul = useWorkersStore((state) => state.workerModul);
  const { i18n } = useTranslation();

  useEffect(() => {
    const activeUid = user?.businessUid || user?.authUid || user?.uid;
    if (activeUid) {
      const unsub = fetchTotalUser(activeUid);
      return () => {
        if (typeof unsub === "function") unsub();
      };
    }
  }, [user?.businessUid, user?.authUid, user?.uid, fetchTotalUser]);

  useEffect(() => {
    const dir = i18n.language?.startsWith('ar') ? 'rtl' : 'ltr';
    document.documentElement.dir = dir;
    document.documentElement.lang = i18n.language;
    document.body.style.fontFamily = i18n.language?.startsWith('ar')
      ? "'Tajawal', 'Cairo', sans-serif"
      : "'Plus Jakarta Sans', 'Inter', sans-serif";
  }, [i18n.language]);

  useEffect(() => {
    const radar = initAuth();
    return () => radar();
  }, [initAuth]);

  useEffect(() => {
    AOS.init({
      duration: 450,
      once: true,
      easing: "ease-out-cubic",
      disableMutationObserver: false,
      startEvent: 'DOMContentLoaded',
      offset: window.innerWidth < 768 ? 50 : 120,
    });
    const timer = setTimeout(() => {
      AOS.refresh();
    }, 150);
    return () => clearTimeout(timer);
  }, [location]);

  useEffect(() => {
    setPersistence(auth, browserLocalPersistence).catch((e) =>
      console.error("Persistence error", e),
    );
  }, []);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#050816]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-blue-500"></div>
      </div>
    );
  }

  const isBookingPage = location.pathname.startsWith("/book/");

  if (isBookingPage) {
    return (
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/book/:uid" element={<BookingGateway />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <>
      <ErrorBoundary> {/* ✅ تم الإصلاح: تغليف التطبيق بالـ ErrorBoundary */}
        {!user ? (
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<MainPage />} />
              <Route path="/login" element={<LoginUI />} />
              {APP_CONFIG.ALLOW_SIGNUP && <Route path="/signup" element={<SignUp />} />}
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        ) : userData && userData.isActive === false ? (
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="*" element={<SuspendedAccount />} />
            </Routes>
          </Suspense>
        ) : (isReceptionist && !isCurrentPathAllowed && location.pathname !== "/") ? (
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        ) : (
          <div className="nav-side">
            <Sidebar />
            <div className="nav-info">
              <Navbar />
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  {isReceptionist ? (
                    <>
                      <Route path="/dashboard" element={<DashboardPage status={status} />} />
                      <Route path="/appointments" element={<AppointmentsPage status={status} />} />
                      <Route path="/daily-appointments" element={<DailyAppointmentsPage status={status} />} />
                      <Route path="/giftcards" element={<GiftCardsPage status={status} />} />
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </>
                  ) : (
                    <>
                      <Route path="/dashboard" element={<DashboardPage status={status} />} />
                      <Route path="/appointments" element={<AppointmentsPage status={status} />} />
                      <Route path="/daily-appointments" element={<DailyAppointmentsPage status={status} />} />
                      <Route path="/clients" element={<ClientsPage status={status} />} />
                      <Route path="/client/:clientId" element={<ClientDetailsPage status={status} />} />
                      <Route path="/loyalty" element={<LoyaltyPage status={status} />} />
                      <Route path="/offers" element={<Offers />} />
                      <Route path="/giftcards" element={<GiftCardsPage status={status} />} />
                      <Route path="/reports" element={<ReportsPage status={status} />} />
                      <Route path="/services" element={<ServicesPage status={status} serviceModul={serviceModul} />} />
                      <Route path="/packages" element={<PackagesPage status={status} />} />
                      <Route path="/workers" element={<WorkersPage status={status} workerModul={workerModul} />} />
                      <Route path="/settings" element={<SettingsPage status={status} serviceModul={serviceModul} />} />
                      <Route path="/staff-accounts" element={<StaffAccountsPage status={status} />} />
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </>
                  )}
                </Routes>
              </Suspense>
            </div>
          </div>
        )}
        {notificationModul && <NotificationPanel />}

        {/* Global UI Components */}
        <Toaster />
        <ConfirmModal />
        <OfflineWarning />
      </ErrorBoundary>
    </>
  );
}

export default App;
