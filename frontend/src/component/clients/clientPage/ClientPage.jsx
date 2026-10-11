import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./clientPage.css";
import { HiArrowLeft } from "react-icons/hi2";
import { MdOutlineMail } from "react-icons/md";
import { IoCallOutline } from "react-icons/io5";
import { LuCalendar } from "react-icons/lu";
import { IoCashOutline } from "react-icons/io5";
import { RiHashtag } from "react-icons/ri";
import { FaRegCheckCircle } from "react-icons/fa";
import { RiErrorWarningLine } from "react-icons/ri";
import AppointmentHistory from "./ClientInfoForm";
import useClientsStore from "../../../store/clientsStore";
import useAppointmentsStore from "../../../store/appointmentsStore";
import useAnalyticsStore from "../../../store/analyticsStore";
import useAuthStore from "../../../store/useAuthStore";
import { formatMoney, getCurrencySymbol } from "../../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import useLoyaltyStore from "../../../store/loyaltyStore";
import { MdOutlineCardMembership } from "react-icons/md";

const ClientPage = () => {
  const { t, i18n } = useTranslation();
  const param = useParams();
  const clientId = param.clientId;
  const navigate = useNavigate();
  console.info(clientId);

  const user = useAuthStore((state) => state.user);
  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
  const appointemnts = useAppointmentsStore((state) => state.allDataForAnalytics);
  const fetchAppoint = useAppointmentsStore((state) => state.fetchAppoint);
  const fetchClientbyNum = useClientsStore((state) => state.fetchClientbyNum);
  const clientInfo = useClientsStore((state) => state.clientInfo);
  const fetchClientInfo = useClientsStore((state) => state.fetchClientInfo);

  const currency = useAnalyticsStore((state) => state.currency);
  const loyaltyConfig = useLoyaltyStore((state) => state.loyaltyConfig);
  const fetchLoyaltyConfig = useLoyaltyStore((state) => state.fetchLoyaltyConfig);

  console.info(clientInfo);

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

  useEffect(() => {
    if (businessUid) {
      const unsubAppoint = fetchAppoint(businessUid);
      return () => unsubAppoint && unsubAppoint();
    }
  }, [businessUid, fetchAppoint]);

  const fetch = !clientInfo || !appointemnts
    ? []
    : (fetchClientbyNum(clientInfo.number, appointemnts) || []);

  const confirme = fetch.filter((app) => {
    return app.status === "confirmed" || app.status === "completed";
  });
  const pending = fetch.filter((app) => {
    return app.status === "pending";
  });

  let clientTier = null;
  if (loyaltyConfig?.enabled && loyaltyConfig?.tiers?.length > 0) {
    const sortedTiers = [...loyaltyConfig.tiers].sort((a, b) => b.requiredBookings - a.requiredBookings);
    
    // Count unique visit dates for confirmed appointments
    const uniqueDates = new Set();
    confirme.forEach(app => {
      const dateKey = app.date || (app.createdAt ? new Date(app.createdAt).toISOString().split('T')[0] : null);
      if (dateKey) uniqueDates.add(dateKey);
    });
    const confirmedCount = uniqueDates.size;
    const discountApplyMode = loyaltyConfig.discountApplyMode || 'all_after_threshold';

    for (const tier of sortedTiers) {
      if (discountApplyMode === 'all_after_threshold') {
        if (confirmedCount >= tier.requiredBookings) {
          clientTier = tier;
          break;
        }
      } else if (discountApplyMode === 'only_at_threshold') {
        if (confirmedCount > 0 && (confirmedCount + 1) % (Number(tier.requiredBookings || 0) + 1) === 0) {
          clientTier = tier;
          break;
        }
      }
    }
  }

  return (
    <>
      <section className="clientSection h-full ">
        <button onClick={() => navigate(-1)} className="btn-back w-40 h-10">
          <HiArrowLeft className=" text-[16px] " />
          {t('clients.backToClients')}
        </button>
        <div className="client-cart px-7">
          <div className="client">
            <div className={`clientlogo ${clientTier ? 'ring-4 ring-amber-200' : ''}`}>
              {clientInfo?.name ? clientInfo?.name.slice(0, 2).toUpperCase() : "NU"}
            </div>
            <div className="client-info">
              <h1 className="flex items-center gap-2">
                {clientInfo?.name ? clientInfo?.name?.charAt(0).toUpperCase() + clientInfo?.name?.slice(1).toLowerCase() : "UNDIFIND"}
                {clientTier && (
                   <span className="text-[12px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-md flex items-center gap-1 font-bold" title={`${clientTier.name} (${clientTier.discountPercentage}% OFF)`}>
                     <MdOutlineCardMembership size={14} /> {clientTier.name}
                   </span>
                )}
              </h1>
              <div className="infoCl">
                <span>
                  <span>
                    <MdOutlineMail />
                  </span>
                  {clientInfo?.email || t('clients.noEmail')}
                </span>
                <span>
                  <span>
                    <IoCallOutline />
                  </span>
                  {clientInfo?.number}
                </span>
                <span>
                  <span>
                    <LuCalendar />
                  </span>
                  {t('clients.joined')}{" "}
                  {clientInfo?.joinedAt ? new Date(clientInfo.joinedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  }) : ""}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="clientInfo-carts">
          <div
            className="cart-clientInfo hover:scale-[1.02] transition-all duration-200 hover:shadow-md shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="0"
          >
            <div className="cart-head-reports">
              <p>{t('clients.totalAppointments')}</p>
              <RiHashtag className="cart-icn text-green-600" />
            </div>
            <h1 className="text-green-600">{fetch?.length || 0}</h1>
          </div>

          <div
            className="cart-clientInfo hover:scale-[1.02] transition-all duration-200 hover:shadow-md shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="100"
          >
            <div className="cart-head-reports">
              <p>{t('clients.totalSpent')}</p>
              <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 font-black text-lg shadow-sm border border-blue-100">
                {getCurrencySymbol(currency)}
              </div>
            </div>
            <h1 className="text-blue-600">
              {formatMoney(
                (confirme || []).reduce((sum, app) => sum + Number(app.price || 0), 0),
                currency,
                i18n.language
              )}
            </h1>
          </div>

          <div
            className="cart-clientInfo hover:scale-[1.02] hover:shadow-md shadow-lg rounded-xl transition-all duration-200"
            data-aos="zoom-in"
            data-aos-delay="200"
          >
            <div className="cart-head-reports">
              <p>{t('clients.confirmed')}</p>
              <FaRegCheckCircle className="cart-icn text-cyan-400" />
            </div>
            <h1 className="text-cyan-400">{confirme?.length}</h1>
          </div>

          <div
            className="cart-clientInfo hover:scale-[1.02] transition-all duration-300 hover:shadow-md shadow-lg rounded-xl"
            data-aos="zoom-in"
            data-aos-delay="300"
          >
            <div className="cart-head-reports">
              <p>{t('clients.pending')}</p>
              <RiErrorWarningLine className="cart-icn text-orange-400" />
            </div>
            <h1 className="text-orange-400">{pending?.length}</h1>
            <h3></h3>
          </div>
        </div>
        <AppointmentHistory number={clientInfo?.number} appLength={fetch?.length || 0} />
      </section>
    </>
  );
};

export default ClientPage;
