import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BookingPage from "./BookingPage";
import GiftCardGateway from "./GiftCardGateway";
import PackageBooking from "./PackageBooking";
import usePublicBookingStore from "../../store/publicBookingStore";
import { LuLanguages, LuGift, LuCalendarCheck, LuPackage } from "react-icons/lu";

const BookingGateway = () => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState("select"); // 'select', 'regular', 'giftCards'
  
  const { providerInfo, packages, isLoading, error, fetchProviderData } = usePublicBookingStore();

  useEffect(() => {
    if (uid) {
      fetchProviderData(uid);
    }
  }, [uid, fetchProviderData]);

  if (isLoading && !providerInfo) {
    return (
      <div className="booking-page loading-state">
        <div className="spinner"></div>
        <p>{t('common.loading') || "Loading..."}</p>
      </div>
    );
  }

  if (error || !providerInfo) {
    return (
      <div className="booking-page error-state flex flex-col items-center justify-center min-h-[400px] p-6 text-center">
        <div className="bg-rose-50 border border-rose-100 p-8 rounded-3xl shadow-sm max-w-md w-full">
          <h2 className="text-2xl font-black text-slate-800 mb-2">{t('reports.error') || "Error"}</h2>
          <p className="text-slate-600 font-medium mb-6">{error || "Provider not found"}</p>
        </div>
      </div>
    );
  }

  if (mode === "regular") {
    return <BookingPage />;
  }

  if (mode === "packages") {
    return <PackageBooking onBack={() => setMode("select")} />;
  }

  if (mode === "giftCards") {
    return <GiftCardGateway onBack={() => setMode("select")} />;
  }

  return (
    <div className="booking-page">
      <div className="booking-container shadow-2xl rounded-2xl overflow-hidden min-h-[600px] flex flex-col bg-slate-50">
        {/* Header */}
        <div className="booking-header bg-slate-900 text-white p-6 text-center relative flex-shrink-0">
          {/* Language Switcher */}
          <div className="absolute top-4 end-4">
            <button
              onClick={() => {
                const newLang = i18n.language?.startsWith('ar') ? 'en' : 'ar';
                i18n.changeLanguage(newLang);
              }}
              className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border border-white/10"
            >
              <LuLanguages size={14} />
              {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
            </button>
          </div>

          {providerInfo.photoURL ? (
            <div className="provider-logo overflow-hidden w-20 h-20 rounded-full mx-auto mb-3 shadow-lg ring-4 ring-white/20">
              <img src={providerInfo.photoURL} alt={providerInfo.displayName} className="w-full h-full object-cover" />
            </div>
          ) : (
            <div className="provider-logo bg-blue-600 text-white w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-3 text-3xl font-bold shadow-lg ring-4 ring-white/20">
              {providerInfo.displayName?.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="text-2xl font-bold">{providerInfo.displayName}</h1>
          <p className="text-slate-300 text-sm mt-1">{i18n.language?.startsWith('ar') ? 'مرحباً بك في بوابة الحجز الخاصة بنا' : 'Welcome to our booking portal'}</p>
        </div>

        <div className="flex-1 p-6 md:p-8 flex flex-col items-center justify-center">
          <h2 className="text-2xl font-black text-slate-800 mb-8 text-center">
            {i18n.language?.startsWith('ar') ? 'كيف ترغب في الحجز اليوم؟' : 'How would you like to book today?'}
          </h2>

          <div className="w-full max-w-md space-y-4">
            <button
              onClick={() => setMode("regular")}
              className="w-full group relative overflow-hidden bg-white border-2 border-blue-100 p-6 rounded-2xl hover:border-blue-600 hover:shadow-xl hover:shadow-blue-600/10 transition-all duration-300 text-start flex items-center gap-5 cursor-pointer"
            >
              <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-colors duration-300">
                <LuCalendarCheck size={28} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 group-hover:text-blue-700 transition-colors">
                  {i18n.language?.startsWith('ar') ? 'حجز عادي' : 'Regular Booking'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 font-medium">
                  {i18n.language?.startsWith('ar') ? 'احجز موعداً لنفسك أو لغيرك' : 'Book an appointment for yourself'}
                </p>
              </div>
            </button>

            {packages && packages.length > 0 && (
            <button
              onClick={() => setMode("packages")}
              className="w-full group relative overflow-hidden bg-white border-2 border-emerald-100 p-6 rounded-2xl hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/10 transition-all duration-300 text-start flex items-center gap-5 cursor-pointer"
            >
              <div className="w-14 h-14 bg-emerald-50 text-emerald-500 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300">
                <LuPackage size={28} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">
                  {i18n.language?.startsWith('ar') ? 'حجز باقات' : 'Packages Booking'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 font-medium">
                  {i18n.language?.startsWith('ar') ? 'احجز باقة خدمات بسعر مخفض' : 'Book a package of services at a discounted price'}
                </p>
              </div>
            </button>
            )}

            <button
              onClick={() => setMode("giftCards")}
              className="w-full group relative overflow-hidden bg-white border-2 border-amber-100 p-6 rounded-2xl hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/10 transition-all duration-300 text-start flex items-center gap-5 cursor-pointer"
            >
              <div className="w-14 h-14 bg-amber-50 text-amber-500 rounded-xl flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-colors duration-300">
                <LuGift size={28} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800 group-hover:text-amber-700 transition-colors">
                  {i18n.language?.startsWith('ar') ? 'بطاقات الإهداء' : 'Gift Cards'}
                </h3>
                <p className="text-sm text-slate-500 mt-1 font-medium">
                  {i18n.language?.startsWith('ar') ? 'أرسل أو استخدم بطاقة إهداء' : 'Send or redeem a gift card'}
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingGateway;
