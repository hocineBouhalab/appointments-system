import React, { useEffect } from "react";
import "./clients.css";
import { GoPeople } from "react-icons/go";
import { LuTrendingUp } from "react-icons/lu";
import ClientsCard from "./ClientForm";
import useClientsStore from "../../store/clientsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";
import ClientFilterBar from "./Search";
import useAppointmentsStore from "../../store/appointmentsStore";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const Clients = () => {
  const { t, i18n } = useTranslation();
  const clients = useClientsStore((state) => state.clients);
  const computeTotal = useAnalyticsStore((state) => state.computeTotalFromAppointments);
  const total = useAnalyticsStore((state) => state.total);
  const user = useAuthStore((state) => state.user);
  const appointments = useAppointmentsStore((state) => state.allDataForAnalytics);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

  useEffect(() => {
    if (appointments && businessUid) {
      calcMonthlyAppointments(appointments, businessUid);
    }
  }, [appointments, calcMonthlyAppointments, businessUid]);

  // ✅ حساب الإيرادات محلياً من بيانات المواعيد بدل listener منفصل
  useEffect(() => {
    if (appointments) {
      computeTotal(appointments);
    }
  }, [appointments, computeTotal]);

  useEffect(() => {
    if (businessUid) {
      const unsub = fetchTotalUser(businessUid);
      return () => unsub && unsub();
    }
  }, [fetchTotalUser, businessUid]);

  return (
    <>
      <div className="clients section">
        <div className="clients-head head">
          <h1>{t('clients.title')}</h1>
          <p>{t('clients.subtitle')}</p>
        </div>
        <div className="clients-carts">
          <div className="cart-clients shadow-lg rounded-xl ">
            <div className="cart-head">
              <p>{t('clients.totalClients')}</p>
              <GoPeople className="cart-total-icn cart-icn" />
            </div>
            <h1 className=" text-blue-600 ">{clients?.length || 0}</h1>
          </div>
          <div className="cart-clients  shadow-lg rounded-xl ">
            <div className="cart-head">
              <p>{t('clients.totalRevenue')}</p>
              <LuTrendingUp className="cart-total-icn cart-icn" />
            </div>
            <h1 className=" text-blue-600 ">{formatMoney(total || 0, userData?.currency, i18n.language)}</h1>
          </div>
        </div>
        <div className="Search-Form my-4">
          <ClientFilterBar />
        </div>

        <ClientsCard />
      </div>
    </>
  );
};

export default Clients;
