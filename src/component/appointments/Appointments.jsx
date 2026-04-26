import { React, useEffect } from "react";
import "./appointments.css";
import useAppointmentsStore from "../../store/appointmentsStore";
import AppointmentsList from "./AppointmentsList";

import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";

const Appointments = () => {
  const { t } = useTranslation();
  const data = useAppointmentsStore((state) => state.allDataForAnalytics); // ✅ استخدام كل البيانات للحسابات
  const Appointments = useAppointmentsStore((state) => state.Appointments); // البيانات المرئية للجدول
  const trigger = useAppointmentsStore((state) => state.fetchAppoint);
  const user = useAuthStore((state) => state.user);
  const confirmed = data.filter((app) => app.status === "confirmed");
  const pending = data.filter((app) => app.status === "pending");
  const cancelled = data.filter((app) => app.status === "cancelled");

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  useEffect(() => {
    if (data && user?.uid) {
      calcMonthlyAppointments(data, user?.uid);
    } else {
      console.log("data still loading");
    }
  }, [data]);

  useEffect(() => {
    if (user?.uid) {
      const unsub = trigger(user.uid);
      return () => unsub && unsub();
    }
  }, [user?.uid]);

  return (
    <>
      <div className="appointments section">
        <div className="appointments-head head">
          <h1>{t('appointments.title')}</h1>
          <p>{t('appointments.subtitle')}</p>
        </div>
        <div className="carts-appointments ">
          <div className="cart-appointments shadow-lg rounded-xl  ">
            <p>{t('appointments.total')}</p>
            <h1 className=" text-blue-600 ">{data?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl ">
            <p>{t('appointments.confirmed')}</p>
            <h1 className=" text-green-600 ">{confirmed?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t('appointments.pending')}</p>
            <h1 className=" text-orange-400 ">{pending?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl  ">
            <p>{t('appointments.cancelled')}</p>
            <h1 className=" text-red-500 ">{cancelled?.length}</h1>
          </div>
        </div>
        <AppointmentsList />
      </div>
    </>
  );
};

export default Appointments;
