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
import { getCurrencySymbol, formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const Clients = () => {
  const { t, i18n } = useTranslation();
  const clients = useClientsStore((state) => state.clients);
  const totalRevenu = useAnalyticsStore((state) => state.totalRevenu);
  const total = useAnalyticsStore((state) => state.total);
  const user = useAuthStore((state) => state.user);
  const appointments = useAppointmentsStore((state) => state.Appointments);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const currencySymbol = getCurrencySymbol(userData?.currency);

  const calcMonthlyAppointments = useAnalyticsStore(
    (state) => state.calcMonthlyAppointments,
  );

  useEffect(() => {
    if (appointments && user?.uid) {
      calcMonthlyAppointments(appointments, user.uid);
    }
  }, [appointments, calcMonthlyAppointments, user?.uid]);

  useEffect(() => {
    if (user?.uid) {
      const unsub = totalRevenu(user.uid);
      return () => unsub && unsub();
    }
  }, [totalRevenu, user?.uid]);

  useEffect(() => {
    if (user?.uid) {
      const unsub = fetchTotalUser(user.uid);
      return () => unsub && unsub();
    }
  }, [fetchTotalUser, user?.uid]);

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
