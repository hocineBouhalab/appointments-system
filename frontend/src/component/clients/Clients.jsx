import React, { useEffect } from "react";
import "./clients.css";
import { GoPeople } from "react-icons/go";
import { LuTrendingUp } from "react-icons/lu";
import ClientsCard from "./ClientForm";
import useClientsStore from "../../store/clientsStore";
import useAnalyticsStore from "../../store/analyticsStore";
import useAuthStore from "../../store/useAuthStore";
import ClientFilterBar from "./Search";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const Clients = () => {
  const { t, i18n } = useTranslation();
  const totalClients = useClientsStore((state) => state.totalCount);
  const total = useAnalyticsStore((state) => state.total);
  const fetchSummaryReport = useAnalyticsStore(
    (state) => state.fetchSummaryReport,
  );
  const user = useAuthStore((state) => state.user);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);

  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

  useEffect(() => {
    fetchSummaryReport();
  }, [fetchSummaryReport]);

  useEffect(() => {
    if (businessUid) {
      const unsub = fetchTotalUser(businessUid);
      return () => unsub && unsub();
    }
  }, [fetchTotalUser, businessUid]);

  return (
    <>
      <div className="clients clients-page section">
        <div className="clients-head head clients-page-heading">
          <h1>{t('clients.title')}</h1>
          <p>{t('clients.subtitle')}</p>
        </div>
        <div className="clients-carts">
          <div className="cart-clients">
            <div className="cart-head">
              <p>{t('clients.totalClients')}</p>
              <GoPeople
                className="cart-total-icn cart-icn clients-total-icon"
                aria-hidden="true"
              />
            </div>
            <h2>{totalClients || 0}</h2>
          </div>
          <div className="cart-clients">
            <div className="cart-head">
              <p>{t('clients.totalRevenue')}</p>
              <LuTrendingUp
                className="cart-total-icn cart-icn clients-revenue-icon"
                aria-hidden="true"
              />
            </div>
            <h2>{formatMoney(total || 0, userData?.currency, i18n.language)}</h2>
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
