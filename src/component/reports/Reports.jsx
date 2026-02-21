import React, { useEffect, useMemo } from "react";
import "./reports.css";
import { GoPeople, GoArrowUpRight } from "react-icons/go";
import { FaDollarSign } from "react-icons/fa6";
import { LuCalendar, LuChartColumn } from "react-icons/lu";
import Charts from "./Charts";
import Chart2 from "./ِCharts2";
import TopServices from "./TopServices";
import ServiceBreakdown from "./ServiceBreakdown";
import useAppointmentsStore from "../../store/appointmentsStore";
import useClientsStore from "../../store/clientsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";

const Reports = () => {
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const totalRevenu = useAnalyticsStore((state) => state.totalRevenu);
  const getAvgOrderValue = useAnalyticsStore((state) => state.getAvgOrderValue);
  const user = useAuthStore((state) => state.user);

  const total = useAnalyticsStore((state) => state.total);
  const Appointments = useAppointmentsStore((state) => state.Appointments);
  const clients = useClientsStore((state) => state.clients);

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
  const userData = useAnalyticsStore((state) => state.userData);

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
    if (clients.length > 0 && userData?.length > 0) {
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
    if (Appointments && user?.uid && userData.length > 0) {
      calcGrouth(Appointments);
      calcAppointmentsGrouth(Appointments);
      calcAvgGrouth(Appointments);
    } else {
      console.log("data still loading");
    }
  }, [Appointments, user?.uid, userData]);

  return (
    <div className="reports section" data-aos="fade-up">
      <div className="reports-head head" data-aos="fade-up">
        <h1>Reports & Analytics</h1>
        <p>Track your business performance and insights</p>
      </div>

      <div className="reports-carts">
        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="0"
        >
          <div className="cart-head-reports">
            <p>Total Revenue</p>
            <FaDollarSign className="cart-icn text-green-600" />
          </div>
          <h1 className="text-green-600">${total || 0}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" /> +{grouthPercent}%
            </span>
            <p>vs last period</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="100"
        >
          <div className="cart-head-reports">
            <p>Appointments</p>
            <LuCalendar className="cart-icn text-blue-600" />
          </div>
          <h1 className="text-blue-600">{Appointments?.length}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" /> +
              {grouthMonthAppPercent}%
            </span>
            <p>vs last period</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="200"
        >
          <div className="cart-head-reports">
            <p>Total Clients</p>
            <GoPeople className="cart-icn text-cyan-400" />
          </div>
          <h1 className="text-cyan-400">{clients?.length}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" /> +{grouthMonthClPercent}
              %
            </span>
            <p>vs last period</p>
          </h3>
        </div>

        <div
          className="cart-reports shadow-lg rounded-xl"
          data-aos="zoom-in"
          data-aos-delay="300"
        >
          <div className="cart-head-reports">
            <p>Avg. Order Value</p>
            <LuChartColumn className="cart-icn text-orange-400" />
          </div>
          <h1 className="text-orange-400">${AvgOrderValue || 0}</h1>
          <h3>
            <span className="text-green-500">
              <GoArrowUpRight className="icn-reports" /> +{grouthMonthlyAvg || 0.00}%
            </span>
            <p>vs last period</p>
          </h3>
        </div>
      </div>

      <div className="charts-reports" data-aos="fade-up">
        <div className="chart-report" data-aos="fade-up" data-aos-delay="100">
          <Charts />
        </div>
        <div className="chart-report" data-aos="fade-up" data-aos-delay="200">
          <Chart2 />
        </div>
      </div>

      <div className="Service-reports" data-aos="fade-up">
        <div
          className="service-report breakdown w-[34%] "
          data-aos="fade-right"
        >
          <ServiceBreakdown />
        </div>
        <div
          className="service-report top-services w-[64%] "
          data-aos="fade-left"
        >
          <TopServices />
        </div>
      </div>
    </div>
  );
};

export default Reports;
