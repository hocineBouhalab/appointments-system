import React, { useEffect, useMemo } from "react";
import "./topservices.css";
import useServiceStore from "../../store/serviceStore";
import { useTranslation } from "react-i18next";
import { formatMoney } from "../../services/currencyUtils";
import useAnalyticsStore from "../../store/analyticsStore";

const TopServices = () => {
  const { t, i18n } = useTranslation();
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const servicesFiltred = useMemo(() => {
    return [...services].sort((a, b) => {
      return Number(b.totalBookingPrice) - Number(a.totalBookingPrice) || 0;
    });
  }, [services]);

  const maxServiceRevenu = useMemo(() => {
    if (services?.length === 0) return 0;
    const max = Math.max(...services.map((s) => Number(s.totalBookingPrice)));
    return max === 0 ? 1 : max;
  }, [services]);

  useEffect(() => {
    fetchService();
  }, []);

  return (
    <div className="topservices w-full h-full">
      <div className="ts-head">
        <h3>{t('reports.topServicesTitle', 'Top Services by Revenue')}</h3>
        <p>{t('reports.topServicesSubtitle', 'Performance of each service')}</p>
      </div>
      <div className="ts-list">
        {servicesFiltred.map((item, index) => {
          const percent =
            (Number(item.totalBookingPrice) / maxServiceRevenu) * 100;
          return (
            <div className="ts-row" key={item.id}>
              <div className="ts-row-head">
                <div className="ts-left">
                  <span className="ts-rank">{index + 1}</span>
                  <span className="ts-name">{item.name}</span>
                </div>
                <div className="ts-right">
                   <div className="ts-amount">{formatMoney(item.totalBookingPrice || 0, userData?.currency, i18n.language)}</div>
                  <div className="ts-book">
                    {item.totalBookingCount || 0} {t('reports.bookings', 'bookings')}
                  </div>
                </div>
              </div>
              <div className="ts-progress">
                <div className="ts-track" />
                <div
                  className={`ts-bar bar-blue`}
                  style={{
                    width: `${percent}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TopServices;
