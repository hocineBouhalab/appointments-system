import React, { useEffect, useState } from "react";
import { MoreHorizontal, Clock, TrendingUp, Trash2, Edit3 } from "lucide-react";
import useServiceStore from "../../store/serviceStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import useUiStore from "../../store/uiStore";
import useAppointmentsStore from "../../store/appointmentsStore";

const ServiceCard = () => {
  const { t, i18n } = useTranslation();
  const { showConfirm } = useUiStore();
  const [openMenuId, setOpenMenuId] = useState(null);

  const fetchService = useServiceStore((state) => state.fetchService);
  const activeService = useServiceStore((state) => state.activeService);
  const filteredService = useServiceStore((state) => state.filteredService);
  const deleteService = useServiceStore((state) => state.deleteService);
  const setEditingService = useServiceStore((state) => state.setEditingService);
  const ToggleService = useServiceStore((state) => state.ToggleService);

  const userData = useAnalyticsStore((state) => state.userData[0]);
  const currency = useAnalyticsStore((state) => state.currency);
  const allAppointments = useAppointmentsStore((state) => state.allDataForAnalytics); // ✅ البيانات الكاملة للحسابات

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.service-menu-container')) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

  const handleDelete = (id) => {
    showConfirm({
      title: t('common.delete') + "?",
      text: t('dashboard.deleteConfirmText'),
      confirmButtonText: t('common.delete'),
      cancelButtonText: t('common.cancel'),
      onConfirm: () => {
        deleteService(id);
      },
    });
    setOpenMenuId(null);
  };

  const handleEdit = (service) => {
    setEditingService(service);
    ToggleService();
    setOpenMenuId(null);
  };

  return (
    <>
      {filteredService &&
        filteredService.map((s) => (
          <div
            key={s.id}
            className="service-card bg-white border border-slate-100 rounded-2xl p-4 shadow-sm hover:shadow-lg transition-all duration-200"
          >
            {/* Header: Title and Menu */}
            <div className="flex justify-between items-start mb-2 relative">
              <h3 className="font-bold text-gray-800 text-base leading-tight">
                {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : (s.name.charAt(0).toUpperCase() + s.name.slice(1))}
              </h3>

              <div className="service-menu-container">
                <button
                  onClick={() => setOpenMenuId(openMenuId === s.id ? null : s.id)}
                  className="text-gray-400 hover:text-gray-600 cursor-pointer p-1 rounded-full hover:bg-slate-50 transition-colors"
                >
                  <MoreHorizontal size={20} />
                </button>

                {openMenuId === s.id && (
                  <div className="absolute right-0 top-8 w-36 bg-white border border-slate-100 rounded-xl shadow-xl z-50 py-1 animate-in fade-in zoom-in duration-150">
                    <button
                      onClick={() => handleEdit(s)}
                      className="w-full px-4 py-2 text-sm text-slate-600 flex items-center gap-2 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Edit3 size={16} className="text-blue-500" /> {t('common.edit')}
                    </button>
                    <button
                      onClick={() => handleDelete(s.id)}
                      className="w-full px-4 py-2 text-sm text-red-600 flex items-center gap-2 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 size={16} /> {t('common.delete')}
                    </button>
                  </div>
                )}
              </div>
            </div>
            {/* Badge */}
            <div className="mb-3">
              <span className="bg-blue-50 text-blue-600 text-xs font-semibold px-3 py-1 rounded-full border border-blue-100">
                {s.category}
              </span>
            </div>
            {/* Description */}
            <p className="text-gray-500 text-sm mb-4 overflow-hidden line-clamp-2 break-words leading-relaxed w-full min-h-10">
              {i18n.language?.startsWith('ar') && s.description_ar ? s.description_ar : s.description}
            </p>

            {/* Price and Duration */}
            <div className="flex items-center gap-4 mb-4">
              <div className="flex items-center gap-2 text-green-600 font-bold text-base">
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-50 border border-green-100 uppercase">{currency}</span>
                <span>{formatMoney(s.price, currency, i18n.language)}</span>
              </div>
              <div className="flex items-center text-slate-500 text-sm gap-1 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                <Clock size={14} className="text-blue-500" />
                <span className="font-semibold">
                  {s.duration || 30} {t('common.minutes')}
                </span>
              </div>
            </div>

            {/* Footer: Analytics and Toggle */}
            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2 text-cyan-500">
                <TrendingUp size={16} />
                <span className="text-sm font-medium text-gray-600">
                  {allAppointments.filter(app => app.serviceId === s.id || app.service?.toLowerCase() === s.name?.toLowerCase()).length} {t('services.bookings')}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-medium">
                  {s.isActive ? t('services.active') : t('services.inactive')}
                </span>
                <button
                  onClick={() => activeService(s.id, s.isActive)}
                  className={`relative cursor-pointer inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${s.isActive ? "bg-blue-600" : "bg-gray-200"
                    }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${s.isActive
                        ? i18n.language?.startsWith('ar')
                          ? "-translate-x-6"
                          : "translate-x-6"
                        : i18n.language?.startsWith('ar')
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
