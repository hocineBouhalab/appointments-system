import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import BookingPage from "./BookingPage";
import GiftCardGateway from "./GiftCardGateway";
import PackageBooking from "./PackageBooking";
import usePublicBookingStore from "../../store/publicBookingStore";
import SalonHome from "./SalonHome";

const BookingGateway = () => {
  const { uid } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [mode, setMode] = useState("select"); // 'select', 'regular', 'giftCards'
  const [initialService, setInitialService] = useState(null);
  
  const {
    providerInfo,
    services,
    packages,
    isLoading,
    error,
    fetchProviderData,
  } = usePublicBookingStore();

  useEffect(() => {
    if (uid) {
      fetchProviderData(uid);
    }
  }, [uid, fetchProviderData]);

  // Canonical redirect: If user accessed via ID or Alias but a slug exists, redirect to slug URL
  useEffect(() => {
    if (providerInfo?.slug && uid && uid !== providerInfo.slug) {
      navigate(`/book/${providerInfo.slug}`, { replace: true });
    }
  }, [providerInfo, uid, navigate]);

  if (isLoading && !providerInfo) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#050816]" dir="ltr">
        <div className="h-12 w-12 animate-spin rounded-full border-t-2 border-blue-500"></div>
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
    return (
      <BookingPage
        initialService={initialService}
        onBack={() => {
          setInitialService(null);
          setMode("select");
        }}
      />
    );
  }

  if (mode === "packages") {
    return <PackageBooking onBack={() => setMode("select")} />;
  }

  if (mode === "giftCards") {
    return <GiftCardGateway onBack={() => setMode("select")} />;
  }

  return (
    <SalonHome
      uid={uid}
      providerInfo={providerInfo}
      services={services}
      packages={packages}
      onBook={() => {
        setInitialService(null);
        setMode("regular");
      }}
      onBookService={(service) => {
        setInitialService(service);
        setMode("regular");
      }}
      onPackages={() => setMode("packages")}
      onGiftCards={() => setMode("giftCards")}
    />
  );
};

export default BookingGateway;
