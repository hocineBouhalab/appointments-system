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

const PageFallback = () => (
  <div className="w-full min-h-[calc(100vh-70px)] flex items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600"></div>
  </div>
);

function App() {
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
  const serviceModul = useServiceStore((state) => state.serviceModul);
  const workerModul = useWorkersStore((state) => state.workerModul);
  const location = useLocation();
  const { i18n } = useTranslation();

  useEffect(() => {
    if (user?.uid) {
      const unsub = fetchTotalUser(user.uid);
      return () => {
        if (typeof unsub === "function") unsub();
      };
    }
  }, [user?.uid, fetchTotalUser]);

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
        ) : (
          <div className="nav-side">
            <Sidebar />
            <div className="nav-info">
              <Navbar />
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route
                    path="/dashboard"
                    element={
                      <>
                        <InfoSection />
                        {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/appointments"
                    element={
                      <>
                        <Appointments />
                        {console.log("📍 Rendering /appointments, status:", status)}
                        {status ? (
                          <>
                            {console.log("🎬 About to render Modul component")}
                            <Modul />
                          </>
                        ) : console.log("❌ Modul not rendering because status is false")}
                      </>
                    }
                  />
                  <Route
                    path="/daily-appointments"
                    element={
                      <>
                        <DailyAppointments /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/clients"
                    element={
                      <>
                        <Clients /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/client/:clientId"
                    element={
                      <>
                        <ClientPage /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/loyalty"
                    element={
                      <>
                        <Loyalty /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/offers"
                    element={<Offers />}
                  />
                  <Route
                    path="/giftcards"
                    element={
                      <>
                        <GiftCards /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/reports"
                    element={
                      <>
                        <Reports /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/services"
                    element={
                      <>
                        <Service /> {status && <Modul />}
                        {serviceModul && <ServiceModal />}
                      </>
                    }
                  />
                  <Route
                    path="/packages"
                    element={
                      <>
                        <Packages /> {status && <Modul />}
                      </>
                    }
                  />
                  <Route
                    path="/workers"
                    element={
                      <>
                        <Workers /> {status && <Modul />}
                        {workerModul && <WorkerModal />}
                      </>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <>
                        <Settings /> {status && <Modul />}
                        {serviceModul && <ServiceModal />}
                      </>
                    }
                  />
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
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
