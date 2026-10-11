import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { LuGift, LuSearch, LuLanguages } from "react-icons/lu";
import CreateGiftCard from "./CreateGiftCard";
import RedeemGiftCard from "./RedeemGiftCard";
import usePublicBookingStore from "../../store/publicBookingStore";
import SocialMediaLinks from "./SocialMediaLinks";

const GiftCardGateway = ({ onBack }) => {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState("select"); // 'select', 'create', 'redeem'
  const { providerInfo } = usePublicBookingStore();

  if (mode === "create") {
    return <CreateGiftCard onBack={() => setMode("select")} />;
  }

  if (mode === "redeem") {
    return <RedeemGiftCard onBack={() => setMode("select")} />;
  }

  const defaultCoverImage = "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&w=2000";
  const coverImage = providerInfo?.coverImageURL || defaultCoverImage;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans relative">
      {/* Dynamic Background */}
      <div
        className="fixed inset-0 z-0 opacity-5 bg-cover bg-center"
        style={{ backgroundImage: `url(${coverImage})`, filter: 'blur(30px)' }}
      />

      <div className="flex-1 w-full max-w-4xl mx-auto px-4 py-6 md:py-10 relative z-10 flex flex-col">
        {/* Top Bar Navigation */}
        <div className="flex justify-between items-center mb-6">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-2 bg-white/60 backdrop-blur-md hover:bg-white/90 px-4 py-2 rounded-full text-sm font-bold text-slate-700 transition-all shadow-sm border border-white/40"
            >
              <span className={i18n.language?.startsWith('ar') ? 'rotate-180' : ''}>←</span>
              {t('common.back', 'Back')}
            </button>
          )}

          <button
            onClick={() => {
              const newLang = i18n.language?.startsWith('ar') ? 'en' : 'ar';
              i18n.changeLanguage(newLang);
            }}
            className="flex items-center gap-2 bg-white/60 backdrop-blur-md hover:bg-white/90 px-4 py-2 rounded-full text-sm font-bold text-slate-700 transition-all shadow-sm border border-white/40 ms-auto"
          >
            <LuLanguages size={16} />
            {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="bg-white/80 backdrop-blur-xl shadow-2xl rounded-3xl overflow-hidden border border-white/50 min-h-[500px] flex flex-col">
          <div className="flex-1 p-6 md:p-12 flex flex-col items-center justify-center">
            <div className="w-24 h-24 bg-amber-100 text-amber-500 rounded-3xl flex items-center justify-center mb-8 shadow-inner transform -rotate-6">
              <LuGift size={48} />
            </div>

            <h2 className="text-3xl font-black text-slate-800 mb-10 text-center tracking-tight">
              {i18n.language?.startsWith('ar') ? 'بطاقات الإهداء' : 'Gift Cards'}
            </h2>

            <div className="w-full max-w-lg space-y-4">
              <button
                onClick={() => setMode("create")}
                className="w-full group relative overflow-hidden bg-white/60 backdrop-blur border-2 border-transparent hover:border-amber-400/50 p-6 rounded-2xl hover:bg-amber-50/50 hover:shadow-2xl hover:shadow-amber-900/5 transition-all duration-300 text-start flex items-center gap-6 cursor-pointer"
              >
                <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white group-hover:scale-110 transition-all duration-300 shadow-inner">
                  <LuGift size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800 group-hover:text-amber-700 transition-colors mb-1">
                    {i18n.language?.startsWith('ar') ? 'إنشاء بطاقة إهداء' : 'Create Gift Card'}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium">
                    {i18n.language?.startsWith('ar') ? 'اختر خدمات و قدمها كهدية لمن تحب' : 'Choose services and gift them to someone'}
                  </p>
                </div>
              </button>

              <button
                onClick={() => setMode("redeem")}
                className="w-full group relative overflow-hidden bg-white/60 backdrop-blur border-2 border-transparent hover:border-emerald-400/50 p-6 rounded-2xl hover:bg-emerald-50/50 hover:shadow-2xl hover:shadow-emerald-900/5 transition-all duration-300 text-start flex items-center gap-6 cursor-pointer"
              >
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white group-hover:scale-110 transition-all duration-300 shadow-inner">
                  <LuSearch size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-slate-800 group-hover:text-emerald-700 transition-colors mb-1">
                    {i18n.language?.startsWith('ar') ? 'عندي بطاقة إهداء' : 'I have a Gift Card'}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium">
                    {i18n.language?.startsWith('ar') ? 'استخدم بطاقتك لحجز موعد' : 'Use your card to book an appointment'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
    </div>
  );
};

export default GiftCardGateway;