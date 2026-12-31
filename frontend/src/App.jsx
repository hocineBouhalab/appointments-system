import "./App.css";
import Modul from "./component/Info/Modul";
import Navbar from "./component/navbar/Navbar";
import Sidebar from "./component/sidebar/Sidebar";
import MobileBottomNav from "./component/sidebar/MobileBottomNav";
import useNotificationsStore from "./store/notificationsStore";
import NotificationPanel from "./component/Info/Notification";
import useAuthStore from "./store/useAuthStore";
import Toaster from "./component/ui/Toaster";
import ConfirmModal from "./component/ui/ConfirmModal";
import OfflineWarning from "./component/ui/OfflineWarning";
import { lazy, Suspense, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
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
import { APP_CONFIG } from "./config";
import {
  isPathAllowedForRole,
  isReceptionistRole,
} from "./utils/accessControl";
import { connectSocket, disconnectSocket } from "./services/socketService";

const MainPage = lazy(() => import("./login/MainPage"));
const LoginUI = lazy(() => import("./login/Login"));
const SignUp = lazy(() => import("./login/SignUp"));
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
const SuperAdminPage = lazy(
  () => import("./component/superadmin/SuperAdminPage"),
);
import MaintenancePage from "./component/MaintenancePage";

// 🛠️ تفعيل وضع الصيانة فوراً على كامل المنصة أثناء ترحيل قاعدة البيانات
const IS_MAINTENANCE_MODE = false;
const ChangePassword = lazy(
  () => import("./component/settings/ChangePassword"),
);

const PageFallback = () => (
  <div className="flex min-h-[calc(100dvh-70px)] w-full items-center justify-center bg-white">
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-mahj-violet/20 border-t-mahj-violet"></div>
  </div>
);

// صفحة غلاف المودلز الموحدة لتجنب التكرار
const PageLayout = ({ children, status }) => (
  <>
    {children}
    {status && <Modul />}
  </>
);

function App() {
  return IS_MAINTENANCE_MODE ? <MaintenancePage /> : <AppContent />;
}

function AppContent() {
  const status = useAppointmentsStore((state) => state.Modul);
  const notificationModul = useNotificationsStore(
    (state) => state.notificationModul,
  );
  const loading = useAuthStore((state) => state.loading);
  const initAuth = useAuthStore((state) => state.initAuth);
  const user = useAuthStore((state) => state.user);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const location = useLocation();
  const hasInitializedAuth = useRef(false);

  const currentAccessProfile = {
    ...userData,
    role: user?.role || userData?.role || "admin",
    isActive: userData?.isActive ?? user?.isActive ?? true,
  };
  const isReceptionist = isReceptionistRole(currentAccessProfile);
  const isCurrentPathAllowed = isPathAllowedForRole(
    currentAccessProfile,
    location.pathname,
  );
  const serviceModul = useServiceStore((state) => state.serviceModul);
  const workerModul = useWorkersStore((state) => state.workerModul);
  const { i18n } = useTranslation();

  useEffect(() => {
    if (
      location.pathname.startsWith("/book/") ||
      ["/", "/login", "/signup", "/privacy", "/terms"].includes(
        location.pathname,
      )
    ) {
      useAuthStore.setState({ loading: false });
      return;
    }
    if (hasInitializedAuth.current) return;

    hasInitializedAuth.current = true;
    void initAuth();
  }, [initAuth, location.pathname]);

  useEffect(() => {
    if (user?.role === "superAdmin") {
      useAnalyticsStore.setState({ userData: [], currentUid: null });
      disconnectSocket();
      return;
    }

    const activeUid = user?.businessUid || user?.authUid || user?.uid;
    if (activeUid) {
      const unsub = fetchTotalUser(activeUid);
      connectSocket(activeUid);
      return () => {
        if (typeof unsub === "function") unsub();
        disconnectSocket(activeUid);
      };
    } else {
      disconnectSocket();
    }
  }, [user?.role, user?.businessUid, user?.authUid, user?.uid, fetchTotalUser]);

  useEffect(() => {
    const dir = i18n.language?.startsWith("ar") ? "rtl" : "ltr";
    document.documentElement.dir = dir;
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  useEffect(() => {
    AOS.init({ duration: 450, once: true });
    const timer = setTimeout(() => AOS.refresh(), 150);
    return () => clearTimeout(timer);
  }, [location]);

  const isBookingPage = location.pathname.startsWith("/book/");
  if (isBookingPage) {
    return (
      <Suspense fallback={null}>
        <Routes>
          <Route path="/book/:uid" element={<BookingGateway />} />
        </Routes>
      </Suspense>
    );
  }

  if (location.pathname === "/") {
    return (
      <Suspense fallback={<PageFallback />}>
        <MainPage />
      </Suspense>
    );
  }

  // Show auth loading only inside private application routes.
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-mahj-violet/20 border-t-mahj-violet"></div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<PageFallback />}>
        {!user ? (
          <Routes>
            <Route path="/" element={<MainPage />} />
            <Route path="/login" element={<LoginUI />} />
            {APP_CONFIG.ALLOW_SIGNUP && (
              <Route path="/signup" element={<SignUp />} />
            )}
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : user?.role !== "superAdmin" &&
          userData &&
          userData.isActive === false ? (
          <Routes>
            <Route path="*" element={<SuspendedAccount />} />
          </Routes>
        ) : user?.role === "superAdmin" ? (
          <Routes>
            <Route path="/superadmin" element={<SuperAdminPage />} />
            <Route
              path="*"
              element={<Navigate to="/superadmin" replace />}
            />
          </Routes>
        ) : isReceptionist &&
          !isCurrentPathAllowed &&
          location.pathname !== "/" ? (
          <Routes>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        ) : (
          <div className="nav-side">
            <Sidebar />
            <div className="nav-info">
              <Navbar />
              <Routes>
                <Route
                  path="/dashboard"
                  element={
                    <PageLayout status={status}>
                      <InfoSection />
                    </PageLayout>
                  }
                />
                <Route
                  path="/appointments"
                  element={
                    <PageLayout status={status}>
                      <Appointments />
                    </PageLayout>
                  }
                />
                <Route
                  path="/daily-appointments"
                  element={
                    <PageLayout status={status}>
                      <DailyAppointments />
                    </PageLayout>
                  }
                />
                <Route
                  path="/clients"
                  element={
                    <PageLayout status={status}>
                      <Clients />
                    </PageLayout>
                  }
                />
                <Route
                  path="/client/:clientId"
                  element={
                    <PageLayout status={status}>
                      <ClientPage />
                    </PageLayout>
                  }
                />
                <Route
                  path="/loyalty"
                  element={
                    <PageLayout status={status}>
                      <Loyalty />
                    </PageLayout>
                  }
                />
                <Route path="/offers" element={<Offers />} />
                <Route
                  path="/giftcards"
                  element={
                    <PageLayout status={status}>
                      <GiftCards />
                    </PageLayout>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <PageLayout status={status}>
                      <Reports />
                    </PageLayout>
                  }
                />
                <Route
                  path="/services"
                  element={
                    <PageLayout status={status}>
                      <Service />
                      {serviceModul && <ServiceModal />}
                    </PageLayout>
                  }
                />
                <Route
                  path="/packages"
                  element={
                    <PageLayout status={status}>
                      <Packages />
                    </PageLayout>
                  }
                />
                <Route
                  path="/workers"
                  element={
                    <PageLayout status={status}>
                      <Workers />
                      {workerModul && <WorkerModal />}
                    </PageLayout>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <PageLayout status={status}>
                      <Settings />
                      {serviceModul && <ServiceModal />}
                    </PageLayout>
                  }
                />
                <Route
                  path="/settings/change-password"
                  element={
                    <PageLayout status={status}>
                      <ChangePassword />
                    </PageLayout>
                  }
                />
                <Route
                  path="*"
                  element={<Navigate to="/dashboard" replace />}
                />
              </Routes>
              <MobileBottomNav />
            </div>
          </div>
        )}
      </Suspense>

      {notificationModul && <NotificationPanel />}
      <Toaster />
      <ConfirmModal />
      <OfflineWarning />
    </ErrorBoundary>
  );
}

export default App;
