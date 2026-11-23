import { useEffect, useState, lazy, Suspense } from "react";
import "./reports.css";
import { GoPeople, GoArrowUpRight } from "react-icons/go";
import { LuCalendar, LuChartColumn, LuDownload } from "react-icons/lu";
const Charts = lazy(() => import("./Charts"));
const Chart2 = lazy(() => import("./Charts2"));
const TopServices = lazy(() => import("./TopServices"));
const ServiceBreakdown = lazy(() => import("./ServiceBreakdown"));

const ChartFallback = () => (
  <div className="w-full min-h-[300px] h-full bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center justify-center animate-pulse">
    <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-blue-500 animate-spin"></div>
  </div>
);
import useAppointmentsStore from "../../store/appointmentsStore";
import useClientsStore from "../../store/clientsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";
import { getCurrencySymbol, formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { generateBusinessReport } from "../../services/pdfService";
import useServiceStore from "../../store/serviceStore";
import { parseLocalDate } from "../../services/timeUtils";

const Reports = () => {
  const { t, i18n } = useTranslation();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const computeTotal = useAnalyticsStore(
    (state) => state.computeTotalFromAppointments,
  );
  const getAvgOrderValue = useAnalyticsStore((state) => state.getAvgOrderValue);
  const user = useAuthStore((state) => state.user);

  const total = useAnalyticsStore((state) => state.total);
  const data = useAppointmentsStore((state) => state.allDataForAnalytics); // ✅ استخدام كل البيانات للحسابات
  const Appointments = useAppointmentsStore((state) => state.Appointments); // البيانات المرئية للجدول
  const clients = useClientsStore((state) => state.clients);
  const services = useServiceStore((state) => state.services);

  const calcMonthlyClients = useAnalyticsStore(
    (state) => state.calcMonthlyClients,
  );

  const AvgOrderValue = useAnalyticsStore((state) => state.AvgOrderValue);

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;

  const calcGrowth = useAnalyticsStore((state) => state.calcGrowth);
  const growthPercent = useAnalyticsStore((state) => state.growthPercent);
  const calcAppointmentsGrowth = useAnalyticsStore(
    (state) => state.calcAppointmentsGrowth,
  );
  const growthMonthAppPercent = useAnalyticsStore(
    (state) => state.growthMonthPercent,
  );
  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currency = useAnalyticsStore((state) => state.currency);
  const currencySymbol = getCurrencySymbol(currency);

  const growthMonthClPercent = useAnalyticsStore(
    (state) => state.growthMonthClPercent,
  );
  const calcClientsGrowth = useAnalyticsStore(
    (state) => state.calcClientsGrowth,
  );

  const monthlyRevenu = useAnalyticsStore((state) => state.chartReport);
  const updateTotal = useAnalyticsStore((state) => state.updateTotal);

  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth();

  let Revenu = monthlyRevenu(month, Appointments);

  const calcMonthlyAvg = useAnalyticsStore((state) => state.calcMonthlyAvg);
  const calcAvgGrowth = useAnalyticsStore((state) => state.calcAvgGrowth);
  const growthMonthlyAvg = useAnalyticsStore((state) => state.growthMonthlyAvg);

  useEffect(() => {
    const updateMonthlyAvg = async () => {
      if (data && businessUid) {
        await calcMonthlyAvg(data, businessUid);
      }
    };
    updateMonthlyAvg();
  }, [data, businessUid, calcMonthlyAvg]);

  useEffect(() => {
    const sendMonthlyRevenu = async () => {
      const revenue = monthlyRevenu(month, data);
      console.info(revenue);

      const monthlyKey = `${year}-${month}`;
      if ((monthlyKey && revenue) || revenue === 0) {
        await updateTotal(monthlyKey, revenue, businessUid);
      }
    };
    sendMonthlyRevenu();
  }, [month, year, data, monthlyRevenu, updateTotal, businessUid]);

  useEffect(() => {
    if (businessUid) {
      const unsubAppointments = fetchAppoint(businessUid);
      const unsubClients = fetchClient(businessUid);
      return () => {
        unsubAppointments?.();
        unsubClients?.();
      };
    }
  }, [businessUid, fetchAppoint, fetchClient]);

  useEffect(() => {
    if (data) {
      computeTotal(data);
    }
  }, [data, computeTotal]);

  useEffect(() => {
    if (data && total) {
      getAvgOrderValue(data);
    }
  }, [data, total, getAvgOrderValue]);

  useEffect(() => {
    if (clients && businessUid) {
      calcMonthlyClients(clients, businessUid);
    } else {
      console.info("there is no clients");
    }
  }, [clients, businessUid, calcMonthlyClients]);

  useEffect(() => {
    if (businessUid && total !== undefined) {
      const unsub = fetchTotalUser(businessUid);
      return () => unsub && unsub();
    }
  }, [businessUid, total, fetchTotalUser]);

  useEffect(() => {
    if (clients.length > 0 && userData) {
      calcClientsGrowth(clients);
    }
  }, [clients, userData, calcClientsGrowth]);

  useEffect(() => {
    if (data && businessUid) {
      calcMonthlyAppointments(data, businessUid);
    } else {
      console.info("data still loading");
    }
  }, [data, businessUid, calcMonthlyAppointments]);

  useEffect(() => {
    if (data && businessUid && userData) {
      calcGrowth(data);
      calcAppointmentsGrowth(data);
      calcAvgGrowth(data);
    } else {
      console.info("data still loading");
    }
  }, [
    data,
    businessUid,
    userData,
    calcGrowth,
    calcAppointmentsGrowth,
    calcAvgGrowth,
  ]);

  const handleExportPdf = async () => {
    // Open window synchronously on click to avoid pop-up blocker
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert(t("reports.popupBlocked") || "Please allow popups to export PDF");
      return;
    }

    setIsGeneratingPdf(true);
    try {
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      // 1. Filter data for the current month only
      const currentMonthData = data.filter((app) => {
        const d = parseLocalDate(app.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });

      // 2. Calculate services stats for the current month
      const servicesWithStats = services.map((service) => {
        const serviceAppointments = currentMonthData.filter(
          (app) =>
            app.serviceId === service.id ||
            app.service?.toLowerCase() === service.name?.toLowerCase(),
        );

        const confirmedApps = serviceAppointments.filter(
          (app) => app.status === "confirmed",
        );

        return {
          ...service,
          totalBookingCount: confirmedApps.length,
          totalBookingPrice: confirmedApps.reduce(
            (sum, app) => sum + Number(app.price || 0),
            0,
          ),
        };
      });

      // 3. Calculate Appointment Stats for the current month
      const appointmentsStats = {
        total: currentMonthData.length,
        confirmed: currentMonthData.filter((app) => app.status === "confirmed")
          .length,
        pending: currentMonthData.filter((app) => app.status === "pending")
          .length,
        cancelled: currentMonthData.filter((app) => app.status === "cancelled")
          .length,
      };

      // 4. Calculate Revenue Evolution for the current month (Daily)
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      const monthDays = [...Array(daysInMonth)].map((_, i) => {
        return `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
      });

      const revenueHistory = monthDays.map((dateStr) => {
        const dayRevenue = currentMonthData
          .filter((app) => {
            // Handle both full ISO strings and YYYY-MM-DD
            const d = parseLocalDate(app.date);
            const appDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            return appDateStr === dateStr && app.status === "confirmed";
          })
          .reduce((sum, app) => sum + Number(app.price || 0), 0);
        return { date: dateStr, revenue: dayRevenue };
      });

      // 5. Set Date Range Display
      const startDate = new Date(
        currentYear,
        currentMonth,
        1,
      ).toLocaleDateString(i18n.language, { dateStyle: "medium" });
      const endDate = new Date(
        currentYear,
        currentMonth,
        daysInMonth,
      ).toLocaleDateString(i18n.language, { dateStyle: "medium" });

      // 6. Calculate Current Month Total Revenue (Confirm Only)
      const currentMonthTotalRevenue = currentMonthData
        .filter((app) => app.status === "confirmed")
        .reduce((sum, app) => sum + Number(app.price || 0), 0);

      await generateBusinessReport({
        printWindow,
        totalRevenue: currentMonthTotalRevenue,
        totalAppointments: currentMonthData.length,
        totalClients: [...new Set(currentMonthData.map((app) => app.clientId))]
          .length,
        avgOrderValue:
          currentMonthData.filter((app) => app.status === "confirmed").length >
          0
            ? (
                currentMonthTotalRevenue /
                currentMonthData.filter((app) => app.status === "confirmed")
                  .length
              ).toFixed(2)
            : 0,
        growthPercent,
        growthMonthAppPercent,
        growthMonthClPercent,
        growthMonthlyAvg,
        currencySymbol,
        services: servicesWithStats || [],
        userName: user?.displayName || "User",
        businessName:
          userData?.businessName ||
          userData?.displayName ||
          user?.displayName ||
          "Salon",
        photoURL: userData?.photoURL || null,
        startDate,
        endDate,
        appointmentsStats,
        revenueHistory,
        t,
        lang: i18n.language,
      });
    } catch (err) {
      console.error("PDF generation error:", err);
      printWindow.close();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="reports section" data-aos="fade-up">
      <div className="reports-head head" data-aos="fade-up">
        <div>
          <h1>{t("reports.title")}</h1>
          <p>{t("reports.subtitle")}</p>
        </div>
        <button
          onClick={handleExportPdf}
          disabled={isGeneratingPdf}
          className="export-pdf-btn flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          <LuDownload size={16} />
          {isGeneratingPdf
            ? t("reports.generatingPdf")
            : t("reports.exportPdf")}
        </button>
      </div>

      <div className="reports-carts">
        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="0"
        >
          <div className="cart-head-reports">
            <p>{t("reports.totalRevenue")}</p>
            <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600 font-black text-lg shadow-sm border border-green-100">
              {getCurrencySymbol(currency)}
            </div>
          </div>
          <h1 className="text-green-600">
            {formatMoney(total || 0, currency, i18n.language)}
          </h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" />{" "}
              {growthPercent > 0 && "+"}
              {growthPercent}%
            </span>
            <p>{t("common.vsLastPeriod")}</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="100"
        >
          <div className="cart-head-reports">
            <p>{t("reports.appointments")}</p>
            <LuCalendar className="cart-icn text-blue-600" />
          </div>
          <h1 className="text-blue-600">{data?.length || 0}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" />
              {growthMonthAppPercent > 0 && "+"}
              {growthMonthAppPercent || 0.0}%
            </span>
            <p>{t("common.vsLastPeriod")}</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="200"
        >
          <div className="cart-head-reports">
            <p>{t("reports.totalClients")}</p>
            <GoPeople className="cart-icn text-cyan-400" />
          </div>
          <h1 className="text-cyan-400">{clients?.length}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" />
              {growthMonthClPercent > 0 && "+"}
              {growthMonthClPercent || 0.0}%
            </span>
            <p>{t("common.vsLastPeriod")}</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="300"
        >
          <div className="cart-head-reports">
            <p>{t("reports.avgOrderValue")}</p>
            <LuChartColumn className="cart-icn text-orange-400" />
          </div>
          <h1 className="text-orange-400">
            {formatMoney(AvgOrderValue || 0, currency, i18n.language)}
          </h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" />{" "}
              {growthMonthlyAvg > 0 && "+"}
              {growthMonthlyAvg || 0.0}%
            </span>
            <p>{t("common.vsLastPeriod")}</p>
          </h3>
        </div>
      </div>

      <div className="charts-reports" data-aos="fade-up">
        <div className="chart-report" data-aos="fade-up" data-aos-delay="100">
          <Suspense fallback={<ChartFallback />}>
            <Charts currencySymbol={currencySymbol} />
          </Suspense>
        </div>
        <div className="chart-report" data-aos="fade-up" data-aos-delay="200">
          <Suspense fallback={<ChartFallback />}>
            <Chart2 />
          </Suspense>
        </div>
      </div>

      <div className="Service-reports" data-aos="fade-up">
        <div
          className="service-report breakdown w-[40%] "
          data-aos="fade-right"
        >
          <Suspense fallback={<ChartFallback />}>
            <ServiceBreakdown />
          </Suspense>
        </div>
        <div
          className="service-report top-services w-[58%] "
          data-aos="fade-left"
        >
          <Suspense fallback={<ChartFallback />}>
            <TopServices />
          </Suspense>
        </div>
      </div>
    </div>
  );
};

export default Reports;
