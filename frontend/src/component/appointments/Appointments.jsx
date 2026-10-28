import { React, useEffect, useState } from "react";
import "./appointments.css";
import useAppointmentsStore from "../../store/appointmentsStore";
import AppointmentsList from "./AppointmentsList";
import AppointmentCalendar from "./AppointmentCalendar";

import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { useTranslation } from "react-i18next";
import { HiOutlineCalendar, HiOutlineListBullet } from "react-icons/hi2";

const Appointments = () => {
  const { t } = useTranslation();
  const data = useAppointmentsStore((state) => state.allDataForAnalytics);
  const trigger = useAppointmentsStore((state) => state.fetchAppoint);
  const user = useAuthStore((state) => state.user?.user || state.user);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessId || null
      : user?.businessId || user?.uid;
  const confirmed = data.filter((app) => app.status === "confirmed");
  const pending = data.filter((app) => app.status === "pending");
  const cancelled = data.filter((app) => app.status === "cancelled");
  console.log("data", data);
  console.log("user", user);
  console.log("businessUid", businessUid);

  const [viewMode, setViewMode] = useState("calendar"); // 'calendar' or 'list'

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  useEffect(() => {
    if (data && businessUid) {
      calcMonthlyAppointments(data, businessUid);
    }
  }, [data, businessUid, calcMonthlyAppointments]);

  useEffect(() => {
    if (businessUid) {
      const unsub = trigger(businessUid);
      return () => unsub && unsub();
    }
  }, [businessUid, trigger]);

  return (
    <>
      <div className="appointments section">
        <div className="appointments-head head flex justify-between items-center">
          <div>
            <h1>{t("appointments.title")}</h1>
            <p>{t("appointments.subtitle")}</p>
          </div>

          <div className="flex items-center bg-white border border-slate-200 rounded-2xl p-1 shadow-sm">
            <button
              onClick={() => setViewMode("calendar")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                viewMode === "calendar"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-100"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <HiOutlineCalendar size={18} />
              <span className="hidden sm:inline">
                {t("common.calendar") || "Calendar"}
              </span>
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                viewMode === "list"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-100"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              <HiOutlineListBullet size={18} />
              <span className="hidden sm:inline">
                {t("common.list") || "List"}
              </span>
            </button>
          </div>
        </div>

        <div className="carts-appointments">
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t("appointments.total")}</p>
            <h1 className="text-blue-600">{data?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t("appointments.confirmed")}</p>
            <h1 className="text-green-600">{confirmed?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t("appointments.pending")}</p>
            <h1 className="text-orange-400">{pending?.length}</h1>
          </div>
          <div className="cart-appointments shadow-lg rounded-xl">
            <p>{t("appointments.cancelled")}</p>
            <h1 className="text-red-500">{cancelled?.length}</h1>
          </div>
        </div>

        <div className="mt-8">
          {viewMode === "calendar" ? (
            <AppointmentCalendar />
          ) : (
            <AppointmentsList />
          )}
        </div>
      </div>
    </>
  );
};

export default Appointments;
