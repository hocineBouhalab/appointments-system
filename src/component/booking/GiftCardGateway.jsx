import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { LuGift, LuSearch, LuArrowRight, LuArrowLeft } from "react-icons/lu";
import CreateGiftCard from "./CreateGiftCard";
import RedeemGiftCard from "./RedeemGiftCard";

const GiftCardGateway = ({ onBack }) => {
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState("select"); // 'select', 'create', 'redeem'

  if (mode === "create") {
    return <CreateGiftCard onBack={() => setMode("select")} />;
  }

  if (mode === "redeem") {
    return <RedeemGiftCard onBack={() => setMode("select")} />;
  }

  return (
    <div className="booking-page">
      <div className="booking-container shadow-2xl rounded-2xl overflow-hidden min-h-[600px] flex flex-col bg-slate-50">
        
        <div className="p-6 md:p-8 flex flex-col h-full">
          <button 
            onClick={onBack}
            className="flex items-center gap-2 text-slate-500 hover:text-slate-800 font-bold w-fit mb-8 transition-colors cursor-pointer"
          >
            {i18n.language?.startsWith('ar') ? <LuArrowRight /> : <LuArrowLeft />}
            {t('common.back', 'Back')}
          </button>

          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="w-20 h-20 bg-amber-100 text-amber-500 rounded-full flex items-center justify-center mb-6 shadow-inner">
              <LuGift size={40} />
            </div>
            
            <h2 className="text-2xl font-black text-slate-800 mb-8 text-center">
              {i18n.language?.startsWith('ar') ? 'بطاقات الإهداء' : 'Gift Cards'}
            </h2>

            <div className="w-full max-w-md space-y-4">
              <button
                onClick={() => setMode("create")}
                className="w-full group relative overflow-hidden bg-white border-2 border-amber-100 p-6 rounded-2xl hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300 text-start flex items-center gap-5 cursor-pointer"
              >
                <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-colors duration-300">
                  <LuGift size={28} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 group-hover:text-amber-700 transition-colors">
                    {i18n.language?.startsWith('ar') ? 'إنشاء بطاقة إهداء' : 'Create Gift Card'}
                  </h3>
                  <p className="text-sm text-slate-500 mt-1 font-medium">
                    {i18n.language?.startsWith('ar') ? 'اختر خدمات و قدمها كهدية لمن تحب' : 'Choose services and gift them to someone'}
                  </p>
                </div>
              </button>

              <button
                onClick={() => setMode("redeem")}
                className="w-full group relative overflow-hidden bg-white border-2 border-emerald-100 p-6 rounded-2xl hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 text-start flex items-center gap-5 cursor-pointer"
              >
                <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300">
                  <LuSearch size={28} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">
                    {i18n.language?.startsWith('ar') ? 'عندي بطاقة إهداء' : 'I have a Gift Card'}
                  </h3>
                  <p className="text-sm text-slate-500 mt-1 font-medium">
                    {i18n.language?.startsWith('ar') ? 'استخدم بطاقتك لحجز موعد' : 'Use your card to book an appointment'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default GiftCardGateway;
