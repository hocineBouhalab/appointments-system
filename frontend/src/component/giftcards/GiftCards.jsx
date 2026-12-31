import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import useGiftCardStore from "../../store/giftCardStore";
import useAuthStore from "../../store/useAuthStore";
import useAnalyticsStore from "../../store/analyticsStore";
import { formatMoney } from "../../services/currencyUtils";
import { giftCardService } from "../../services/giftCardService";
import { LuGift, LuSearch } from "react-icons/lu";
import { HiOutlineCheckCircle, HiOutlineXCircle, HiOutlinePhone } from "react-icons/hi";
import { APP_CONFIG } from "../../config";

const getCardServices = (card) => {
  const includedServices = card?.includedServices;
  const services = Array.isArray(card?.services) && card.services.length > 0
    ? card.services
    : Array.isArray(includedServices?.services) && includedServices.services.length > 0
      ? includedServices.services
      : Array.isArray(includedServices)
        ? includedServices
        : [];

  return services
    .map((service) => {
      if (typeof service === "string") {
        return { name: service };
      }
      if (!service || typeof service !== "object") {
        return null;
      }
      return {
        ...service,
        name:
          service.name ||
          service.serviceName ||
          service.service_name ||
          service.name_ar ||
          service.nameAr ||
          service.serviceId ||
          service.id ||
          "",
        name_ar: service.name_ar || service.nameAr || null,
      };
    })
    .filter((service) => service?.name);
};

const getUsedServiceIndexes = (card) => {
  const indexes = Array.isArray(card?.usedServiceIndexes)
    ? card.usedServiceIndexes
    : card?.includedServices?.usedServiceIndexes;

  return Array.isArray(indexes)
    ? indexes
        .map((index) =>
          typeof index === "number"
            ? index
            : typeof index === "string" && index.trim()
              ? Number(index)
              : NaN,
        )
        .filter(Number.isInteger)
    : [];
};

const statusFilterStyles = {
  all: "bg-mahj-ink text-white shadow-sm",
  pending: "bg-mahj-warn-bg text-mahj-warn",
  confirmed: "bg-mahj-ok-bg text-mahj-ok",
  used: "bg-mahj-violet-tint text-mahj-violet-dark",
  cancelled: "bg-mahj-danger-bg text-mahj-danger",
};

const GiftCards = () => {
  const { i18n } = useTranslation();
  const { user } = useAuthStore();
  const userData = useAnalyticsStore((state) => state.userData[0]);
  const fetchTotalUser = useAnalyticsStore((state) => state.fetchTotalUser);
  const { giftCards, isLoading, fetchGiftCards, updateGiftCardStatus } = useGiftCardStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // 'all', 'pending', 'confirmed', 'cancelled'

  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

  useEffect(() => {
    if (businessUid) {
      fetchGiftCards(businessUid);
      fetchTotalUser(businessUid);
    }
  }, [businessUid, fetchGiftCards, fetchTotalUser]);

  const filteredCards = giftCards.filter((card) => {
    const matchesSearch = 
      card.recipientPhone?.includes(searchTerm) || 
      card.senderPhone?.includes(searchTerm) ||
      card.senderName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      card.recipientName?.toLowerCase().includes(searchTerm.toLowerCase());
    
    let matchesStatus;
    if (filterStatus === "all") {
      matchesStatus = true;
    } else if (filterStatus === "used") {
      matchesStatus = card.isUsed || card.status === "used" || getUsedServiceIndexes(card).length > 0;
    } else if (filterStatus === "confirmed") {
      matchesStatus = card.status === filterStatus && !card.isUsed;
    } else {
      matchesStatus = card.status === filterStatus;
    }
    
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status, isUsed, card) => {
    if (isUsed || status === "used") {
      return <span className="px-3 py-1 rounded-full text-xs font-bold bg-mahj-ok-bg text-mahj-ok">{i18n.language?.startsWith('ar') ? 'مستخدمة بالكامل' : 'Fully Used'}</span>;
    }
    // Check for partial usage
    const usedCount = getUsedServiceIndexes(card).length;
    if (usedCount > 0) {
      const totalServices = getCardServices(card).length || "?";
      return <span className="px-3 py-1 rounded-full text-xs font-bold bg-mahj-violet-tint text-mahj-violet-dark">{i18n.language?.startsWith('ar') ? `مستخدمة جزئياً (${usedCount}/${totalServices})` : `Partially Used (${usedCount}/${totalServices})`}</span>;
    }
    switch (status) {
      case 'confirmed': return <span className="px-3 py-1 rounded-full text-xs font-bold bg-mahj-ok-bg text-mahj-ok">{i18n.language?.startsWith('ar') ? 'مؤكدة' : 'Confirmed'}</span>;
      case 'cancelled': return <span className="px-3 py-1 rounded-full text-xs font-bold bg-mahj-danger-bg text-mahj-danger">{i18n.language?.startsWith('ar') ? 'ملغاة' : 'Cancelled'}</span>;
      default: return <span className="px-3 py-1 rounded-full text-xs font-bold bg-mahj-warn-bg text-mahj-warn">{i18n.language?.startsWith('ar') ? 'معلقة' : 'Pending'}</span>;
    }
  };

  const handleUpdateStatus = async (id, status) => {
    if (window.confirm(i18n.language?.startsWith('ar') ? 'هل أنت متأكد من تغيير حالة البطاقة؟' : 'Are you sure you want to change the card status?')) {
      await updateGiftCardStatus(businessUid, id, status);
    }
  };

  const handleMarkAsUsed = async (card) => {
    if (window.confirm(i18n.language?.startsWith('ar') ? 'هل تريد تعليم هذه البطاقة كمستخدمة بالكامل؟' : 'Mark this card as fully used?')) {
      try {
        const services = getCardServices(card);
        const allIndexes = services.map((_, idx) => idx);
        await giftCardService.redeemPartialGiftCard(businessUid, card.id, allIndexes, services.length || 1);
        fetchGiftCards(businessUid);
      } catch (err) {
        console.error('Failed to mark as used:', err);
      }
    }
  };

  return (
    <div className="giftcards-page animate-fade-in">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="app-page-title flex items-center gap-3">
            <LuGift className="text-mahj-violet" />
            {i18n.language?.startsWith('ar') ? 'إدارة بطاقات الإهداء' : 'Gift Cards Management'}
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            {i18n.language?.startsWith('ar') ? 'تابع وقم بتأكيد بطاقات الإهداء الواردة' : 'Track and confirm incoming gift cards'}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-mahj-line p-4 mb-6 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <LuSearch className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
          <input
            type="text"
            placeholder={i18n.language?.startsWith('ar') ? 'بحث بالاسم أو رقم الهاتف...' : 'Search by name or phone...'}
            className="w-full p-2.5 ps-10 border border-mahj-line rounded-xl focus:border-mahj-violet focus:ring-4 focus:ring-mahj-violet-tint outline-none transition-colors text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['all', 'pending', 'confirmed', 'used', 'cancelled'].map(status => (
            <button
              type="button"
              key={status}
              onClick={() => setFilterStatus(status)}
              aria-pressed={filterStatus === status}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${filterStatus === status ? statusFilterStyles[status] : 'bg-mahj-paper text-mahj-muted hover:bg-mahj-violet-tint hover:text-mahj-violet-dark'}`}
            >
              {i18n.language?.startsWith('ar') 
                ? (status === 'all' ? 'الكل' : status === 'pending' ? 'معلقة' : status === 'confirmed' ? 'مؤكدة' : status === 'used' ? 'مستخدمة' : 'ملغاة')
                : (status.charAt(0).toUpperCase() + status.slice(1))}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12">
          <div className="spinner-small border-mahj-violet w-10 h-10"></div>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-mahj-line p-12 text-center">
          <div className="w-16 h-16 bg-mahj-violet-tint text-mahj-violet rounded-2xl flex items-center justify-center mx-auto mb-4">
            <LuGift size={32} />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-1">
            {i18n.language?.startsWith('ar') ? 'لا توجد بطاقات إهداء' : 'No gift cards found'}
          </h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCards.map((card) => {
            const services = getCardServices(card);
            const usedServiceIndexes = getUsedServiceIndexes(card);

            return (
              <div key={card.id} className="bg-white rounded-2xl p-5 md:p-6 shadow-sm border border-mahj-line hover:border-mahj-violet/20 hover:shadow-md transition-all">
              <div className="flex justify-between items-start gap-3 mb-4 border-b border-mahj-line-soft pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'إهداء من:' : 'From:'}</span>
                    <span className="font-bold text-mahj-ink">{card.senderName}</span>
                  </div>
                  <div className="text-xs text-mahj-muted flex items-center gap-1">
                    <HiOutlinePhone size={12} /> {card.senderPhone}
                  </div>
                </div>
                {getStatusBadge(card.status, card.isUsed, card)}
              </div>

              <div className="mb-4 rounded-xl bg-mahj-paper p-3">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'إلى:' : 'To:'}</span>
                  <span className="font-bold text-mahj-ink">{card.recipientName}</span>
                </div>
                <div className="text-xs text-mahj-muted flex items-center gap-1">
                  <HiOutlinePhone size={12} /> {card.recipientPhone}
                </div>
              </div>

              <div className="bg-mahj-paper border border-mahj-line-soft rounded-xl p-3 mb-4">
                {APP_CONFIG.ENABLE_GIFT_CARD_USAGE_TOGGLE ? (
                  <div className="text-xs font-bold text-mahj-muted mb-2 flex items-center justify-between">
                    <span>{i18n.language?.startsWith('ar') ? 'الخدمات (انقر لتغيير حالة الاستخدام):' : 'Services (Click to toggle usage):'}</span>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-mahj-muted mb-2">{i18n.language?.startsWith('ar') ? 'الخدمات:' : 'Services:'}</div>
                )}
                
                <div className="flex flex-wrap gap-1.5">
                  {services.length === 0 ? (
                    <span className="text-xs text-mahj-muted">
                      {i18n.language?.startsWith('ar') ? 'لا توجد خدمات مسجلة لهذه البطاقة' : 'No services listed on this card'}
                    </span>
                  ) : services.map((s, idx) => {
                    const isServiceUsed = usedServiceIndexes.includes(idx);
                    if (APP_CONFIG.ENABLE_GIFT_CARD_USAGE_TOGGLE) {
                      return (
                        <button
                          type="button"
                          key={s.id || s.serviceId || idx}
                          aria-pressed={isServiceUsed}
                          onClick={async () => {
                            if (window.confirm(i18n.language?.startsWith('ar') ? 'هل تريد تغيير حالة استخدام هذه الخدمة؟' : 'Change the usage status of this service?')) {
                              try {
                                await giftCardService.toggleServiceUsage(businessUid, card.id, idx, services.length);
                                fetchGiftCards(businessUid);
                              } catch (err) {
                                console.error('Failed to toggle service usage:', err);
                              }
                            }
                          }}
                          className={`px-3 py-2 rounded-lg text-sm font-bold border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mahj-violet ${isServiceUsed ? 'bg-mahj-ok-bg border-mahj-ok/30 text-mahj-ok' : 'bg-white border-mahj-violet/20 text-mahj-violet-dark hover:bg-mahj-violet-tint'}`}
                          title={i18n.language?.startsWith('ar') ? 'انقر لتغيير حالة الاستخدام' : 'Click to toggle usage status'}
                        >
                          {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                          {isServiceUsed && <span className="ms-1" aria-hidden="true">✓</span>}
                        </button>
                      );
                    } else {
                      return (
                        <span key={s.id || s.serviceId || idx} className={`px-3 py-2 rounded-lg text-sm font-bold border ${isServiceUsed ? 'bg-mahj-ok-bg border-mahj-ok/30 text-mahj-ok' : 'bg-white border-mahj-line text-mahj-ink'}`}>
                          {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                          {isServiceUsed && <span className="ms-1" aria-hidden="true">✓</span>}
                        </span>
                      );
                    }
                  })}
                </div>
                <div className="mt-3 border-t border-mahj-line-soft pt-3 text-end font-black text-lg text-mahj-violet-dark">
                  {formatMoney(card.totalPrice, userData?.currency, i18n.language)}
                </div>
              </div>

              {!card.isUsed && card.status === 'pending' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(card.id, 'confirmed')}
                    className="flex-1 bg-mahj-ok-bg text-mahj-ok py-2.5 rounded-xl font-bold text-sm hover:brightness-95 transition flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mahj-violet"
                  >
                    <HiOutlineCheckCircle size={16} />
                    {i18n.language?.startsWith('ar') ? 'تأكيد' : 'Confirm'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(card.id, 'cancelled')}
                    className="flex-1 bg-mahj-danger-bg text-mahj-danger py-2.5 rounded-xl font-bold text-sm hover:brightness-95 transition flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mahj-violet"
                  >
                    <HiOutlineXCircle size={16} />
                    {i18n.language?.startsWith('ar') ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              )}
              
              {card.status === 'confirmed' && !card.isUsed && (
                <div className="flex flex-col sm:flex-row gap-2">
                   <div className="flex-1 text-center text-xs font-bold text-mahj-ok bg-mahj-ok-bg p-2.5 rounded-xl flex items-center justify-center">
                      {i18n.language?.startsWith('ar') ? 'البطاقة جاهزة للاستخدام من قبل المستفيد' : 'Card is ready to be used by recipient'}
                   </div>
                   <div className="flex gap-2">
                     <button
                      type="button"
                      onClick={() => handleMarkAsUsed(card)}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-mahj-ink text-white rounded-xl font-bold text-sm hover:bg-mahj-ink/90 transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mahj-violet"
                      title={i18n.language?.startsWith('ar') ? 'تعليم كمستخدمة' : 'Mark as Used'}
                    >
                      <HiOutlineCheckCircle size={18} />
                      <span className="sm:hidden">{i18n.language?.startsWith('ar') ? 'مستخدمة' : 'Used'}</span>
                    </button>
                     <button
                      type="button"
                      onClick={() => handleUpdateStatus(card.id, 'cancelled')}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-mahj-danger-bg text-mahj-danger rounded-xl font-bold text-sm hover:brightness-95 transition-colors flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mahj-violet"
                      title={i18n.language?.startsWith('ar') ? 'إلغاء' : 'Cancel'}
                    >
                      <HiOutlineXCircle size={18} />
                      <span className="sm:hidden">{i18n.language?.startsWith('ar') ? 'إلغاء' : 'Cancel'}</span>
                    </button>
                   </div>
                </div>
              )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GiftCards;
