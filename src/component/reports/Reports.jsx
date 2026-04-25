import React, { useEffect, useMemo, useState } from "react";
import "./reports.css";
import { GoPeople, GoArrowUpRight } from "react-icons/go";
import { FaDollarSign } from "react-icons/fa6";
import { LuCalendar, LuChartColumn, LuDownload } from "react-icons/lu";
import Charts from "./Charts";
import Chart2 from "./ِCharts2";
import TopServices from "./TopServices";
import ServiceBreakdown from "./ServiceBreakdown";
import useAppointmentsStore from "../../store/appointmentsStore";
import useClientsStore from "../../store/clientsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";
import { getCurrencySymbol, formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { generateBusinessReport } from "../../services/pdfService";
import useServiceStore from "../../store/serviceStore";

const Reports = () => {
  const { t, i18n } = useTranslation();
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const totalRevenu = useAnalyticsStore((state) => state.totalRevenu);
  const getAvgOrderValue = useAnalyticsStore((state) => state.getAvgOrderValue);
  const user = useAuthStore((state) => state.user);

  const total = useAnalyticsStore((state) => state.total);
  const Appointments = useAppointmentsStore((state) => state.Appointments);
  const clients = useClientsStore((state) => state.clients);
  const services = useServiceStore((state) => state.services);

  const calcMonthlyClients = useAnalyticsStore(
    (state) => state.calcMonthlyClients,
  );

  const AvgOrderValue = useAnalyticsStore((state) => state.AvgOrderValue);

  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const calcGrouth = useAnalyticsStore((state) => state.calcGrouth);
  const grouthPercent = useAnalyticsStore((state) => state.grouthPercent);
  const calcAppointmentsGrouth = useAnalyticsStore(
    (state) => state.calcAppointmentsGrouth,
  );
  const grouthMonthAppPercent = useAnalyticsStore(
    (state) => state.grouthMonthPercent,
  );
  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currencySymbol = getCurrencySymbol(userData?.currency);

  const grouthMonthClPercent = useAnalyticsStore(
    (state) => state.grouthMonthClPercent,
  );
  const calcClientsGrouth = useAnalyticsStore(
    (state) => state.calcClientsGrouth,
  );

  const monthlyRevenu = useAnalyticsStore((state) => state.chartReport);
  const updateTotal = useAnalyticsStore((state) => state.updateTotal);

  const date = new Date();
  const year = date.getFullYear();
  const month = date.getMonth();

  let Revenu = monthlyRevenu(month, Appointments);

  const calcMonthlyAvg = useAnalyticsStore((state) => state.calcMonthlyAvg);
  const calcAvgGrouth = useAnalyticsStore((state) => state.calcAvgGrouth);
  const grouthMonthlyAvg = useAnalyticsStore((state) => state.grouthMonthlyAvg);

  useEffect(() => {
    const updateMonthlyAvg = async () => {
      if (Appointments && user?.uid) {
        await calcMonthlyAvg(Appointments, user.uid);
      }
    };
    updateMonthlyAvg();
  }, [Appointments, user]);

  useEffect(() => {
    const sendMonthlyRevenu = async () => {
      const Revenu = monthlyRevenu(month, Appointments);
      console.log(Revenu);

      const monthlyKey = `${year}-${month}`;
      if ((monthlyKey && Revenu) || Revenu === 0) {
        await updateTotal(monthlyKey, Revenu, user.uid);
        return;
      }
    };
    sendMonthlyRevenu();
  }, [Revenu, total, Appointments]);

  useEffect(() => {
    if (user?.uid) {
      const unsubAppointments = fetchAppoint(user.uid);
      const unsubClients = fetchClient(user.uid);
      const unsubRevenue = totalRevenu(user.uid);
      return () => {
        unsubAppointments?.();
        unsubClients?.();
        unsubRevenue?.();
      };
    }
  }, [user, fetchAppoint, fetchClient, totalRevenu]);

  useEffect(() => {
    if (Appointments && total) {
      getAvgOrderValue(Appointments);
    }
  }, [Appointments, total, getAvgOrderValue]);

  useEffect(() => {
    if (clients && user?.uid) {
      calcMonthlyClients(clients, user.uid);
    } else {
      console.log("there is no clients");
    }
  }, [clients, user]);

  useEffect(() => {
    if (user?.uid && total !== undefined) {
      const unsub = fetchTotalUser(user.uid);
      return () => unsub && unsub();
    }
  }, [user?.uid, total]);

  useEffect(() => {
    if (clients.length > 0 && userData) {
      calcClientsGrouth(clients);
    }
  }, [clients, userData]);

  useEffect(() => {
    if (Appointments && user?.uid) {
      calcMonthlyAppointments(Appointments, user?.uid);
    } else {
      console.log("data still loading");
    }
  }, [Appointments]);

  useEffect(() => {
    if (Appointments && user?.uid && userData) {
      calcGrouth(Appointments);
      calcAppointmentsGrouth(Appointments);
      calcAvgGrouth(Appointments);
    } else {
      console.log("data still loading");
    }
  }, [Appointments, user?.uid, userData]);

  const handleExportPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      // ✅ تم الإصلاح: حساب إحصائيات الخدمات برمجياً قبل التصدير لضمان ظهورها في الـ PDF
      const servicesWithStats = services.map(service => {
        const serviceAppointments = Appointments.filter(app => 
          app.serviceId === service.id || 
          app.service?.toLowerCase() === service.name?.toLowerCase()
        );
        
        const confirmedApps = serviceAppointments.filter(app => app.status === 'confirmed');
        
        return {
          ...service,
          totalBookingCount: serviceAppointments.length,
          totalBookingPrice: confirmedApps.reduce((sum, app) => sum + Number(app.price || 0), 0)
        };
      });

      await generateBusinessReport({
        totalRevenue: total || 0,
        totalAppointments: Appointments?.length || 0,
        totalClients: clients?.length || 0,
        avgOrderValue: AvgOrderValue || 0,
        grouthPercent,
        grouthMonthAppPercent,
        grouthMonthClPercent,
        grouthMonthlyAvg,
        currencySymbol,
        services: servicesWithStats || [],
        appointments: Appointments || [],
        userName: user?.displayName || "User",
        t,
        lang: i18n.language,
      });
    } catch (err) {
      console.error("PDF generation error:", err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <div className="reports section" data-aos="fade-up">
      <div className="reports-head head" data-aos="fade-up">
        <div>
          <h1>{t('reports.title')}</h1>
          <p>{t('reports.subtitle')}</p>
        </div>
        <button
          onClick={handleExportPdf}
          disabled={isGeneratingPdf}
          className="export-pdf-btn flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          <LuDownload size={16} />
          {isGeneratingPdf ? t('reports.generatingPdf') : t('reports.exportPdf')}
        </button>
      </div>

      <div className="reports-carts">
        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="0"
        >
          <div className="cart-head-reports">
            <p>{t('reports.totalRevenue')}</p>
            <FaDollarSign className="cart-icn text-green-600" />
          </div>
          <h1 className="text-green-600">{formatMoney(total || 0, userData?.currency, i18n.language)}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" /> {grouthPercent > 0 && "+"}{grouthPercent}%
            </span>
            <p>{t('common.vsLastPeriod')}</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="100"
        >
          <div className="cart-head-reports">
            <p>{t('reports.appointments')}</p>
            <LuCalendar className="cart-icn text-blue-600" />
          </div>
          <h1 className="text-blue-600">{Appointments?.length || 0}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" />
              {grouthMonthAppPercent > 0 && "+"}{grouthMonthAppPercent || 0.00}%
            </span>
            <p>{t('common.vsLastPeriod')}</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="200"
        >
          <div className="cart-head-reports">
            <p>{t('reports.totalClients')}</p>
            <GoPeople className="cart-icn text-cyan-400" />
          </div>
          <h1 className="text-cyan-400">{clients?.length}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" />{grouthMonthClPercent > 0 && "+"}{grouthMonthClPercent || 0.00}
              %
            </span>
            <p>{t('common.vsLastPeriod')}</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="300"
        >
          <div className="cart-head-reports">
            <p>{t('reports.avgOrderValue')}</p>
            <LuChartColumn className="cart-icn text-orange-400" />
          </div>
          <h1 className="text-orange-400">{formatMoney(AvgOrderValue || 0, userData?.currency, i18n.language)}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" /> {grouthMonthlyAvg > 0 && "+"}{grouthMonthlyAvg || 0.00}%
            </span>
            <p>{t('common.vsLastPeriod')}</p>
          </h3>
        </div>
      </div>

      <div className="charts-reports" data-aos="fade-up">
        <div className="chart-report" data-aos="fade-up" data-aos-delay="100">
          <Charts currencySymbol={currencySymbol} />
        </div>
        <div className="chart-report" data-aos="fade-up" data-aos-delay="200">
          <Chart2 />
        </div>
      </div>

      <div className="Service-reports" data-aos="fade-up">
        <div
          className="service-report breakdown w-[40%] "
          data-aos="fade-right"
        >
          <ServiceBreakdown />
        </div>
        <div
          className="service-report top-services w-[58%] "
          data-aos="fade-left"
        >
          <TopServices />
        </div>
      </div>
    </div>
  );
};

export default Reports;
