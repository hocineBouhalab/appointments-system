import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BookingPage from "./BookingPage";
import GiftCardGateway from "./GiftCardGateway";
import PackageBooking from "./PackageBooking";
import usePublicBookingStore from "../../store/publicBookingStore";
import { LuLanguages, LuGift, LuCalendarCheck, LuPackage } from "react-icons/lu";
import SocialMediaLinks from "./SocialMediaLinks";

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
          <button
            type="button"
            onClick={() => uid && fetchProviderData(uid)}
            disabled={isLoading}
            className="px-5 py-3 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-50"
          >
            {i18n.language?.startsWith("ar") ? "إعادة المحاولة" : "Retry"}
          </button>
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

  const defaultCoverImage = "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&w=2000";
  const coverImage = providerInfo.coverImageURL || defaultCoverImage;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans relative">
      {/* Dynamic Background */}
      <div 
        className="fixed inset-0 z-0 opacity-10 bg-cover bg-center"
        style={{ backgroundImage: `url(${coverImage})`, filter: 'blur(20px)' }}
      />
      
      <div className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 md:py-12 relative z-10 flex flex-col">
        {/* Language Switcher */}
        <div className="flex justify-end mb-4">
          <button
            onClick={() => {
              const newLang = i18n.language?.startsWith('ar') ? 'en' : 'ar';
              i18n.changeLanguage(newLang);
            }}
            className="flex items-center gap-2 bg-white/60 backdrop-blur-md hover:bg-white/90 px-4 py-2 rounded-full text-sm font-bold text-slate-700 transition-all shadow-sm border border-white/40"
          >
            <LuLanguages size={16} />
            {i18n.language?.startsWith('ar') ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="bg-white/70 backdrop-blur-xl shadow-2xl rounded-3xl overflow-hidden border border-white/50 flex flex-col">
          {/* Hero Section */}
          <div className="relative h-64 md:h-80 w-full shrink-0">
            <div 
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${coverImage})` }}
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />
            
            {/* Provider Brand Info */}
            <div className="absolute bottom-0 left-0 w-full p-6 md:p-10 flex items-end gap-6">
              {(providerInfo.photoURL || providerInfo.logoURL) ? (
                <div className="shrink-0 w-24 h-24 md:w-32 md:h-32 rounded-2xl overflow-hidden shadow-2xl ring-4 ring-white/20 bg-white">
                  <img src={providerInfo.photoURL || providerInfo.logoURL} alt={providerInfo.displayName || providerInfo.name} className="w-full h-full object-cover" />
                </div>
              ) : (
                <div className="shrink-0 w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-blue-600 flex items-center justify-center shadow-2xl ring-4 ring-white/20 text-white text-5xl font-black">
                  {(providerInfo.displayName || providerInfo.name || "B")?.charAt(0).toUpperCase()}
                </div>
              )}
              
              <div className="pb-2 text-white drop-shadow-md flex-1">
                <h1 className="text-3xl md:text-5xl font-black mb-2 tracking-tight">{providerInfo.displayName || providerInfo.name}</h1>
                {providerInfo.brandDescription && (
                  <p className="text-sm md:text-base text-slate-200 line-clamp-2 max-w-2xl font-medium">
                    {providerInfo.brandDescription}
                  </p>
                )}
                {!providerInfo.brandDescription && (
                  <p className="text-sm md:text-base text-slate-200 font-medium opacity-80">
                    {i18n.language?.startsWith('ar') ? 'مرحباً بك في بوابة الحجز الخاصة بنا' : 'Welcome to our premium booking portal'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Options Section */}
          <div className="p-6 md:p-12 flex flex-col items-center">
            <h2 className="text-2xl md:text-3xl font-black text-slate-800 mb-8 text-center tracking-tight">
              {i18n.language?.startsWith('ar') ? 'كيف ترغب في الحجز اليوم؟' : 'How would you like to book today?'}
            </h2>

            <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <button
                onClick={() => setMode("regular")}
                className="group relative bg-white/80 backdrop-blur border-2 border-transparent hover:border-blue-400/50 p-6 rounded-2xl hover:bg-blue-50/50 hover:shadow-2xl hover:shadow-blue-900/5 transition-all duration-300 text-start flex flex-col items-start cursor-pointer overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity duration-500 transform translate-x-4 -translate-y-4 group-hover:scale-150">
                   <LuCalendarCheck size={120} className="text-blue-600" />
                </div>
                <div className="w-14 h-14 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center shrink-0 mb-4 shadow-inner group-hover:scale-110 transition-transform duration-300 relative z-10">
                  <LuCalendarCheck size={28} />
                </div>
                <div className="relative z-10">
                  <h3 className="text-xl font-bold text-slate-800 group-hover:text-blue-700 transition-colors mb-2">
                    {i18n.language?.startsWith('ar') ? 'حجز موعد' : 'Book Appointment'}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">
                    {i18n.language?.startsWith('ar') ? 'استعرض خدماتنا المتميزة واختر الوقت الذي يناسبك.' : 'Explore our premium services and choose a time that works for you.'}
                  </p>
                </div>
              </button>

              {packages && packages.length > 0 && (
                <button
                  onClick={() => setMode("packages")}
                  className="group relative bg-white/80 backdrop-blur border-2 border-transparent hover:border-emerald-400/50 p-6 rounded-2xl hover:bg-emerald-50/50 hover:shadow-2xl hover:shadow-emerald-900/5 transition-all duration-300 text-start flex flex-col items-start cursor-pointer overflow-hidden"
                >
                  <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity duration-500 transform translate-x-4 -translate-y-4 group-hover:scale-150">
                     <LuPackage size={120} className="text-emerald-600" />
                  </div>
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 mb-4 shadow-inner group-hover:scale-110 transition-transform duration-300 relative z-10">
                    <LuPackage size={28} />
                  </div>
                  <div className="relative z-10">
                    <h3 className="text-xl font-bold text-slate-800 group-hover:text-emerald-700 transition-colors mb-2">
                      {i18n.language?.startsWith('ar') ? 'باقات وعروض' : 'Packages & Offers'}
                    </h3>
                    <p className="text-sm text-slate-500 font-medium leading-relaxed">
                      {i18n.language?.startsWith('ar') ? 'استفد من باقاتنا الخاصة واحصل على أفضل قيمة مضافة.' : 'Take advantage of our special packages and get the best value.'}
                    </p>
                  </div>
                </button>
              )}

              <button
                onClick={() => setMode("giftCards")}
                className={`group relative bg-white/80 backdrop-blur border-2 border-transparent hover:border-amber-400/50 p-6 rounded-2xl hover:bg-amber-50/50 hover:shadow-2xl hover:shadow-amber-900/5 transition-all duration-300 text-start flex flex-col items-start cursor-pointer overflow-hidden ${(!packages || packages.length === 0) ? 'md:col-span-1' : ''}`}
              >
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity duration-500 transform translate-x-4 -translate-y-4 group-hover:scale-150">
                   <LuGift size={120} className="text-amber-600" />
                </div>
                <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center shrink-0 mb-4 shadow-inner group-hover:scale-110 transition-transform duration-300 relative z-10">
                  <LuGift size={28} />
                </div>
                <div className="relative z-10">
                  <h3 className="text-xl font-bold text-slate-800 group-hover:text-amber-700 transition-colors mb-2">
                    {i18n.language?.startsWith('ar') ? 'بطاقات الإهداء' : 'Gift Cards'}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium leading-relaxed">
                    {i18n.language?.startsWith('ar') ? 'أهدِ من تحب تجربة مميزة مع بطاقات الإهداء الخاصة بنا.' : 'Gift your loved ones a premium experience with our digital gift cards.'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>

        <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
      </div>
    </div>
  );
};

export default BookingGateway;
