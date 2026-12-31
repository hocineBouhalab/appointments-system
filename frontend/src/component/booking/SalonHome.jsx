import { useEffect, useMemo, useRef, useState } from "react";
import {
  LuArrowUpRight,
  LuCalendarDays,
  LuClock3,
  LuGift,
  LuLanguages,
  LuMapPin,
  LuPackage,
  LuPhone,
  LuStar,
  LuGlobe,
} from "react-icons/lu";
import { IoLogoFacebook, IoLogoInstagram, IoLogoTiktok, IoLogoWhatsapp } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { formatMoney } from "../../services/currencyUtils";
import { getServiceDisplayName } from "../../services/serviceQuantityUtils";
import { getGoogleMapsEmbedUrl } from "../../services/googleMapsUtils";
import SocialMediaLinks from "./SocialMediaLinks";
import AdvertisementBanner from "./AdvertisementBanner";
import { advertisementService } from "../../services/advertisementService";
import { publicBookingService } from "../../services/publicBookingService";
import { getNowInTimezone, getTimezoneForCountry } from "../../services/serverTimeService";

const WEEKDAYS = [
  { key: "Sunday", ar: "الأحد", en: "Sunday" },
  { key: "Monday", ar: "الاثنين", en: "Monday" },
  { key: "Tuesday", ar: "الثلاثاء", en: "Tuesday" },
  { key: "Wednesday", ar: "الأربعاء", en: "Wednesday" },
  { key: "Thursday", ar: "الخميس", en: "Thursday" },
  { key: "Friday", ar: "الجمعة", en: "Friday" },
  { key: "Saturday", ar: "السبت", en: "Saturday" },
];

const SalonHome = ({
  uid,
  providerInfo,
  services = [],
  packages = [],
  onBook,
  onBookService,
  onPackages,
  onGiftCards,
}) => {
  const { i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const [activeTab, setActiveTab] = useState("home");
  const [hasCoverError, setHasCoverError] = useState(false);
  const [advertisement, setAdvertisement] = useState(null);
  const [isFooterVisible, setIsFooterVisible] = useState(false);
  const footerAnchorRef = useRef(null);
  const [reviewSummary, setReviewSummary] = useState({
    rating: 0,
    count: 0,
    reviews: [],
  });

  useEffect(() => {
    if (!providerInfo?.id) return;
    let active = true;
    publicBookingService.fetchPublicReviews(providerInfo.id).then((summary) => {
      if (active) setReviewSummary(summary);
    });
    return () => {
      active = false;
    };
  }, [providerInfo?.id]);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    advertisementService
      .getAdvertisement(uid)
      .then((loaded) => {
        if (active) {
          setAdvertisement(
            loaded
              ? { ...loaded, backgroundColor: "#111827", textColor: "#FFFFFF" }
              : loaded,
          );
        }
      })
      .catch((error) => {
        console.error("Failed to load public salon advertisement", error);
      });

    return () => {
      active = false;
    };
  }, [uid]);

  useEffect(() => {
    const footer = footerAnchorRef.current;
    if (!footer || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsFooterVisible(entry.isIntersecting);
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const serviceGroups = useMemo(
    () =>
      services.reduce((groups, service) => {
        const category =
          service.category ||
          service.categoryName ||
          (isArabic ? "خدمات أخرى" : "Other services");
        if (!groups[category]) groups[category] = [];
        groups[category].push(service);
        return groups;
      }, {}),
    [services, isArabic],
  );

  const salonName = providerInfo?.displayName || providerInfo?.name || "";
  const logo = providerInfo?.photoURL || providerInfo?.logoURL;
  const currency = providerInfo?.currency;
  const coverImage = "/images/salon-cover.jpg";
  const hasActiveAdvertisement = Boolean(
    advertisement?.isEnabled && advertisement.text?.trim(),
  );
  const salonNow = getNowInTimezone(getTimezoneForCountry(providerInfo?.country));
  const todayKey = WEEKDAYS[salonNow.getDay()].key;
  const todayHours =
    providerInfo?.workingHours?.[todayKey] ||
    ({
      Sunday: { start: "22:00", end: "10:00", isOpen: true },
      Monday: { start: "22:00", end: "10:00", isOpen: true },
      Tuesday: { start: "22:00", end: "10:00", isOpen: true },
      Wednesday: { start: "22:00", end: "10:00", isOpen: true },
      Thursday: { start: "23:00", end: "10:00", isOpen: true },
      Friday: { start: "22:00", end: "14:00", isOpen: true },
      Saturday: { start: "22:00", end: "10:00", isOpen: true },
    })[todayKey];

  const nowMinutes = salonNow.getHours() * 60 + salonNow.getMinutes();
  const toMinutes = (value) => {
    const [hours, minutes] = String(value || "").split(":").map(Number);
    return hours * 60 + (minutes || 0);
  };
  const openStart = toMinutes(todayHours.start);
  const openEnd = toMinutes(todayHours.end);
  const isOpenNow =
    todayHours.isOpen !== false &&
    todayHours.isClosed !== true &&
    !providerInfo?.holidays?.includes(
      `${salonNow.getFullYear()}-${String(salonNow.getMonth() + 1).padStart(2, "0")}-${String(salonNow.getDate()).padStart(2, "0")}`,
    ) &&
    (openEnd < openStart
      ? nowMinutes >= openStart || nowMinutes < openEnd
      : nowMinutes >= openStart && nowMinutes < openEnd);

  const address = providerInfo?.address || "";
  const mapEmbedUrl = getGoogleMapsEmbedUrl(providerInfo?.googleMapsUrl);
  const rating =
    Number(reviewSummary.rating) ||
    Number(providerInfo?.rating) ||
    0;
  const reviews =
    Number(reviewSummary.count) ||
    Number(providerInfo?.reviews) ||
    0;
  const phone =
    providerInfo?.phone ||
    providerInfo?.socialMedia?.whatsapp?.value ||
    "+966 11 966 11 966";

  const socialMedia = providerInfo?.socialMedia || {};
  const socialLinks = [
    socialMedia.whatsapp?.enabled &&
      socialMedia.whatsapp?.value && {
        key: "whatsapp",
        label: "WhatsApp",
        value: socialMedia.whatsapp.value,
        href: `https://wa.me/${String(socialMedia.whatsapp.value).replace(/\D/g, "")}`,
        icon: IoLogoWhatsapp,
        className: "text-green-600",
      },
    socialMedia.instagram?.enabled &&
      socialMedia.instagram?.value && {
        key: "instagram",
        label: "Instagram",
        value: socialMedia.instagram.value,
        href: String(socialMedia.instagram.value).startsWith("http")
          ? socialMedia.instagram.value
          : `https://instagram.com/${socialMedia.instagram.value.replace(/^@/, "")}`,
        icon: IoLogoInstagram,
        className: "text-pink-600",
      },
    socialMedia.tiktok?.enabled &&
      socialMedia.tiktok?.value && {
        key: "tiktok",
        label: "TikTok",
        value: socialMedia.tiktok.value,
        href: String(socialMedia.tiktok.value).startsWith("http")
          ? socialMedia.tiktok.value
          : `https://tiktok.com/@${socialMedia.tiktok.value.replace(/^@/, "")}`,
        icon: IoLogoTiktok,
        className: "text-mahj-ink",
      },
    socialMedia.facebook?.enabled &&
      socialMedia.facebook?.value && {
        key: "facebook",
        label: "Facebook",
        value: socialMedia.facebook.value,
        href: String(socialMedia.facebook.value).startsWith("http")
          ? socialMedia.facebook.value
          : `https://facebook.com/${socialMedia.facebook.value.replace(/^@/, "")}`,
        icon: IoLogoFacebook,
        className: "text-blue-600",
      },
    socialMedia.website?.enabled &&
      socialMedia.website?.value && {
        key: "website",
        label: isArabic ? "الموقع الإلكتروني" : "Website",
        value: socialMedia.website.value,
        href: String(socialMedia.website.value).startsWith("http")
          ? socialMedia.website.value
          : `https://${socialMedia.website.value}`,
        icon: LuGlobe,
        className: "text-mahj-violet",
      },
  ].filter(Boolean);
  const tabs = [
    { key: "home", label: isArabic ? "الرئيسية" : "Overview" },
    { key: "services", label: isArabic ? "الخدمات" : "Services" },
    ...(packages.length
      ? [{ key: "packages", label: isArabic ? "الباقات" : "Packages" }]
      : []),
    { key: "reviews", label: isArabic ? "التقييمات" : "Reviews" },
  ];

  const translate = (ar, en) => (isArabic ? ar : en);
  const getServicePrice = (service) =>
    formatMoney(service.price, currency, i18n.language);
  const getPackagePrice = (pkg) =>
    formatMoney(pkg.packagePrice ?? pkg.price, currency, i18n.language);

  const renderService = (service) => (
    <article
      key={service.id}
      className="flex flex-col gap-3 border-b border-mahj-line-soft py-4 last:border-b-0 sm:flex-row sm:items-center"
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-bold text-mahj-ink">
          {getServiceDisplayName(service, isArabic)}
        </h3>
        {(service.description_ar || service.description) && (
          <p className="mt-1 text-sm leading-6 text-mahj-muted">
            {isArabic
              ? service.description_ar || service.description
              : service.description || service.description_ar}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mahj-muted">
          {Number(service.duration) > 0 && (
            <span className="inline-flex items-center gap-1">
              <LuClock3 size={14} />
              {service.duration} {translate("دقيقة", "min")}
            </span>
          )}
          {service.category && <span>{service.category}</span>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <span className="whitespace-nowrap font-extrabold text-mahj-ink">
          {getServicePrice(service)}
        </span>
        <button
          type="button"
          onClick={() => onBookService(service)}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-mahj-md bg-mahj-violet px-4 text-sm font-bold text-white transition-colors hover:bg-mahj-violet-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mahj-violet"
        >
          {translate("اختيار", "Choose")}
          <LuArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );

  const renderPackage = (pkg) => (
    <article
      key={pkg.id}
      className="flex flex-col rounded-mahj-lg border border-mahj-line bg-white p-5 shadow-[var(--mhj-shadow-lift)]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-mahj-md bg-mahj-violet-tint text-mahj-violet">
          <LuPackage size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-extrabold text-mahj-ink">
            {isArabic
              ? pkg.name_ar || pkg.nameAr || pkg.name
              : pkg.name || pkg.name_ar || pkg.nameAr}
          </h3>
          {(pkg.description || pkg.description_ar) && (
            <p className="mt-1 text-sm leading-6 text-mahj-muted">
              {isArabic
                ? pkg.description_ar || pkg.description
                : pkg.description || pkg.description_ar}
            </p>
          )}
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-mahj-line-soft pt-4">
        <div>
          <span className="block text-xs text-mahj-muted">
            {translate("سعر الباقة", "Package price")}
          </span>
          <span className="mt-1 block font-extrabold text-mahj-ink">
            {getPackagePrice(pkg)}
          </span>
        </div>
        {Number(pkg.totalDuration ?? pkg.duration) > 0 && (
          <span className="inline-flex items-center gap-1 text-xs text-mahj-muted">
            <LuClock3 size={14} />
            {pkg.totalDuration ?? pkg.duration} {translate("دقيقة", "min")}
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onPackages}
        className="mt-4 min-h-11 rounded-mahj-md border border-mahj-violet/30 font-bold text-mahj-violet transition-colors hover:bg-mahj-violet-tint"
      >
        {translate("عرض الباقات والحجز", "View packages & book")}
      </button>
    </article>
  );

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="min-h-screen bg-mahj-paper text-mahj-ink"
    >
      <header className="sticky top-0 z-30 border-b border-mahj-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-mahj-violet-tint text-sm font-black text-mahj-violet">
              {logo ? (
                <img
                  src={logo}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                salonName.charAt(0).toUpperCase() || "M"
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold">
                {salonName}
              </span>
              <span className="block text-[11px] font-semibold tracking-wide text-mahj-muted">
                MAHJZ
              </span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() =>
                i18n.changeLanguage(isArabic ? "en" : "ar")
              }
              className="inline-flex h-10 items-center gap-2 rounded-mahj-md border border-mahj-line px-3 text-sm font-bold text-mahj-ink-soft hover:bg-mahj-paper"
              aria-label={translate("تغيير اللغة", "Change language")}
            >
              <LuLanguages size={16} />
              {isArabic ? "EN" : "عربي"}
            </button>
            <button
              type="button"
              onClick={onBook}
              className="hidden min-h-10 rounded-mahj-md bg-mahj-violet px-4 text-sm font-bold text-white hover:bg-mahj-violet-dark sm:inline-flex sm:items-center"
            >
              {translate("احجزي الآن", "Book now")}
            </button>
          </div>
        </div>
      </header>

      <section className="relative isolate min-h-[280px] overflow-hidden bg-mahj-ink sm:min-h-[360px]">
        {coverImage && !hasCoverError && (
          <img
            src={coverImage}
            alt=""
            className="absolute inset-0 -z-10 h-full w-full object-cover"
            onError={() => setHasCoverError(true)}
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-mahj-violet/45 via-mahj-ink/70 to-mahj-ink" />
        <div className="mx-auto flex min-h-[280px] max-w-6xl items-end px-4 pb-8 pt-14 sm:min-h-[360px] sm:px-6 sm:pb-10">
          <div className="max-w-3xl text-white">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold backdrop-blur ${
                  isOpenNow
                    ? "bg-mahj-ok-bg text-mahj-ok"
                    : "bg-white/15 text-white"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isOpenNow ? "bg-mahj-ok" : "bg-white/60"
                  }`}
                />
                {isOpenNow
                  ? translate("مفتوح الآن", "Open now")
                  : translate("مغلق الآن", "Closed now")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-mahj-ink">
                <LuStar size={13} className="fill-mahj-clay text-mahj-clay" />
                {reviews > 0
                  ? `${rating.toFixed(1)} · ${reviews} ${translate("تقييم", "reviews")}`
                  : translate("لا توجد تقييمات بعد", "No reviews yet")}
              </span>
            </div>
            <h1 className="mt-3 text-3xl font-black leading-tight sm:text-5xl">
              {salonName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <LuClock3 size={15} />
                <span dir="ltr" className="tabular-nums">
                  {todayHours.start} – {todayHours.end}
                </span>
              </span>
              {providerInfo?.googleMapsUrl ? (
                <a
                  href={providerInfo.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold hover:text-mahj-violet"
                >
                  <LuMapPin size={16} />
                  {address || translate("الموقع على الخريطة", "View on Google Maps")}
                </a>
              ) : address ? (
                <span className="inline-flex items-center gap-1.5">
                  <LuMapPin size={16} />
                  {address}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <nav
        aria-label={translate("أقسام صفحة الصالون", "Salon page sections")}
        className="border-b border-mahj-line bg-white"
      >
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-3 sm:px-6">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                if (tab.key === "packages") onPackages();
                setActiveTab(tab.key);
              }}
              aria-current={activeTab === tab.key ? "page" : undefined}
              className={`min-h-12 whitespace-nowrap border-b-2 px-4 text-sm font-bold transition-colors ${
                activeTab === tab.key
                  ? "border-mahj-violet text-mahj-violet"
                  : "border-transparent text-mahj-muted hover:text-mahj-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {activeTab === "reviews" ? (
          <section aria-labelledby="salon-reviews-title">
            <h2 id="salon-reviews-title" className="text-2xl font-black sm:text-3xl">
              {translate("تقييمات الزبائن", "Client reviews")}
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-mahj-lg border border-mahj-line bg-white p-5 shadow-[var(--mhj-shadow-panel)]">
              {reviews > 0 ? (
                <>
                  <div className="text-4xl font-black tabular-nums text-mahj-ink">
                    {rating.toFixed(1)}
                  </div>
                  <div>
                    <div className="flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} / 5`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <LuStar
                          key={star}
                          size={17}
                          className={star <= Math.round(rating) ? "fill-mahj-clay text-mahj-clay" : "text-mahj-line"}
                        />
                      ))}
                    </div>
                    <div className="mt-1 text-sm text-mahj-muted">
                      {reviews} {translate("تقييم", "reviews")}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-mahj-muted">
                  {translate("لا توجد تقييمات بعد.", "No reviews yet.")}
                </p>
              )}
            </div>
            {reviewSummary.reviews.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {reviewSummary.reviews.map((review) => {
                  const reviewerName = review.clientName || translate("زبونة", "Client");
                  const reviewDate = review.createdAt
                    ? new Date(review.createdAt).toLocaleDateString(
                        isArabic ? "ar-SA" : "en-US",
                        { year: "numeric", month: "short", day: "numeric" },
                      )
                    : null;

                  return (
                  <article
                    key={review.id}
                    className="flex min-h-48 flex-col rounded-mahj-lg border border-mahj-line bg-white p-5 shadow-[var(--mhj-shadow-panel)] transition-shadow hover:shadow-[0_12px_30px_-20px_rgba(23,26,43,0.5)]"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mahj-violet-tint text-sm font-black text-mahj-violet">
                        {reviewerName.trim().charAt(0).toLocaleUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-extrabold text-mahj-ink">
                          {reviewerName}
                        </h3>
                        {reviewDate && (
                          <time
                            className="mt-0.5 block text-xs text-mahj-muted"
                            dateTime={review.createdAt}
                          >
                            {reviewDate}
                          </time>
                        )}
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-0.5" aria-label={`${review.rating} / 5`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <LuStar
                          key={star}
                          size={15}
                          className={star <= review.rating ? "fill-mahj-clay text-mahj-clay" : "text-mahj-line"}
                        />
                      ))}
                      <span className="ms-1 text-xs font-bold text-mahj-muted">
                        {review.rating}/5
                      </span>
                    </div>
                    {review.workerName && (
                      <p className="mt-2 text-xs font-semibold text-mahj-muted">
                        {translate("العاملة", "Specialist")}: {review.workerName}
                      </p>
                    )}
                    {review.comment ? (
                      <p className="mt-3 flex-1 text-sm leading-6 text-mahj-ink-soft">
                        {review.comment}
                      </p>
                    ) : (
                      <p className="mt-3 flex-1 text-sm italic text-mahj-muted">
                        {translate("قيّمت تجربتها في الصالون.", "Rated their salon experience.")}
                      </p>
                    )}
                  </article>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-mahj-lg border border-mahj-line bg-white p-6 text-sm text-mahj-muted">
                {translate("كن أول من يقيّم تجربتك في الصالون.", "Be the first to review your experience.")}
              </p>
            )}
          </section>
        ) : activeTab === "packages" ? (
          <section aria-labelledby="salon-packages-title">
            <h2
              id="salon-packages-title"
              className="text-2xl font-black sm:text-3xl"
            >
              {translate("الباقات", "Packages")}
            </h2>
            <p className="mt-2 text-sm text-mahj-muted">
              {translate(
                "اختاري الباقة المناسبة، وستتابعين الحجز من خلال نظامنا.",
                "Choose a package and continue through our booking flow.",
              )}
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {packages.map(renderPackage)}
            </div>
          </section>
        ) : activeTab === "services" ? (
          <section aria-labelledby="salon-services-title">
            <h2
              id="salon-services-title"
              className="text-2xl font-black sm:text-3xl"
            >
              {translate("الخدمات والأسعار", "Services & pricing")}
            </h2>
            <p className="mt-2 text-sm text-mahj-muted">
              {translate(
                "اختاري الخدمة للانتقال مباشرة إلى خطوات الحجز.",
                "Choose a service to continue directly to booking.",
              )}
            </p>
            {Object.keys(serviceGroups).length ? (
              <div className="mt-6 space-y-6">
                {Object.entries(serviceGroups).map(([category, items]) => (
                  <section
                    key={category}
                    className="rounded-mahj-lg border border-mahj-line bg-white px-4 sm:px-6"
                  >
                    <h3 className="border-b border-mahj-line-soft py-4 font-extrabold text-mahj-violet-dark">
                      {category}
                    </h3>
                    {items.map(renderService)}
                  </section>
                ))}
              </div>
            ) : (
              <p className="mt-6 rounded-mahj-lg border border-mahj-line bg-white p-6 text-mahj-muted">
                {translate("لا توجد خدمات متاحة حالياً.", "No services are available right now.")}
              </p>
            )}
          </section>
        ) : (
          <>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <section>
                <h2 className="text-lg font-extrabold">
                  {translate("عن المكان", "About")}
                </h2>
                <p className="mt-2 max-w-3xl whitespace-pre-line text-sm leading-7 text-mahj-ink-soft">
                  {providerInfo?.brandDescription ||
                    translate(
                      "اكتشفي خدماتنا واحجزي موعدك بسهولة.",
                      "Explore our services and book an appointment with ease.",
                    )}
                </p>
              </section>

              {services.length > 0 && (
                <section className="mt-8">
                  <div className="flex items-end justify-between gap-4">
                    <h2 className="text-lg font-extrabold">
                      {translate("خدماتنا", "Our services")}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("services")}
                      className="text-sm font-bold text-mahj-violet hover:underline"
                    >
                      {translate("عرض الكل", "View all")}
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-mahj-line-soft rounded-mahj-lg border border-mahj-line bg-white px-4 sm:px-6">
                    {services.slice(0, 4).map(renderService)}
                  </div>
                </section>
              )}

              {packages.length > 0 && (
                <section className="mt-8">
                  <div className="flex items-end justify-between gap-4">
                    <h2 className="text-lg font-extrabold">
                      {translate("الباقات", "Packages")}
                    </h2>
                    <button
                      type="button"
                      onClick={onPackages}
                      className="text-sm font-bold text-mahj-violet hover:underline"
                    >
                      {translate("استكشاف الباقات", "Explore packages")}
                    </button>
                  </div>
                  <div className="mt-3 grid gap-4 md:grid-cols-2">
                    {packages.slice(0, 2).map(renderPackage)}
                  </div>
                </section>
              )}

            </div>

            <aside className="space-y-4">
              <section className="rounded-mahj-lg border border-mahj-violet/25 bg-white p-5 shadow-[var(--mhj-shadow-panel)]">
                <h2 className="text-lg font-extrabold">
                  {translate("موعدك يبدأ من هنا", "Your next appointment starts here")}
                </h2>
                <p className="mt-2 text-sm leading-6 text-mahj-muted">
                  {translate(
                    "اختاري الخدمة والوقت المناسب من خطوات الحجز.",
                    "Choose a service and a time that works for you.",
                  )}
                </p>
                <button
                  type="button"
                  onClick={onBook}
                  className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-mahj-md bg-mahj-violet px-4 font-bold text-white hover:bg-mahj-violet-dark"
                >
                  <LuCalendarDays size={17} />
                  {translate("ابدئي الحجز", "Start booking")}
                </button>
              </section>

              <section className="rounded-mahj-lg border border-mahj-line bg-white p-5">
                  <h2 className="flex items-center gap-2 font-extrabold">
                    <LuClock3 size={17} className="text-mahj-violet" />
                    {translate("ساعات العمل", "Opening hours")}
                  </h2>
                  <ul className="mt-3 space-y-2 text-sm">
                    {WEEKDAYS.map((day) => {
                      const configuredHours = providerInfo?.workingHours?.[day.key];
                      const fallbackHours = ({
                        Sunday: { start: "22:00", end: "10:00", isOpen: true },
                        Monday: { start: "22:00", end: "10:00", isOpen: true },
                        Tuesday: { start: "22:00", end: "10:00", isOpen: true },
                        Wednesday: { start: "22:00", end: "10:00", isOpen: true },
                        Thursday: { start: "23:00", end: "10:00", isOpen: true },
                        Friday: { start: "22:00", end: "14:00", isOpen: true },
                        Saturday: { start: "22:00", end: "10:00", isOpen: true },
                      })[day.key];
                      const hours = configuredHours || fallbackHours;
                      const isOpen = hours.isOpen !== false;
                      const isToday = day.key === todayKey;
                      return (
                        <li
                          key={day.key}
                          className={`flex items-center justify-between gap-3 ${isToday ? "font-extrabold text-mahj-ink" : "text-mahj-muted"}`}
                        >
                          <span className={isToday ? "font-extrabold" : ""}>
                            {translate(day.ar, day.en)}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {isOpen
                              ? `${hours.start || "—"} – ${hours.end || "—"}`
                              : translate("مغلق", "Closed")}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>

              <section className="rounded-mahj-lg border border-mahj-line bg-white p-5">
                  <h2 className="flex items-center gap-2 font-extrabold">
                    <LuPhone size={17} className="text-mahj-violet" />
                    {translate("تابعينا وتواصلي معنا", "Follow and contact us")}
                  </h2>
                  <div className="mt-3 space-y-2.5 text-sm">
                    <a
                      href={`tel:${String(phone).replace(/[^\d+]/g, "")}`}
                      className="flex items-center gap-2 font-semibold text-mahj-ink hover:text-mahj-violet"
                    >
                      <LuPhone size={15} className="text-mahj-violet" />
                      <span dir="ltr">{phone}</span>
                    </a>
                    {providerInfo?.googleMapsUrl ? (
                      <a
                        href={providerInfo.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 font-semibold text-mahj-ink hover:text-mahj-violet"
                      >
                        <LuMapPin size={15} className="text-mahj-violet" />
                        {address || translate("الموقع على الخريطة", "View on Google Maps")}
                      </a>
                    ) : address ? (
                      <span className="flex items-center gap-2 font-semibold text-mahj-ink-soft">
                        <LuMapPin size={15} className="text-mahj-violet" />
                        {address}
                      </span>
                    ) : null}
                    {socialLinks.map((link) => {
                      const Icon = link.icon;
                      return (
                        <a
                          key={link.key}
                          href={link.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hidden items-center gap-2 font-semibold text-mahj-ink-soft hover:text-mahj-violet md:flex"
                        >
                          <Icon size={15} className={link.className} />
                          <span>{link.label}</span>
                        </a>
                      );
                    })}
                  </div>
                </section>

              <button
                type="button"
                onClick={onGiftCards}
                className="flex min-h-20 w-full items-center gap-3 rounded-mahj-lg border border-mahj-line bg-white p-4 text-start transition-colors hover:border-mahj-violet/40 hover:bg-mahj-violet-tint/40"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-mahj-md bg-mahj-clay-tint text-mahj-clay-dark">
                  <LuGift size={21} />
                </span>
                <span className="flex-1">
                  <span className="block font-extrabold">
                    {translate("بطاقات الإهداء", "Gift cards")}
                  </span>
                  <span className="mt-1 block text-xs text-mahj-muted">
                    {translate("إهداء تجربة مميزة", "Give someone a special experience")}
                  </span>
                </span>
                <LuArrowUpRight size={17} className="text-mahj-muted" />
              </button>
            </aside>
            </div>
            {providerInfo?.googleMapsUrl ? (
              <section className="mt-8" aria-labelledby="salon-location-title">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 id="salon-location-title" className="text-lg font-extrabold">
                    {translate("موقع الصالون", "Salon location")}
                  </h2>
                  <a
                    href={providerInfo.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 items-center gap-2 rounded-mahj-md border border-mahj-line bg-white px-3 text-sm font-bold text-mahj-violet hover:bg-mahj-violet-tint"
                  >
                    <LuMapPin size={16} />
                    {translate("افتح في خرائط Google", "Open in Google Maps")}
                    <LuArrowUpRight size={15} />
                  </a>
                </div>
                {mapEmbedUrl ? (
                  <iframe
                    src={mapEmbedUrl}
                    title={translate("موقع الصالون على خرائط Google", "Salon location on Google Maps")}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="w-full rounded-mahj-lg border border-mahj-line bg-white"
                    style={{ height: 280 }}
                    allowFullScreen
                  />
                ) : (
                  <p className="rounded-mahj-lg border border-mahj-line bg-white p-4 text-sm leading-6 text-mahj-muted">
                    {translate(
                      "تعذّر استخراج موقع صالح من الرابط لعرض الخريطة.",
                      "A valid location could not be extracted from this link.",
                    )}
                  </p>
                )}
              </section>
            ) : null}
          </>
        )}
      </main>

      <div ref={footerAnchorRef} className="relative">
        {hasActiveAdvertisement && (
          <AdvertisementBanner
            text={advertisement.text}
            backgroundColor={advertisement.backgroundColor}
            textColor={advertisement.textColor}
            speed={advertisement.speed}
            fontSize={advertisement.fontSize}
            fixed
            atFooter={isFooterVisible}
          />
        )}
        <footer className="border-t border-mahj-line bg-white py-5 text-center text-xs text-mahj-muted">
          {translate("بدعم من", "Powered by")}{" "}
          <span className="font-extrabold tracking-wide text-mahj-violet">
            MAHJZ
          </span>
        </footer>
      </div>

      {!(hasActiveAdvertisement && isFooterVisible) && (
        <button
          type="button"
          onClick={onBook}
          className={`fixed inset-x-4 ${hasActiveAdvertisement ? "bottom-14" : "bottom-4"} z-20 inline-flex min-h-12 items-center justify-center gap-2 rounded-mahj-md bg-mahj-violet px-5 font-extrabold text-white shadow-xl sm:hidden`}
        >
          <LuCalendarDays size={18} />
          {translate("احجزي الآن", "Book now")}
        </button>
      )}
      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
    </div>
  );
};

export default SalonHome;
