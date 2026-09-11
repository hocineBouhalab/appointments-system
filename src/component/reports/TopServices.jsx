import React, { useEffect, useMemo } from "react";
import "./topservices.css";
import useServiceStore from "../../store/serviceStore";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import useAnalyticsStore from "../../store/analyticsStore";
import useAppointmentsStore from "../../store/appointmentsStore";
import { stringToColor } from "../../services/colorUtils";

const TopServices = () => {
  const { t, i18n } = useTranslation();

  const currency = useAnalyticsStore((state) => state.currency);
  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const Appointments = useAppointmentsStore((state) => state.allDataForAnalytics); // ✅ استخدام كل البيانات للحسابات

  const servicesStats = useMemo(() => {
    if (!services || !Appointments) return [];

    return services.map((service, index) => {
      const serviceAppointments = Appointments.filter(app =>
        (app.serviceId === service.id || (app.service || "").toLowerCase() === (service.name || "").toLowerCase()) &&
        app.status === "confirmed"
      );

      const totalRevenue = serviceAppointments.reduce((sum, app) => sum + (Number(app.price) || 0), 0);
      const totalCount = serviceAppointments.length;

      return {
        ...service,
        totalBookingPrice: totalRevenue,
        totalBookingCount: totalCount,
        color: stringToColor(service.id || service.name)
      };
    }).sort((a, b) => b.totalBookingPrice - a.totalBookingPrice);
  }, [services, Appointments]);

  const maxServiceRevenu = useMemo(() => {
    if (servicesStats.length === 0) return 1;
    const max = Math.max(0, ...servicesStats.map((s) => s.totalBookingPrice));
    return max <= 0 ? 1 : max;
  }, [servicesStats]);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  return (
    <div className="topservices w-full h-full">
      <div className="ts-head">
        <h3>{t('reports.topServicesTitle', 'Top Services by Revenue')}</h3>
        <p>{t('reports.topServicesSubtitle', 'Performance of each service')}</p>
      </div>
      <div className="ts-list">
        {servicesStats.map((item, index) => {
          const percent = (item.totalBookingPrice / maxServiceRevenu) * 100;

          return (
            <div className="ts-row" key={item.id}>
              <div className="ts-row-head">
                <div className="ts-left">
                  <span className="ts-rank">{index + 1}</span>
                  <span className="ts-name">{item.name}</span>
                </div>
                <div className="ts-right">
                  <div className="ts-amount flex items-center gap-1.5">
                    <span className="text-[10px] px-1 py-0.5 rounded bg-blue-50 border border-blue-100 uppercase">{getCurrencySymbol(currency)}</span>
                    {formatMoney(item.totalBookingPrice, currency, i18n.language)}
                  </div>
                  <div className="ts-book">
                    {item.totalBookingCount} {t('reports.bookings', 'bookings')}
                  </div>
                </div>
              </div>
              <div className="ts-progress">
                <div className="ts-track" />
                <div
                  className={`ts-bar`}
                  style={{
                    width: `${percent}%`,
                    backgroundColor: item.color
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
