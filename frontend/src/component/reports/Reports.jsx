import { useEffect, useState, lazy, Suspense } from "react";
import "./reports.css";
import { GoPeople, GoArrowUpRight } from "react-icons/go";
import { LuCalendar, LuChartColumn, LuDownload } from "react-icons/lu";
import { reportsApi } from "../../api/reportsApi";
const Charts = lazy(() => import("./Charts"));
const Chart2 = lazy(() => import("./Charts2"));
const TopServices = lazy(() => import("./TopServices"));
const ServiceBreakdown = lazy(() => import("./ServiceBreakdown"));

const ChartFallback = () => (
  <div className="w-full min-h-[300px] h-full bg-slate-50/50 rounded-2xl border border-slate-100 flex items-center justify-center animate-pulse">
    <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-blue-500 animate-spin"></div>
  </div>
);
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";
import { getCurrencySymbol, formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { generateBusinessReport } from "../../services/pdfService";

const Reports = () => {
  const { t, i18n } = useTranslation();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const user = useAuthStore((state) => state.user);
  const total = useAnalyticsStore((state) => state.total);
  const totalAppointments = useAnalyticsStore((state) => state.totalAppointments);
  const totalClients = useAnalyticsStore((state) => state.totalClients);
  const AvgOrderValue = useAnalyticsStore((state) => state.AvgOrderValue);

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const fetchSummaryReport = useAnalyticsStore(
    (state) => state.fetchSummaryReport,
  );
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;

  const growthPercent = useAnalyticsStore((state) => state.growthPercent);
  const growthMonthAppPercent = useAnalyticsStore(
    (state) => state.growthMonthPercent,
  );
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currency = useAnalyticsStore((state) => state.currency);
  const currencySymbol = getCurrencySymbol(currency);

  const growthMonthClPercent = useAnalyticsStore(
    (state) => state.growthClientsPercent,
  );
  const growthMonthlyAvg = useAnalyticsStore((state) => state.growthMonthlyAvg);

  useEffect(() => {
    fetchSummaryReport();
  }, [fetchSummaryReport]);

  useEffect(() => {
    if (businessUid) {
      const unsub = fetchTotalUser(businessUid);
      return () => unsub && unsub();
    }
  }, [businessUid, fetchTotalUser]);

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
      const monthStart = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-01`;
      const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
      const monthEnd = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
      const [summary, serviceBreakdown] = await Promise.all([
        reportsApi.getSummary({ startDate: monthStart, endDate: monthEnd }),
        reportsApi.getServiceBreakdown({
          startDate: monthStart,
          endDate: monthEnd,
        }),
      ]);
      const dailyRevenueByDate = new Map();
      (summary.dailyAppointmentStats || []).forEach((row) => {
        if (row.status === "confirmed") {
          dailyRevenueByDate.set(row.date, Number(row._sum?.price || 0));
        }
      });

      const revenueHistory = Array.from({ length: daysInMonth }, (_, index) => {
        const day = String(index + 1).padStart(2, "0");
        const date = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${day}`;
        return { date, revenue: dailyRevenueByDate.get(date) || 0 };
      });
      const appointmentsStats = {
        total: Number(summary.totalAppointments || 0),
        confirmed: Number(summary.statusBreakdown?.confirmed || 0),
        pending: Number(summary.statusBreakdown?.pending || 0),
        cancelled: Number(summary.statusBreakdown?.cancelled || 0),
      };
      const servicesWithStats = (Array.isArray(serviceBreakdown)
        ? serviceBreakdown
        : []
      ).map((service) => ({
        id: service.serviceId,
        name: service.serviceName,
        color: service.color,
        totalBookingCount: Number(service.bookingCount || 0),
        totalBookingPrice: Number(service.revenue || 0),
      }));

      await generateBusinessReport({
        printWindow,
        totalRevenue: Number(summary.totalRevenue || 0),
        totalAppointments: Number(summary.totalAppointments || 0),
        totalClients: Number(summary.uniqueClients || 0),
        avgOrderValue: Number(summary.avgOrderValue || 0),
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
          startDate: new Date(currentYear, currentMonth, 1).toLocaleDateString(
            i18n.language,
            { dateStyle: "medium" },
          ),
          endDate: new Date(currentYear, currentMonth, daysInMonth).toLocaleDateString(
            i18n.language,
            { dateStyle: "medium" },
          ),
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
          <h1 className="text-blue-600">{totalAppointments || 0}</h1>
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
          <h1 className="text-cyan-400">{totalClients || 0}</h1>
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
