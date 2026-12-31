import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./clientPage.css";
import { HiArrowLeft } from "react-icons/hi2";
import { IoCallOutline } from "react-icons/io5";
import { LuCalendar } from "react-icons/lu";
import { RiHashtag } from "react-icons/ri";
import { FaRegCheckCircle } from "react-icons/fa";
import { RiErrorWarningLine } from "react-icons/ri";
import AppointmentHistory from "./ClientInfoForm";
import useClientsStore from "../../../store/clientsStore";
import useAnalyticsStore from "../../../store/analyticsStore";
import useAuthStore from "../../../store/useAuthStore";
import {
  formatMoney,
  getCurrencySymbol,
} from "../../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import useLoyaltyStore from "../../../store/loyaltyStore";
import { MdOutlineCardMembership } from "react-icons/md";

const ClientPage = () => {
  const { t, i18n } = useTranslation();
  const param = useParams();
  const clientId = param.clientId;
  const navigate = useNavigate();

  const user = useAuthStore((state) => state.user);
  const businessUid =
    user?.role === "receptionist"
      ? user?.businessUid || null
      : user?.businessUid || user?.uid;

  const clientInfo = useClientsStore((state) => state.clientInfo);
  const fetchClientInfo = useClientsStore((state) => state.fetchClientInfo);

  const currency = useAnalyticsStore((state) => state.currency);
  const loyaltyConfig = useLoyaltyStore((state) => state.loyaltyConfig);
  const fetchLoyaltyConfig = useLoyaltyStore(
    (state) => state.fetchLoyaltyConfig,
  );

  useEffect(() => {
    const fetchData = async () => {
      if (clientId) {
        await fetchClientInfo(clientId);
      }
    };
    fetchData();
  }, [clientId, fetchClientInfo]);

  useEffect(() => {
    if (businessUid) {
      const unsubLoyalty = fetchLoyaltyConfig(businessUid);
      return () => unsubLoyalty && unsubLoyalty();
    }
  }, [businessUid, fetchLoyaltyConfig]);

  const appointments = Array.isArray(clientInfo?.appointments)
    ? clientInfo.appointments
    : [];
  const confirmed = appointments.filter(
    (app) => app.status === "confirmed" || app.status === "completed",
  );
  const pending = appointments.filter((app) => app.status === "pending");

  let clientTier = null;
  if (loyaltyConfig?.enabled && loyaltyConfig?.tiers?.length > 0) {
    const sortedTiers = [...loyaltyConfig.tiers].sort(
      (a, b) => b.requiredBookings - a.requiredBookings,
    );

    // Count unique visit dates for confirmed appointments
    const uniqueDates = new Set();
    confirmed.forEach((app) => {
      const dateKey =
        app.date ||
        (app.createdAt
          ? new Date(app.createdAt).toISOString().split("T")[0]
          : null);
      if (dateKey) uniqueDates.add(dateKey);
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
          (confirmedCount + 1) % (Number(tier.requiredBookings || 0) + 1) === 0
        ) {
          clientTier = tier;
          break;
        }
      }
    }
  }

  return (
    <>
      <section className="clientSection client-profile-page">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="btn-back"
        >
          <HiArrowLeft aria-hidden="true" />
          {t("clients.backToClients")}
        </button>
        <div className="client-cart">
          <div className="client">
            <div
              className={`clientlogo ${clientTier ? "has-loyalty-tier" : ""}`}
              aria-hidden="true"
            >
              {clientInfo?.name
                ? clientInfo?.name.slice(0, 2).toUpperCase()
                : "NU"}
            </div>
            <div className="client-info">
              <h1>
                {clientInfo?.name
                  ? clientInfo?.name?.charAt(0).toUpperCase() +
                    clientInfo?.name?.slice(1).toLowerCase()
                  : t("clients.unknownClient")}
                {clientTier && (
                  <span
                    className="client-tier-badge"
                    title={`${clientTier.name} (${clientTier.discountPercentage}% OFF)`}
                  >
                    <MdOutlineCardMembership size={14} /> {clientTier.name}
                  </span>
                )}
              </h1>
              <div className="infoCl">
                {clientInfo?.number && (
                  <span className="client-profile-meta">
                    <IoCallOutline aria-hidden="true" />
                    <span>{clientInfo.number}</span>
                  </span>
                )}
                <span className="client-profile-meta">
                  <LuCalendar aria-hidden="true" />
                  <span>
                    {t("clients.joined")}{" "}
                    {clientInfo?.joinedAt
                      ? new Date(clientInfo.joinedAt).toLocaleDateString(
                          i18n.language?.startsWith("ar")
                            ? "ar-SA"
                            : "en-US",
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          },
                        )
                      : "—"}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="clientInfo-carts">
          <div className="cart-clientInfo">
            <div className="cart-head-reports">
              <p>{t("clients.totalAppointments")}</p>
              <RiHashtag className="cart-icn appointments-icon" />
            </div>
            <h2 className="client-metric-value">{appointments.length}</h2>
          </div>

          <div className="cart-clientInfo">
            <div className="cart-head-reports">
              <p>{t("clients.totalSpent")}</p>
              <div className="client-currency-icon">
                {getCurrencySymbol(currency)}
              </div>
            </div>
            <h2 className="client-metric-value spent">
              {formatMoney(
                confirmed.reduce(
                  (sum, app) => sum + Number(app.price || 0),
                  0,
                ),
                currency,
                i18n.language,
              )}
            </h2>
          </div>

          <div className="cart-clientInfo">
            <div className="cart-head-reports">
              <p>{t("clients.confirmed")}</p>
              <FaRegCheckCircle className="cart-icn confirmed-icon" />
            </div>
            <h2 className="client-metric-value confirmed">
              {confirmed.length}
            </h2>
          </div>

          <div className="cart-clientInfo">
            <div className="cart-head-reports">
              <p>{t("clients.pending")}</p>
              <RiErrorWarningLine className="cart-icn pending-icon" />
            </div>
            <h2 className="client-metric-value pending">{pending.length}</h2>
          </div>
        </div>
        <AppointmentHistory clientData={clientInfo} />
      </section>
    </>
  );
};

export default ClientPage;
