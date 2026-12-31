import React, { useEffect, useState } from "react";
import {
  HiDotsHorizontal,
  HiOutlinePhone,
} from "react-icons/hi";
import "./clients.css";
import useClientsStore from "../../store/clientsStore";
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
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const { showConfirm, showToast } = useUiStore();
  const user = useAuthStore((state) => state.user);

  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;
  const fetchClient = useClientsStore((state) => state.fetchClient);
  const fetchMoreClients = useClientsStore((state) => state.fetchMoreClients);
  const hasMoreClients = useClientsStore((state) => state.hasMore);
  const deleteClient = useClientsStore((state) => state.deleteClient);
  const filteredClients = useClientsStore((state) => state.filteredClients);
  const userData = useAnalyticsStore((state) => state.userData[0]);

  const loyaltyConfig = useLoyaltyStore((state) => state.loyaltyConfig);
  const fetchLoyaltyConfig = useLoyaltyStore(
    (state) => state.fetchLoyaltyConfig,
  );

  const formatDate = (value) => {
    if (!value) return "N/A";
    const parsedDate = new Date(value);
    if (Number.isNaN(parsedDate.getTime())) return "N/A";
    return parsedDate.toLocaleDateString(
      i18n.language?.startsWith("ar") ? "ar-SA" : "en-US",
      {
        month: "short",
        day: "numeric",
      },
    );
  };

  useEffect(() => {
    if (businessUid) {
      fetchClient(businessUid);
      fetchLoyaltyConfig(businessUid);
    }
  }, [fetchClient, fetchLoyaltyConfig, businessUid]);

  const handleLoadMore = async () => {
    setIsLoadingMore(true);
    await fetchMoreClients(businessUid);
    setVisibleCount((count) => count + 50);
    setIsLoadingMore(false);
  };

  return (
    <>
      <div className="clients-form ">
        {filteredClients?.length > 0 ? (
          filteredClients.slice(0, visibleCount).map((client) => {
            const apptsCount = Number(
              client.appointmentsCount ?? client.visitCount ?? 0,
            );
            const totalSpent = Number(client.totalSpent || 0);

            let clientTier = null;
            if (loyaltyConfig?.enabled && loyaltyConfig?.tiers?.length > 0) {
              const sortedTiers = [...loyaltyConfig.tiers].sort(
                (a, b) => b.requiredBookings - a.requiredBookings,
              );

              const confirmedCount = Number(
                client.loyaltyVisitCount ?? client.visitCount ?? 0,
              );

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
                className={`cart-client-form ${showMenu === client.id ? "menu-open" : ""} ${clientTier ? "vip" : ""}`}
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <div className="client-card-avatar">
                      {(client.name || "NA").toUpperCase().slice(0, 2)}
                    </div>
                    <div className="overflow-hidden">
                      <h3 className="client-card-name">
                        {client.name || "Unknown Client"}
                        {clientTier && (
                          <span
                            className="client-vip-badge"
                            title={`${clientTier.name} (${clientTier.discountPercentage}% OFF)`}
                          >
                            <MdOutlineCardMembership /> VIP
                          </span>
                        )}
                      </h3>
                      <p className="client-card-joined">
                        {t("clients.joined")} {formatDate(client.joinedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMenu(showMenu === client.id ? null : client.id);
                      }}
                      className="client-menu-toggle"
                      aria-label={t("common.actions", "Actions")}
                      aria-expanded={showMenu === client.id}
                    >
                      <HiDotsHorizontal size={18} />
                    </button>

                    {showMenu === client.id && (
                      <div className="client-menu">
                        <Link
                          to={`/client/${client.id}`}
                          className="client-menu-link"
                        >
                          {t("clients.viewHistory")}
                        </Link>
                        <button
                          type="button"
                          className="client-menu-delete"
                          onClick={() => {
                            setShowMenu(null);
                            showConfirm({
                              title: t("clients.deleteConfirmTitle"),
                              text: t("clients.deleteConfirmText"),
                              confirmButtonText: t("clients.deleteConfirmYes"),
                              cancelButtonText: t("clients.deleteConfirmNo"),
                              onConfirm: async () => {
                                try {
                                  await deleteClient(client.id);
                                  showToast(
                                    t("clients.deleteSuccess"),
                                    "success",
                                  );
                                } catch (error) {
                                  console.error(
                                    "Failed to delete client from the list:",
                                    error,
                                  );
                                  showToast(
                                    i18n.language?.startsWith("ar")
                                      ? "تعذر حذف العميل. يرجى المحاولة مرة أخرى."
                                      : "Could not delete the client. Please try again.",
                                    "error",
                                  );
                                }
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

                <div className="client-contact-list">
                  <div className="flex items-center gap-2 text-slate-500">
                    <HiOutlinePhone size={14} className="text-slate-400" />
                    <span className="text-[14px] font-medium">
                      {client.number || "N/A"}
                    </span>
                  </div>
                </div>

                <div className="client-card-stats">
                  <div className="client-card-stat">
                    <p className="client-card-stat-value">
                      {apptsCount}
                    </p>
                    <p className="client-card-stat-label">
                      {t("clients.appts")}
                    </p>
                  </div>
                  <div className="client-card-stat">
                    <p className="client-card-stat-value spent">
                      {formatMoney(
                        totalSpent,
                        userData?.currency,
                        i18n.language,
                      )}
                    </p>
                    <p className="client-card-stat-label">
                      {t("clients.total")}
                    </p>
                  </div>
                  <div className="client-card-stat">
                    <p className="client-card-stat-value">
                      {client.lastVisit
                        ? formatDate(client.lastVisit)
                        : client.joinedAt
                          ? formatDate(client.joinedAt)
                          : "N/A"}
                    </p>
                    <p className="client-card-stat-label">
                      {t("clients.lastVisit")}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="client-empty-state">
            <div className="client-empty-icon">
              <HiOutlineUserGroup aria-hidden="true" />
            </div>

            <h3>
              {t("clients.noClients")}
            </h3>
            <p>
              {t("clients.noClientsDesc")}
            </p>
          </div>
        )}
      </div>

      {hasMoreClients && (
        <div className="flex justify-center mt-8 mb-4">
          <button
            onClick={handleLoadMore}
            disabled={isLoadingMore}
            className="client-load-more"
          >
            {isLoadingMore
              ? t("common.loading", "Loading...")
              : i18n.language?.startsWith("ar")
                ? "تحميل 50 آخرين"
                : "Load 50 more"}
          </button>
        </div>
      )}
    </>
  );
};

export default ClientsCard;
