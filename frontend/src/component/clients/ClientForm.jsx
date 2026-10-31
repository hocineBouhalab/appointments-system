import React, { useEffect, useState } from "react";
import {
  HiDotsHorizontal,
  HiOutlineMail,
  HiOutlinePhone,
} from "react-icons/hi";
import "./clients.css";
import useClientsStore from "../../store/clientsStore";
import useAppointmentsStore from "../../store/appointmentsStore"; // ✅ تم الإصلاح: استيراد المتجر
import { HiOutlineUserGroup } from "react-icons/hi";
import useAuthStore from "../../store/useAuthStore";
import useUiStore from "../../store/uiStore";
import { Link } from "react-router-dom";
import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import useLoyaltyStore from "../../store/loyaltyStore";
import { MdOutlineCardMembership } from "react-icons/md";

const ClientsCard = () => {
  const { t, i18n } = useTranslation();
  const [showMenu, setShowMenu] = useState(null);
  const [visibleCount, setVisibleCount] = useState(50);
  const { showConfirm, showToast } = useUiStore();
  const user = useAuthStore((state) => state.user);

  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const deleteClient = useClientsStore((state) => state.deleteClient);
  const filteredClients = useClientsStore((state) => state.filteredClients);
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const allAppointments = useAppointmentsStore(
    (state) => state.allDataForAnalytics,
  );
  const userData = useAnalyticsStore((state) => state.userData[0]);

  const loyaltyConfig = useLoyaltyStore((state) => state.loyaltyConfig);
  const fetchLoyaltyConfig = useLoyaltyStore(
    (state) => state.fetchLoyaltyConfig,
  );

  const formatDate = (value) => {
    if (!value) return "N/A";
    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) return "N/A";
    return parsedDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };

  useEffect(() => {
    if (businessUid) {
      fetchClient(businessUid);
      fetchAppoint(businessUid);
      fetchLoyaltyConfig(businessUid);
    }
  }, [fetchClient, fetchAppoint, fetchLoyaltyConfig, businessUid]);

  return (
    <>
      <div className="clients-form ">
        {filteredClients?.length > 0 ? (
          filteredClients.slice(0, visibleCount).map((client) => {
            const clientAppts = (allAppointments || []).filter((app) => {
              const p1 = String(app.number || "").replace(/\D/g, "");
              const p2 = String(client.number || "").replace(/\D/g, "");
              if (!p1 || !p2) return false;
              if (p1 === p2) return true;

              const core1 = p1.length >= 9 ? p1.slice(-9) : p1;
              const core2 = p2.length >= 9 ? p2.slice(-9) : p2;
              return core1 === core2 && core1.length >= 8;
            });
            const apptsCount = clientAppts.length;
            const totalSpent = clientAppts
              .filter((app) => app.status === "confirmed")
              .reduce((sum, app) => sum + Number(app.price || 0), 0);

            let clientTier = null;
            if (loyaltyConfig?.enabled && loyaltyConfig?.tiers?.length > 0) {
              const sortedTiers = [...loyaltyConfig.tiers].sort(
                (a, b) => b.requiredBookings - a.requiredBookings,
              );

              const uniqueDates = new Set();
              clientAppts.forEach((app) => {
                if (app.status === "confirmed" || app.status === "completed") {
                  const dateKey =
                    app.date ||
                    (app.createdAt
                      ? new Date(app.createdAt).toISOString().split("T")[0]
                      : null);
                  if (dateKey) uniqueDates.add(dateKey);
                }
              });
              const confirmedCount = uniqueDates.size;

              const discountApplyMode =
                loyaltyConfig.discountApplyMode || "all_after_threshold";

              for (const tier of sortedTiers) {
                if (discountApplyMode === "all_after_threshold") {
                  if (confirmedCount >= tier.requiredBookings) {
                    clientTier = tier;
                    break;
                  }
                } else if (discountApplyMode === "only_at_threshold") {
                  if (
                    confirmedCount > 0 &&
                    (confirmedCount + 1) %
                      (Number(tier.requiredBookings || 0) + 1) ===
                      0
                  ) {
                    clientTier = tier;
                    break;
                  }
                }
              }
            }

            return (
              <div
                key={client.id}
                className={`cart-client-form bg-white rounded-2xl p-4 border border-slate-100 shadow-sm hover:shadow-md transition-all duration-200 hover:scale-[1.03] w-full sm:w-[calc(50%-10px)] lg:w-[calc(33.333%-14px)] xl:max-w-[320px] ${showMenu === client.id ? "z-50" : "z-10"} ${clientTier ? "border-amber-200 ring-1 ring-amber-100/50" : ""}`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-linear-to-br from-blue-700 to-blue-400 flex items-center bg-l justify-center text-white font-bold text-sm shrink-0">
                      {(client.name || "NA").toUpperCase().slice(0, 2)}
                    </div>
                    <div className="overflow-hidden">
                      <h3 className="text-[16px] font-bold text-slate-800 truncate leading-tight flex items-center gap-1.5">
                        {client.name || "Unknown Client"}
                        {clientTier && (
                          <span
                            className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-md flex items-center gap-0.5"
                            title={`${clientTier.name} (${clientTier.discountPercentage}% OFF)`}
                          >
                            <MdOutlineCardMembership /> VIP
                          </span>
                        )}
                      </h3>
                      <p className="text-[12px] text-slate-400 font-medium">
                        {t("clients.joined")} {formatDate(client.joinedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="relative">
                    <button
                      onClick={() => {
                        setShowMenu(showMenu === client.id ? null : client.id);
                      }}
                      className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer "
                    >
                      <HiDotsHorizontal size={18} />
                    </button>

                    {showMenu === client.id && (
                      <div
                        className={`absolute ${i18n.language === "ar" ? "left-0" : "right-0"} mt-1 w-32 bg-white rounded-xl shadow-xl border border-slate-50 z-[100] py-1 overflow-hidden`}
                      >
                        <Link
                          to={`/client/${client.id}`}
                          className={`w-full ${i18n.language === "ar" ? "text-right" : "text-left"} block px-3 py-2 text-[13px] cursor-pointer font-semibold text-slate-600 hover:bg-slate-50 transition-colors`}
                        >
                          {t("clients.viewHistory")}
                        </Link>
                        <button
                          className={`w-full ${i18n.language === "ar" ? "text-right" : "text-left"} px-3 py-2 text-[13px] cursor-pointer font-semibold text-red-500 hover:bg-red-50 transition-colors`}
                          onClick={() => {
                            setShowMenu(null);
                            showConfirm({
                              title: t("clients.deleteConfirmTitle"),
                              text: t("clients.deleteConfirmText"),
                              confirmButtonText: t("clients.deleteConfirmYes"),
                              cancelButtonText: t("clients.deleteConfirmNo"),
                              onConfirm: () => {
                                deleteClient(client.id);
                                showToast(
                                  t("clients.deleteSuccess"),
                                  "success",
                                );
                              },
                            });
                          }}
                        >
                          {t("clients.delete")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 mb-4 border-b border-slate-50 pb-4">
                  <div className="flex items-center gap-2 text-slate-500">
                    <HiOutlineMail size={14} className="text-slate-400" />
                    <span className="text-[14px] truncate">
                      {client.email || t("clients.noEmail")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <HiOutlinePhone size={14} className="text-slate-400" />
                    <span className="text-[14px] font-medium">
                      {client.number || "N/A"}
                    </span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-center">
                  <div>
                    <p className="text-[15px] font-bold text-slate-800 leading-none">
                      {apptsCount}
                    </p>
                    <p className="text-[11px] uppercase tracking-tighter font-bold text-slate-400 mt-1">
                      {t("clients.appts")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-cyan-500 leading-none">
                      {formatMoney(
                        totalSpent,
                        userData?.currency,
                        i18n.language,
                      )}
                    </p>
                    <p className="text-[11px] uppercase tracking-tighter font-bold text-slate-400 mt-1">
                      {t("clients.total")}
                    </p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-slate-800 leading-none">
                      {client.lastVisit
                        ? formatDate(client.lastVisit)
                        : client.joinedAt
                          ? formatDate(client.joinedAt)
                          : "N/A"}
                    </p>
                    <p className="text-[11px] uppercase tracking-tighter font-bold text-slate-400 mt-1">
                      {t("clients.lastVisit")}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center py-10 px-6 text-center bg-slate-50/50 rounded-3xl border-2 border-dashed border-slate-200">
            <div className="w-20 h-20 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-6 shadow-sm">
              <HiOutlineUserGroup className="w-10 h-10" />
            </div>

            <h3 className="text-2xl font-bold text-slate-800 mb-2">
              {t("clients.noClients")}
            </h3>
            <p className="text-slate-500 max-w-sm mx-auto mb-8 font-medium">
              {t("clients.noClientsDesc")}
            </p>
          </div>
        )}
      </div>

      {filteredClients?.length > visibleCount && (
        <div className="flex justify-center mt-8 mb-4">
          <button
            onClick={() => setVisibleCount((prev) => prev + 50)}
            className="px-6 py-2.5 bg-white border-2 border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm"
          >
            {i18n.language?.startsWith("ar") ? "عرض المزيد" : "Load More"}
          </button>
        </div>
      )}
    </>
  );
};

export default ClientsCard;
