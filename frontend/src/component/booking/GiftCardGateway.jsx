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

  return (
    <div className="min-h-screen w-full bg-mahj-paper flex flex-col font-sans relative">
      <div className="flex-1 w-full relative z-10 flex flex-col">
        {/* Compact flow header */}
        <div className="flex h-16 items-center justify-between border-b border-mahj-line bg-white px-4 sm:px-6 md:px-8">
          {onBack && (
            <button
              onClick={onBack}
              className="flex min-h-10 items-center gap-2 text-sm font-bold text-mahj-ink-soft transition-colors hover:text-mahj-violet"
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
            className="flex min-h-10 items-center gap-3 border-s border-mahj-line ps-4 text-sm font-bold text-mahj-ink-soft transition-colors hover:text-mahj-violet ms-auto"
          >
            <LuLanguages size={16} />
            {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="flex flex-1 flex-col bg-white">
          <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center px-4 pb-8 pt-6 sm:pt-10">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-500 shadow-inner">
              <LuGift size={28} />
            </div>

            <h2 className="mb-6 text-xl font-black text-slate-800 text-center tracking-tight sm:text-2xl">
              {i18n.language?.startsWith('ar') ? 'بطاقات الإهداء' : 'Gift Cards'}
            </h2>

            <div className="w-full max-w-xl space-y-3">
              <button
                onClick={() => setMode("create")}
                className="w-full group relative overflow-hidden bg-white/60 backdrop-blur border border-mahj-line hover:border-amber-400/50 p-4 rounded-xl hover:bg-amber-50/50 transition-all duration-300 text-start flex items-center gap-4 cursor-pointer"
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
                className="w-full group relative overflow-hidden bg-white/60 backdrop-blur border border-mahj-line hover:border-emerald-400/50 p-4 rounded-xl hover:bg-emerald-50/50 transition-all duration-300 text-start flex items-center gap-4 cursor-pointer"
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