import React, { useEffect } from "react";
import { MoreHorizontal, DollarSign, Clock, TrendingUp } from "lucide-react";
import useServiceStore from "../../store/serviceStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { getCurrencySymbol, formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";

const ServiceCard = () => {
  const { t, i18n } = useTranslation();
  const fetchService = useServiceStore((state) => state.fetchService);
  const activeService = useServiceStore((state) => state.activeService);
  const filteredService = useServiceStore((state) => state.filteredService);
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currencySymbol = getCurrencySymbol(userData?.currency);

  useEffect(() => {
    fetchService();
  }, []);

  if (!filteredService || filteredService.length === 0) {
    return (
      <div className="col-span-full py-10 text-center text-gray-400 font-medium">
        {t('services.noServicesFound')}
      </div>
    );
  }

  return (
    <>
      {filteredService &&
        filteredService.map((s) => (
          <div
            key={s.id}
            className="service-card bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-lg transition-all duration-200"
          >
            {/* Header: Title and Menu */}
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-bold text-gray-800 text-base leading-tight">
                {s.name.charAt(0).toUpperCase() + s.name.slice(1)}
              </h3>
              <button className="text-gray-400 hover:text-gray-600 cursor-pointer">
                <MoreHorizontal size={20} />
              </button>
            </div>
            {/* Badge */}
            <div className="mb-3">
              <span className="bg-blue-50 text-blue-600 text-xs font-semibold px-3 py-1 rounded-full border border-blue-100">
                {s.category}
              </span>
            </div>
            {/* Description */}
            <p className="text-gray-500 text-sm mb-4 overflow-hidden line-clamp-2 break-words leading-relaxed w-full min-h-10">
              {s.description}
            </p>
            {/* Price and Time */}
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center text-green-600 font-bold text-base">
                <DollarSign size={18} />
                <span>{formatMoney(s.price, userData?.currency, i18n.language)}</span>
              </div>
              <div className="flex items-center text-gray-400 text-sm gap-1">
                <Clock size={16} />
                <span>{t('services.bySchedule')}</span>
              </div>
            </div>
            {/* Footer: Analytics and Toggle */}
            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2 text-cyan-500">
                <TrendingUp size={16} />
                <span className="text-sm font-medium text-gray-600">
                  {s.totalBookingCount || 0} {t('services.bookings')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-medium">
                  {s.isActive ? t('services.active') : t('services.inactive')}
                </span>
                <button
                  onClick={() => activeService(s.id, s.isActive)}
                  className={`relative cursor-pointer inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                    s.isActive ? "bg-blue-600" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      s.isActive
                        ? i18n.language === "ar"
                          ? "-translate-x-6"
                          : "translate-x-6"
                        : i18n.language === "ar"
                        ? "-translate-x-1"
                        : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        ))}
    </>
  );
};

export default ServiceCard;
