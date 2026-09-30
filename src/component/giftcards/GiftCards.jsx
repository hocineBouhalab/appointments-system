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
      matchesStatus = card.isUsed || (card.usedServiceIndexes && card.usedServiceIndexes.length > 0);
    } else if (filterStatus === "confirmed") {
      matchesStatus = card.status === filterStatus && !card.isUsed;
    } else {
      matchesStatus = card.status === filterStatus;
    }
    
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status, isUsed, card) => {
    if (isUsed) return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-500">{i18n.language?.startsWith('ar') ? 'مستخدمة بالكامل' : 'Fully Used'}</span>;
    // Check for partial usage
    if (card?.usedServiceIndexes && card.usedServiceIndexes.length > 0) {
      return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-orange-100 text-orange-600">{i18n.language?.startsWith('ar') ? `مستخدمة جزئياً (${card.usedServiceIndexes.length}/${card.services?.length || '?'})` : `Partially Used (${card.usedServiceIndexes.length}/${card.services?.length || '?'})`}</span>;
    }
    switch (status) {
      case 'confirmed': return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-600">{i18n.language?.startsWith('ar') ? 'مؤكدة' : 'Confirmed'}</span>;
      case 'cancelled': return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-600">{i18n.language?.startsWith('ar') ? 'ملغاة' : 'Cancelled'}</span>;
      default: return <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-600">{i18n.language?.startsWith('ar') ? 'معلقة' : 'Pending'}</span>;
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
        const allIndexes = card.services ? card.services.map((_, idx) => idx) : [];
        await giftCardService.redeemPartialGiftCard(businessUid, card.id, allIndexes, card.services?.length || 1);
        fetchGiftCards(businessUid);
      } catch (err) {
        console.error('Failed to mark as used:', err);
      }
    }
  };

  return (
    <div className="p-6 md:p-8 animate-fade-in w-full max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800 flex items-center gap-3">
            <LuGift className="text-amber-500" />
            {i18n.language?.startsWith('ar') ? 'إدارة بطاقات الإهداء' : 'Gift Cards Management'}
          </h1>
          <p className="text-slate-500 font-medium text-sm mt-1">
            {i18n.language?.startsWith('ar') ? 'تابع وقم بتأكيد بطاقات الإهداء الواردة' : 'Track and confirm incoming gift cards'}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-4 mb-6 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <LuSearch className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
          <input
            type="text"
            placeholder={i18n.language?.startsWith('ar') ? 'بحث بالاسم أو رقم الهاتف...' : 'Search by name or phone...'}
            className="w-full p-2.5 ps-10 border border-slate-200 rounded-xl focus:border-amber-500 outline-none transition-colors text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['all', 'pending', 'confirmed', 'used', 'cancelled'].map(status => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${filterStatus === status ? 'bg-amber-500 text-white shadow-md' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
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
          <div className="spinner-small border-amber-500 w-10 h-10"></div>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-12 text-center">
          <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-4">
            <LuGift size={32} />
          </div>
          <h3 className="text-lg font-bold text-slate-700 mb-1">
            {i18n.language?.startsWith('ar') ? 'لا توجد بطاقات إهداء' : 'No gift cards found'}
          </h3>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredCards.map((card) => (
            <div key={card.id} className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{i18n.language?.startsWith('ar') ? 'إهداء من:' : 'From:'}</span>
                    <span className="font-bold text-slate-800">{card.senderName}</span>
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1">
                    <HiOutlinePhone size={12} /> {card.senderPhone}
                  </div>
                </div>
                {getStatusBadge(card.status, card.isUsed, card)}
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{i18n.language?.startsWith('ar') ? 'إلى:' : 'To:'}</span>
                  <span className="font-bold text-slate-800">{card.recipientName}</span>
                </div>
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <HiOutlinePhone size={12} /> {card.recipientPhone}
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-3 mb-4">
                {APP_CONFIG.ENABLE_GIFT_CARD_USAGE_TOGGLE ? (
                  <div className="text-xs font-bold text-slate-500 mb-2 flex items-center justify-between">
                    <span>{i18n.language?.startsWith('ar') ? 'الخدمات (انقر لتغيير حالة الاستخدام):' : 'Services (Click to toggle usage):'}</span>
                  </div>
                ) : (
                  <div className="text-xs font-bold text-slate-500 mb-2">{i18n.language?.startsWith('ar') ? 'الخدمات:' : 'Services:'}</div>
                )}
                
                <div className="flex flex-wrap gap-1.5">
                  {(card.services || []).map((s, idx) => {
                    const isServiceUsed = (card.usedServiceIndexes || []).includes(idx);
                    if (APP_CONFIG.ENABLE_GIFT_CARD_USAGE_TOGGLE) {
                      return (
                        <button 
                          key={idx} 
                          onClick={async () => {
                            if (window.confirm(i18n.language?.startsWith('ar') ? 'هل تريد تغيير حالة استخدام هذه الخدمة؟' : 'Change the usage status of this service?')) {
                              try {
                                await giftCardService.toggleServiceUsage(businessUid, card.id, idx, card.services?.length || 1);
                                fetchGiftCards(businessUid);
                              } catch (err) {
                                console.error('Failed to toggle service usage:', err);
                              }
                            }
                          }}
                          className={`px-2 py-1 rounded text-xs font-bold border cursor-pointer hover:opacity-80 transition-opacity ${isServiceUsed ? 'bg-slate-100 border-slate-300 text-slate-400 line-through' : 'bg-white border-emerald-200 text-emerald-600 hover:bg-emerald-50'}`}
                          title={i18n.language?.startsWith('ar') ? 'انقر لتغيير حالة الاستخدام' : 'Click to toggle usage status'}
                        >
                          {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                          {isServiceUsed && <span className="ms-1 no-underline">✓</span>}
                        </button>
                      );
                    } else {
                      return (
                        <span key={idx} className={`px-2 py-1 rounded text-xs font-bold border ${isServiceUsed ? 'bg-slate-100 border-slate-200 text-slate-400 line-through' : 'bg-white border-slate-200 text-slate-600'}`}>
                          {i18n.language?.startsWith('ar') && s.name_ar ? s.name_ar : s.name}
                          {isServiceUsed && <span className="ms-1 no-underline">✓</span>}
                        </span>
                      );
                    }
                  })}
                </div>
                <div className="mt-3 text-end font-black text-amber-600">
                  {formatMoney(card.totalPrice, userData?.currency, i18n.language)}
                </div>
              </div>

              {!card.isUsed && card.status === 'pending' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => handleUpdateStatus(card.id, 'confirmed')}
                    className="flex-1 bg-emerald-50 text-emerald-600 py-2 rounded-xl font-bold text-sm hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1"
                  >
                    <HiOutlineCheckCircle size={16} />
                    {i18n.language?.startsWith('ar') ? 'تأكيد' : 'Confirm'}
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(card.id, 'cancelled')}
                    className="flex-1 bg-rose-50 text-rose-600 py-2 rounded-xl font-bold text-sm hover:bg-rose-100 transition-colors flex items-center justify-center gap-1"
                  >
                    <HiOutlineXCircle size={16} />
                    {i18n.language?.startsWith('ar') ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              )}
              
              {card.status === 'confirmed' && !card.isUsed && (
                <div className="flex flex-col sm:flex-row gap-2">
                   <div className="flex-1 text-center text-xs font-bold text-emerald-600 bg-emerald-50 p-2.5 rounded-xl flex items-center justify-center">
                      {i18n.language?.startsWith('ar') ? 'البطاقة جاهزة للاستخدام من قبل المستفيد' : 'Card is ready to be used by recipient'}
                   </div>
                   <div className="flex gap-2">
                     <button
                      onClick={() => handleMarkAsUsed(card)}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5"
                      title={i18n.language?.startsWith('ar') ? 'تعليم كمستخدمة' : 'Mark as Used'}
                    >
                      <HiOutlineCheckCircle size={18} />
                      <span className="sm:hidden">{i18n.language?.startsWith('ar') ? 'مستخدمة' : 'Used'}</span>
                    </button>
                     <button
                      onClick={() => handleUpdateStatus(card.id, 'cancelled')}
                      className="flex-1 sm:flex-none px-4 py-2.5 bg-rose-50 text-rose-600 rounded-xl font-bold text-sm hover:bg-rose-100 transition-colors flex items-center justify-center gap-1.5"
                      title={i18n.language?.startsWith('ar') ? 'إلغاء' : 'Cancel'}
                    >
                      <HiOutlineXCircle size={18} />
                      <span className="sm:hidden">{i18n.language?.startsWith('ar') ? 'إلغاء' : 'Cancel'}</span>
                    </button>
                   </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GiftCards;
