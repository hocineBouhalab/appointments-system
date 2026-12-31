import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Clock3,
  ExternalLink,
  Gift,
  Globe,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageCircle,
  Scissors,
  Star,
  UserRoundCog,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { APP_CONFIG } from "../config";
import publicBookingApi from "../api/publicBookingApi";
import {
  getGoogleMapsAddress,
  getGoogleMapsEmbedUrl,
} from "../services/googleMapsUtils";
import "./test.css";

const WHATSAPP_URL = "https://wa.me/213669814728";

const cx = (...values) => values.filter(Boolean).join(" ");

const MainPage = () => {
  const { i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const dir = isArabic ? "rtl" : "ltr";
  const L = (ar, en) => (isArabic ? ar : en);
  const ArrowIcon = isArabic ? ArrowLeft : ArrowRight;

  const [isScrolled, setIsScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [salons, setSalons] = useState([]);
  const [salonsLoading, setSalonsLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState(0);
  const [previewTab, setPreviewTab] = useState("appointments");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeRowIndex, setActiveRowIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setActiveRowIndex((prev) => (prev + 1) % 3);
    }, 2600);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let active = true;

    publicBookingApi
      .getDiscoverBusinesses()
      .then((items) => {
        if (!active) return;
        const list = Array.isArray(items) ? items.slice(0, 3) : [];
        setSalons(list);
      })
      .catch(() => {
        if (active) setSalons([]);
      })
      .finally(() => {
        if (active) setSalonsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const toggleLanguage = () => {
    i18n.changeLanguage(isArabic ? "en" : "ar");
  };

  const specStrip = [
    {
      titleAr: "رابط واحد",
      titleEn: "One link",
      descAr: "/book/نشاطك",
      descEn: "/book/your-slug",
    },
    {
      titleAr: "تأكيد فوري",
      titleEn: "Instant confirmation",
      descAr: "للعميلة وللفريق",
      descEn: "For client and team",
    },
    {
      titleAr: "لا تطبيق مطلوب",
      titleEn: "No app required",
      descAr: "يعمل من المتصفح",
      descEn: "Works in the browser",
    },
    {
      titleAr: "عربي وإنجليزي",
      titleEn: "Arabic & English",
      descAr: "RTL · LTR",
      descEn: "RTL · LTR",
    },
  ];

  const features = [
    {
      num: "01",
      icon: Globe,
      titleAr: "حجز عام يعمل دائماً",
      titleEn: "Public booking that stays open",
      descAr:
        "رابط واحد باسم نشاطك يعرض الخدمات، الباقات، والأوقات المتاحة حسب ساعات العمل ليتم الحجز في أي وقت.",
      descEn:
        "One link in your business name showing services, packages, and open slots based on your working hours.",
    },
    {
      num: "02",
      icon: Users,
      titleAr: "فريق وجدول بلا تعارض",
      titleEn: "Team & schedule without conflicts",
      descAr:
        "توزيع المواعيد على الموظفات مع احترام الفواصل وأيام الإغلاق وحالات التأكيد والانتظار والإلغاء.",
      descEn:
        "Assign appointments across staff while respecting breaks, holidays, and clear confirmed or pending states.",
    },
    {
      num: "03",
      icon: BarChart3,
      titleAr: "تقارير المواعيد والإيرادات",
      titleEn: "Appointment & revenue reports",
      descAr:
        "متابعة عدد المواعيد، الإيرادات، وأداء الخدمات خلال الفترة الزمنية التي تحددها من لوحة التحكم.",
      descEn:
        "Track appointment counts, revenue, and service performance over any date range from your dashboard.",
    },
    {
      num: "04",
      icon: Gift,
      titleAr: "عروض وباقات وهدايا",
      titleEn: "Offers, packages & gift cards",
      descAr:
        "إنشاء باقات خدمات وعروض ترويجية وبطاقات هدايا مع سجل واضح لحالة الاستخدام والأرصدة.",
      descEn:
        "Create service packages, promotional offers, and gift cards with clear usage tracking and balances.",
    },
  ];

  const workflowSteps = [
    {
      num: "01",
      titleAr: "أنشئ النشاط",
      titleEn: "Create the business",
      descAr: "سجّل حسابك، أضف اسم الصالون، واضبط ساعات العمل والرابط الخاص بك.",
      descEn: "Register your account, set your business name, working hours, and booking slug.",
    },
    {
      num: "02",
      titleAr: "أضف خدماتك",
      titleEn: "Add your services",
      descAr: "أدخل الخدمات والمدة والسعر وأضف فريق العمل والتخصصات.",
      descEn: "Add your services, durations, pricing, and assign your staff members.",
    },
    {
      num: "03",
      titleAr: "شارك الرابط",
      titleEn: "Share the link",
      descAr: "ضع رابط الحجز العام في حساباتك أو شاركه مباشرة مع العميلات.",
      descEn: "Place your public booking link on your profiles or share it directly with clients.",
    },
    {
      num: "04",
      titleAr: "تابع يومك",
      titleEn: "Run your day",
      descAr: "راقب مواعيد اليوم، أكّد الحجوزات، وتابع العملاء الجدد والتقارير.",
      descEn: "Monitor today's appointments, confirm bookings, and review new clients and reports.",
    },
  ];

  const faqs = [
    {
      qAr: "هل تحتاج العميلة إلى تطبيق؟",
      qEn: "Does a client need an app?",
      aAr: "لا. صفحة الحجز العامة تعمل مباشرة من أي متصفح على الهاتف أو الكمبيوتر بدون تحميل.",
      aEn: "No. The public booking page works directly in any mobile or desktop browser without downloads.",
    },
    {
      qAr: "هل عدد الخدمات والموظفات محدود؟",
      qEn: "Is the number of services and staff limited?",
      aAr: "يمكنك إضافة خدماتك وموظفاتك وتنظيم جداولهن من لوحة التحكم بحسب احتياج نشاطك.",
      aEn: "You can add your services and staff members and organize their schedules from your dashboard as needed.",
    },
    {
      qAr: "ما اللغات المدعومة؟",
      qEn: "Which languages are supported?",
      aAr: "المنصة تدعم العربية (RTL) والإنجليزية (LTR) بشكل كامل في الصفحة العامة ولوحة الإدارة.",
      aEn: "The platform fully supports Arabic (RTL) and English (LTR) across both the public page and dashboard.",
    },
    {
      qAr: "هل تغيير موعد محجوز ممكن؟",
      qEn: "Can a booked appointment be changed?",
      aAr: "التغيير يتم داخل المنصة بواسطة الإدارة أو الموظفة وليس عبر صفحة خارجية للعميلة.",
      aEn: "Changes are handled inside the platform by management or staff, rather than through an external client page.",
    },
    {
      qAr: "هل يمكن التجربة قبل الاشتراك؟",
      qEn: "Can I try the platform first?",
      aAr: "نعم. عند إنشاء نشاطك تحصل تلقائياً على فترة تجربة مجانية لمدة 30 يوماً.",
      aEn: "Yes. Creating your business automatically starts a 30-day free trial.",
    },
    {
      qAr: "هل يتم تحويل الحجز عبر واتساب؟",
      qEn: "Is booking routed through WhatsApp?",
      aAr: "نعم كقناة تواصل وتأكيد ودعم حيثما تكون مفعّلة، وليس كبديل لنظام الحجز.",
      aEn: "WhatsApp remains available as a communication, confirmation, and support channel where enabled, not as a replacement for the booking system.",
    },
  ];

  const previewRows = [
    {
      id: "1",
      time: "10:00",
      labelAr: "موعد خدمة",
      labelEn: "Service appointment",
      durationAr: "45 د",
      durationEn: "45 min",
      status: "confirmed",
      statusAr: "مؤكد",
      statusEn: "Confirmed",
    },
    {
      id: "2",
      time: "11:30",
      labelAr: "موعد خدمة",
      labelEn: "Service appointment",
      durationAr: "60 د",
      durationEn: "60 min",
      status: "pending",
      statusAr: "بانتظار",
      statusEn: "Pending",
    },
    {
      id: "3",
      time: "13:00",
      labelAr: "موعد خدمة",
      labelEn: "Service appointment",
      durationAr: "30 د",
      durationEn: "30 min",
      status: "confirmed",
      statusAr: "مؤكد",
      statusEn: "Confirmed",
    },
  ];

  const filteredRows =
    statusFilter === "all"
      ? previewRows
      : previewRows.filter((row) => row.status === statusFilter);

  return (
    <div dir={dir} className="mahjz-landing min-h-screen">
      {/* 1. HEADER */}
      <header className={cx("mahjz-header", isScrolled && "is-scrolled")}>
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 lg:px-8">
          <Link to="/" className="flex items-center gap-3 shrink-0" aria-label="محجز MAHJZ">
            <img
              src="/images/logo-trimmed.png"
              alt="محجز MAHJZ"
              className="h-[38px] w-auto object-contain"
            />
            <span className="flex flex-col leading-none">
              <span className="text-[17px] font-extrabold text-[#171A2B]">
                محجز
              </span>
              <span className="text-[10px] font-bold tracking-[0.18em] text-[#6B6A7A]">
                MAHJZ
              </span>
            </span>
          </Link>

          <nav
            aria-label={L("التنقل الرئيسي", "Primary navigation")}
            className="hidden lg:flex items-center gap-7 text-[14px] font-semibold text-[#3A3E56]"
          >
            <a href="#features" className="hover:text-[#171A2B] transition-colors">
              {L("المزايا", "Features")}
            </a>
            <a href="#workflow" className="hover:text-[#171A2B] transition-colors">
              {L("سير العمل", "Workflow")}
            </a>
            <a href="#pricing" className="hover:text-[#171A2B] transition-colors">
              {L("السعر", "Pricing")}
            </a>
            <a href="#faq" className="hover:text-[#171A2B] transition-colors">
              {L("الأسئلة", "FAQ")}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleLanguage}
              className="h-9 rounded-[8px] border border-[#E7E3DD] bg-[#FFFFFF] px-3 text-[12.5px] font-bold text-[#171A2B] hover:border-[#3A3E56] transition-colors cursor-pointer"
              aria-label={L("تبديل اللغة", "Switch language")}
            >
              {isArabic ? "EN" : "عربي"}
            </button>

            <Link
              to="/login"
              className="hidden sm:inline-flex h-9 items-center justify-center rounded-[8px] bg-[#171A2B] px-4 text-[13px] font-bold text-white hover:bg-[#3A3E56] transition-colors"
            >
              {L("تسجيل الدخول", "Sign in")}
            </Link>

            {APP_CONFIG.ALLOW_SIGNUP && (
              <Link
                to="/signup"
                className="hidden sm:inline-flex h-9 items-center justify-center rounded-[8px] bg-[#6C5CE7] px-4 text-[13px] font-bold text-white hover:bg-[#5B4BD6] transition-colors"
              >
                {L("أنشئ نشاطك", "Create business")}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-[8px] border border-[#E7E3DD] bg-[#FFFFFF] text-[#171A2B]"
              aria-label={L("القائمة", "Menu")}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile drawer (only < lg) */}
        {menuOpen && (
          <nav
            aria-label={L("قائمة الجوال", "Mobile navigation")}
            className="lg:hidden border-t border-[#E7E3DD] bg-[#FFFFFF] px-5 py-4"
          >
            <div className="flex flex-col gap-3 text-[14.5px] font-semibold text-[#171A2B]">
              <a href="#features" onClick={() => setMenuOpen(false)} className="py-1.5">
                {L("المزايا", "Features")}
              </a>
              <a href="#workflow" onClick={() => setMenuOpen(false)} className="py-1.5">
                {L("سير العمل", "Workflow")}
              </a>
              <a href="#pricing" onClick={() => setMenuOpen(false)} className="py-1.5">
                {L("السعر", "Pricing")}
              </a>
              <a href="#faq" onClick={() => setMenuOpen(false)} className="py-1.5">
                {L("الأسئلة", "FAQ")}
              </a>
              <div className="mt-2 flex flex-col gap-2.5 border-t border-[#E7E3DD] pt-3">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="mahjz-btn-ink h-10 text-[13.5px]"
                >
                  {L("تسجيل الدخول", "Sign in")}
                </Link>
                {APP_CONFIG.ALLOW_SIGNUP && (
                  <Link
                    to="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="mahjz-btn-primary h-10 text-[13.5px]"
                  >
                    {L("أنشئ نشاطك", "Create business")}
                  </Link>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* 2. HERO */}
        <section className="bg-[#FAF8F5] py-14 sm:py-20 lg:py-24">
          <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="lg:col-span-6">
              <h1 className="text-[34px] font-extrabold leading-[1.14] tracking-tight text-[#171A2B] sm:text-[44px] lg:text-[50px]">
                {L(
                  "خدمة حجز عام، وتنظيم جدول الصالون والفريق في مكان واحد.",
                  "Public booking service, and clear salon & team scheduling in one place."
                )}
              </h1>

              <p className="mt-5 max-w-[52ch] text-[15.5px] leading-relaxed text-[#3A3E56] sm:text-[16.5px]">
                {L(
                  "امنح عميلاتك رابطاً عاماً للحجز المباشر في أي وقت، وأدر مواعيد اليوم والفريق والخدمات والتقارير من لوحة واحدة واضحة.",
                  "Give your clients a public link to book directly anytime, while managing today's appointments, staff schedules, services, and reports from one clear dashboard."
                )}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {APP_CONFIG.ALLOW_SIGNUP && (
                  <Link to="/signup" className="mahjz-btn-primary h-12 px-6 text-[14.5px]">
                    {L("ابدأ بإنشاء نشاطك", "Create your business")}
                    <ArrowIcon size={16} />
                  </Link>
                )}

                <Link
                  to="/book/mahjz"
                  className="mahjz-btn-outline h-12 px-6 text-[14.5px]"
                >
                  {L("شاهد صفحة الحجز", "View booking page")}
                </Link>
              </div>

              <p className="mt-4 text-[12.5px] font-semibold text-[#6B6A7A]">
                {L(
                  "30 يوماً تجربة مجانية · بدون بطاقة ائتمان · إعداد في دقائق",
                  "30-day free trial · No credit card required · Ready in minutes"
                )}
              </p>
            </div>

            {/* Interactive Platform-Inspired Preview Shell */}
            <div className="lg:col-span-6">
              <div className="mahjz-preview-card overflow-hidden">
                {/* Internal Platform Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E3DD] bg-[#FFFFFF] px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/images/logo-trimmed.png"
                      alt=""
                      className="h-[26px] w-auto object-contain"
                    />
                    <span className="text-[12.5px] font-extrabold text-[#171A2B]">
                      {L("لوحة الصالون", "Salon Dashboard")}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#e7f4ee] px-2 py-0.5 text-[11px] font-bold text-[#1f7a5c]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#1f7a5c] animate-pulse" />
                      {L("مباشر", "Live")}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 rounded-[8px] border border-[#E7E3DD] bg-[#FAF8F5] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewTab("appointments")}
                      className={cx(
                        "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer",
                        previewTab === "appointments"
                          ? "bg-[#171A2B] text-white"
                          : "text-[#6B6A7A] hover:text-[#171A2B]"
                      )}
                    >
                      <CalendarDays size={12} />
                      <span>{L("المواعيد", "Appointments")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("public")}
                      className={cx(
                        "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[11.5px] font-bold transition-colors cursor-pointer",
                        previewTab === "public"
                          ? "bg-[#171A2B] text-white"
                          : "text-[#6B6A7A] hover:text-[#171A2B]"
                      )}
                    >
                      <Globe size={12} />
                      <span>{L("الحجز العام", "Public link")}</span>
                    </button>
                  </div>
                </div>

                {/* Internal Sidebar + Workspace Body */}
                <div className="grid sm:grid-cols-[56px_1fr]">
                  {/* Mini Internal Sidebar */}
                  <div className="hidden sm:flex flex-col items-center gap-2 border-e border-[#E7E3DD] bg-[#171A2B] py-3.5 text-[#FAF8F5]/65">
                    {[
                      { key: "home", Icon: LayoutDashboard, label: L("الرئيسية", "Home"), active: false },
                      { key: "appointments", Icon: CalendarDays, label: L("المواعيد", "Appointments"), active: previewTab === "appointments" },
                      { key: "today", Icon: CalendarClock, label: L("مواعيد اليوم", "Today"), active: false },
                      { key: "clients", Icon: UsersRound, label: L("العملاء", "Clients"), active: false },
                      { key: "services", Icon: Scissors, label: L("الخدمات", "Services"), active: false },
                      { key: "team", Icon: UserRoundCog, label: L("الفريق", "Team"), active: false },
                      { key: "reports", Icon: ChartNoAxesColumn, label: L("التقارير", "Reports"), active: false },
                    ].map((nav) => {
                      const NavIcon = nav.Icon;
                      return (
                        <div
                          key={nav.key}
                          title={nav.label}
                          className={cx(
                            "flex h-8 w-8 items-center justify-center rounded-[7px] transition-colors",
                            nav.active
                              ? "bg-[#6C5CE7] text-white"
                              : "hover:bg-white/10 hover:text-white"
                          )}
                        >
                          <NavIcon size={15} />
                        </div>
                      );
                    })}
                  </div>

                  {/* Workspace Content */}
                  {previewTab === "appointments" ? (
                    <div className="p-4 sm:p-5">
                      {/* Summary KPIs */}
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div className="rounded-[8px] border border-[#E7E3DD] bg-[#FAF8F5] p-2.5">
                          <div className="text-[10.5px] font-semibold text-[#6B6A7A]">
                            {L("عدد المواعيد", "Appointments")}
                          </div>
                          <div className="mahjz-tnum mt-1 text-[18px] font-extrabold text-[#171A2B]">
                            3
                          </div>
                        </div>

                        <div className="rounded-[8px] border border-[#E7E3DD] bg-[#FAF8F5] p-2.5">
                          <div className="text-[10.5px] font-semibold text-[#6B6A7A]">
                            {L("مؤكد", "Confirmed")}
                          </div>
                          <div className="mahjz-tnum mt-1 text-[18px] font-extrabold text-[#1f7a5c]">
                            2
                          </div>
                        </div>

                        <div className="rounded-[8px] border border-[#E7E3DD] bg-[#FAF8F5] p-2.5">
                          <div className="text-[10.5px] font-semibold text-[#6B6A7A]">
                            {L("بانتظار", "Pending")}
                          </div>
                          <div className="mahjz-tnum mt-1 text-[18px] font-extrabold text-[#9a6a00]">
                            1
                          </div>
                        </div>

                        <div className="rounded-[8px] border border-[#6C5CE7]/25 bg-[#EFEDFF]/70 p-2.5">
                          <div className="text-[10.5px] font-semibold text-[#5B4BD6]">
                            {L("عملاء جدد", "New clients")}
                          </div>
                          <div className="mahjz-tnum mt-1 text-[18px] font-extrabold text-[#171A2B]">
                            1
                          </div>
                        </div>
                      </div>

                      {/* Interactive Status Filter */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-[#3A3E56]">
                          {L("مواعيد اليوم", "Today's appointments")}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {[
                            { key: "all", ar: "الكل", en: "All" },
                            { key: "confirmed", ar: "مؤكد", en: "Confirmed" },
                            { key: "pending", ar: "بانتظار", en: "Pending" },
                          ].map((f) => (
                            <button
                              key={f.key}
                              type="button"
                              onClick={() => setStatusFilter(f.key)}
                              className={cx(
                                "rounded-[6px] border px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer",
                                statusFilter === f.key
                                  ? "border-[#6C5CE7] bg-[#EFEDFF] text-[#5B4BD6]"
                                  : "border-[#E7E3DD] bg-[#FFFFFF] text-[#6B6A7A] hover:text-[#171A2B]"
                              )}
                            >
                              {L(f.ar, f.en)}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Animated Appointments List */}
                      <div className="mt-3 divide-y divide-[#E7E3DD] rounded-[8px] border border-[#E7E3DD] bg-[#FFFFFF]">
                        {filteredRows.map((row, idx) => {
                          const isHighlighted = statusFilter === "all" && idx === activeRowIndex;
                          return (
                            <div
                              key={row.id}
                              style={{ animationDelay: `${idx * 70}ms` }}
                              className={cx(
                                "mahjz-row-enter flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors duration-300",
                                isHighlighted && "bg-[#EFEDFF]/45"
                              )}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={cx(
                                    "mahjz-tnum rounded-[6px] border px-2.5 py-1 text-[11.5px] font-bold transition-colors",
                                    isHighlighted
                                      ? "border-[#6C5CE7] bg-[#6C5CE7] text-white"
                                      : "border-[#E7E3DD] bg-[#FAF8F5] text-[#171A2B]"
                                  )}
                                >
                                  {row.time}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate text-[12.5px] font-bold text-[#171A2B]">
                                    {L(row.labelAr, row.labelEn)} #{row.id}
                                  </div>
                                  <div className="mahjz-tnum flex items-center gap-1 text-[11px] text-[#6B6A7A]">
                                    <Clock3 size={11} />
                                    <span>{L(row.durationAr, row.durationEn)}</span>
                                  </div>
                                </div>
                              </div>
                              <span
                                className={cx(
                                  "shrink-0 rounded-[6px] px-2.5 py-1 text-[11px] font-bold",
                                  row.status === "confirmed"
                                    ? "bg-[#e7f4ee] text-[#1f7a5c]"
                                    : "bg-[#fbf1de] text-[#9a6a00]"
                                )}
                              >
                                {L(row.statusAr, row.statusEn)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 sm:p-5">
                      <div className="rounded-[8px] border border-[#E7E3DD] bg-[#FAF8F5] p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-bold text-[#5B4BD6]">
                            {L("بوابة الحجز المباشر للعميلات", "Client direct booking flow")}
                          </span>
                          <span className="mahjz-tnum rounded-[6px] border border-[#E7E3DD] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-bold text-[#3A3E56]">
                            /book/your-slug
                          </span>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-2.5">
                          {[
                            { ar: "اختيار الخدمة أو الباقة", en: "Pick service or package" },
                            { ar: "تحديد الموظفة المتاحة", en: "Choose available staff" },
                            { ar: "اختيار التاريخ والوقت", en: "Select date & time slot" },
                            { ar: "تأكيد فوري للموعد", en: "Instant booking confirmation" },
                          ].map((step, i) => (
                            <div
                              key={step.en}
                              style={{ animationDelay: `${i * 70}ms` }}
                              className="mahjz-row-enter rounded-[8px] border border-[#E7E3DD] bg-[#FFFFFF] p-3"
                            >
                              <span className="mahjz-tnum text-[11px] font-extrabold text-[#6C5CE7]">
                                0{i + 1}
                              </span>
                              <div className="mt-1 text-[12.5px] font-bold text-[#171A2B]">
                                {L(step.ar, step.en)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. STRUCTURE STRIP (4 cards directly under Hero) */}
        <section className="border-y border-[#E7E3DD] bg-[#FFFFFF]">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 divide-y divide-[#E7E3DD] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
            {specStrip.map((item, idx) => (
              <div
                key={item.titleEn}
                className={cx(
                  "px-5 py-6 lg:px-7",
                  idx > 0 && "lg:border-s lg:border-[#E7E3DD]",
                  idx % 2 === 1 && "sm:border-s sm:border-[#E7E3DD] lg:border-s",
                  idx >= 2 && "sm:border-t sm:border-[#E7E3DD] lg:border-t-0"
                )}
              >
                <div className="text-[16px] font-extrabold text-[#171A2B]">
                  {L(item.titleAr, item.titleEn)}
                </div>
                <div className="mahjz-tnum mt-1 text-[13px] font-medium text-[#6B6A7A]">
                  {L(item.descAr, item.descEn)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. FEATURES (01) */}
        <section id="features" className="scroll-mt-20 bg-[#FAF8F5] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <span className="mahjz-tnum inline-block rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[12px] font-extrabold text-[#6C5CE7]">
                  01
                </span>
                <h2 className="mt-3 text-[28px] font-extrabold leading-[1.18] text-[#171A2B] sm:text-[34px]">
                  {L(
                    "كل ما يحتاجه الصالون، في مكان واحد",
                    "Everything a salon needs, in one place"
                  )}
                </h2>
              </div>

              <div className="lg:col-span-8 space-y-3">
                {features.map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.num}
                      className="flex items-start gap-4 rounded-[10px] border border-[#E7E3DD] bg-[#FFFFFF] p-5 transition-colors hover:border-[#6C5CE7]/50"
                    >
                      <span className="mahjz-tnum pt-0.5 text-[13px] font-extrabold text-[#6B6A7A]">
                        {feat.num}
                      </span>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[#EFEDFF] text-[#6C5CE7]">
                        <Icon size={20} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[16.5px] font-extrabold text-[#171A2B]">
                          {L(feat.titleAr, feat.titleEn)}
                        </h3>
                        <p className="mt-1 text-[14px] leading-relaxed text-[#3A3E56]">
                          {L(feat.descAr, feat.descEn)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 5. REAL SALONS (02) */}
        <section id="salons" className="scroll-mt-20 mahjz-section-border bg-[#FFFFFF] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="mahjz-tnum inline-block rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[12px] font-extrabold text-[#6C5CE7]">
                  02
                </span>
                <h2 className="mt-3 text-[28px] font-extrabold leading-[1.18] text-[#171A2B] sm:text-[34px]">
                  {L("صالونات تستخدم محجز", "Salons on MAHJZ")}
                </h2>
              </div>
              <p className="text-[13.5px] text-[#6B6A7A]">
                {L(
                  "صفحات حجز عامة معتمدة ومتاحة مباشرة",
                  "Approved public booking pages available now"
                )}
              </p>
            </div>

            {salonsLoading ? (
              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-[300px] rounded-[10px] border border-[#E7E3DD] bg-[#FAF8F5] animate-pulse"
                  />
                ))}
              </div>
            ) : salons.length > 0 ? (
              <div className="mt-8 grid gap-6 md:grid-cols-3">
                {salons.slice(0, 3).map((salon) => {
                  const avatarSrc = salon.photoURL || salon.logoURL || null;
                  const coverSrc = salon.coverImageURL || null;
                  const mapEmbedUrl = !coverSrc
                    ? getGoogleMapsEmbedUrl(salon.googleMapsUrl)
                    : null;
                  const mapLink =
                    salon.googleMapsUrl && /^https?:\/\//i.test(salon.googleMapsUrl)
                      ? salon.googleMapsUrl
                      : null;
                  const resolvedAddress =
                    (salon.address || "").trim() ||
                    getGoogleMapsAddress(salon.googleMapsUrl) ||
                    "";
                  const rating = Number(salon.rating) || 0;
                  const reviewCount = Number(salon.reviews) || 0;
                  const displayName = (salon.name || "").trim() || L("صالون", "Salon");
                  const initialLetter = displayName.charAt(0).toUpperCase();
                  const description = (salon.brandDescription || "").trim();
                  let countryLabel = (salon.country || "").trim();
                  if (countryLabel && countryLabel.length === 2) {
                    try {
                      const dn = new Intl.DisplayNames([isArabic ? "ar" : "en"], {
                        type: "region",
                      });
                      countryLabel = dn.of(countryLabel.toUpperCase()) || countryLabel;
                    } catch {
                      // fallback to raw country code
                    }
                  }

                  return (
                    <article
                      key={salon.slug || salon.id}
                      className="group/card flex flex-col overflow-hidden rounded-[12px] border border-[#E7E3DD] bg-[#FFFFFF] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6C5CE7]/60 hover:shadow-[0_12px_28px_-14px_rgba(23,26,43,0.18)]"
                    >
                      {/* Media Header: Cover / Clean Map Embed with Hover Overlay */}
                      <div className="group/image relative h-52 w-full overflow-hidden border-b border-[#E7E3DD] bg-[#FAF8F5] sm:h-56">
                        {coverSrc ? (
                          <div className="absolute inset-0 z-10 h-full w-full">
                            <img
                              src={coverSrc}
                              alt={displayName}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover/image:scale-105"
                            />
                          </div>
                        ) : mapEmbedUrl ? (
                          <div className="absolute inset-0 z-10 h-full w-full overflow-hidden filter contrast-[1.05] grayscale-[0.2]">
                            <iframe
                              src={mapEmbedUrl}
                              title={L(`خريطة ${displayName}`, `${displayName} map`)}
                              loading="lazy"
                              referrerPolicy="no-referrer-when-downgrade"
                              allowFullScreen
                              className="h-full w-full border-0 pointer-events-none scale-[1.02]"
                            />
                          </div>
                        ) : (
                          <div className="absolute inset-0 z-10 flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#EFEDFF_0%,#F5F3FF_100%)]">
                            <Scissors size={32} className="text-[#6C5CE7]/30" />
                          </div>
                        )}

                        {/* Dynamic Interactive Layer on Hover */}
                        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#171A2B]/75 px-5 text-center text-white opacity-0 backdrop-blur-xs transition-opacity duration-300 group-hover/image:pointer-events-auto group-hover/image:opacity-100 group-focus-within/image:pointer-events-auto group-focus-within/image:opacity-100">
                          {mapLink ? (
                            <a
                              href={mapLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-[#5B4BD6] shadow-lg transition-transform hover:scale-105"
                              aria-label={L(`عرض موقع ${displayName} على الخريطة`, `View ${displayName} on map`)}
                            >
                              <MapPin size={16} />
                              <span>{L("عرض الخريطة", "View map")}</span>
                              <ExternalLink size={13} />
                            </a>
                          ) : (
                            <span className="rounded-full bg-white/20 px-3 py-1 text-[12px] font-semibold">
                              {displayName}
                            </span>
                          )}
                        </div>
                      </div>



                      {/* Card Body */}
                      <div className="flex flex-1 flex-col p-4">
                        {/* Identity Row */}
                        <Link
                          to={`/book/${salon.slug}`}
                          className="flex items-center gap-3 rounded-[8px] outline-none focus-visible:ring-2 focus-visible:ring-[#6C5CE7] focus-visible:ring-offset-2"
                        >
                          {avatarSrc ? (
                            <img
                              src={avatarSrc}
                              alt=""
                              loading="lazy"
                              className="h-14 w-14 shrink-0 rounded-[12px] border border-[#E7E3DD] bg-[#FFFFFF] object-cover"
                            />
                          ) : (
                            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[12px] border border-[#6C5CE7]/20 bg-[#EFEDFF] text-[18px] font-extrabold text-[#5B4BD6]">
                              {initialLetter || <Scissors size={18} />}
                            </span>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="truncate text-[16.5px] font-extrabold leading-snug text-[#171A2B] transition-colors group-hover/card:text-[#5B4BD6]">
                                {displayName}
                              </h3>
                              {reviewCount > 0 ? (
                                <span className="mahjz-tnum inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#E7E3DD] bg-[#FAF8F5] px-2 py-0.5 text-[11.5px] font-extrabold text-[#171A2B]">
                                  <Star
                                    size={12}
                                    className="fill-[#B7791F] text-[#B7791F]"
                                  />
                                  <span>{rating.toFixed(1)}</span>
                                </span>
                              ) : (
                                <span className="inline-flex shrink-0 items-center rounded-[6px] border border-[#E7E3DD] bg-[#FAF8F5] px-2 py-0.5 text-[11px] font-bold text-[#5B4BD6]">
                                  {L("جديد", "New")}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-[#6B6A7A]">
                              {countryLabel ? (
                                <span>{countryLabel}</span>
                              ) : (
                                <span>{L("حجز مباشر عبر محجز", "Direct booking on MAHJZ")}</span>
                              )}
                            </div>
                          </div>
                        </Link>

                        {/* Description (with subtle fallback) */}
                        <p
                          className={cx(
                            "mt-3 line-clamp-2 text-[13.5px] leading-relaxed",
                            description ? "text-[#3A3E56]" : "text-[#6B6A7A]"
                          )}
                        >
                          {description ||
                            L(
                              "صفحة حجز عامة متاحة لاختيار الخدمات والمواعيد المتاحة مباشرة.",
                              "Public booking page available to choose services and open slots directly."
                            )}
                        </p>

                        <p
                          className={cx(
                            "mt-1.5 break-words text-[12.5px] leading-relaxed",
                            resolvedAddress ? "text-[#6B6A7A]" : "text-[#9A98A4]"
                          )}
                        >
                          {resolvedAddress ||
                            L("العنوان غير مضاف بعد", "Address not added yet")}
                        </p>

                        <Link
                          to={`/book/${salon.slug}`}
                          className="mt-3 flex items-center justify-between border-t border-[#E7E3DD] pt-3 text-[13.5px] font-bold text-[#6C5CE7] outline-none transition-colors hover:text-[#4F3FC6] focus-visible:ring-2 focus-visible:ring-[#6C5CE7] focus-visible:ring-offset-2"
                        >
                          <span>{L("فتح صفحة الحجز", "Open booking page")}</span>
                          <ArrowIcon size={15} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-8 rounded-[10px] border border-dashed border-[#E7E3DD] bg-[#FAF8F5] px-6 py-12 text-center">
                <p className="text-[15px] font-bold text-[#3A3E56]">
                  {L(
                    "لا توجد صالونات عامة متاحة حالياً",
                    "No public salons available right now"
                  )}
                </p>
                <p className="mt-1.5 text-[13.5px] text-[#6B6A7A]">
                  {L(
                    "تظهر هنا الأنشطة المعتمدة بعد تفعيل عرضها في الصفحة الرئيسية.",
                    "Approved businesses appear here once enabled for landing display."
                  )}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 6. COMPARISON (Badge only, no main section number) */}
        <section id="comparison" className="scroll-mt-20 mahjz-section-border bg-[#FAF8F5] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
            <div>
              <span className="inline-block rounded-[6px] border border-[#E7E3DD] bg-[#FFFFFF] px-3 py-1 text-[12px] font-extrabold text-[#3A3E56]">
                {L("المقارنة", "Comparison")}
              </span>
              <h2 className="mt-3 text-[28px] font-extrabold leading-[1.18] text-[#171A2B] sm:text-[34px]">
                {L("لماذا ينتقل الصالون إلى محجز؟", "Why salons move to MAHJZ")}
              </h2>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              {/* Traditional */}
              <div className="flex flex-col rounded-[10px] border border-[#E7E3DD] bg-[#FFFFFF] p-6">
                <div className="flex items-center justify-between gap-2 border-b border-[#E7E3DD] pb-4">
                  <h3 className="text-[18px] font-extrabold text-[#171A2B]">
                    {L("الطريقة التقليدية", "Traditional way")}
                  </h3>
                  <span className="rounded-[6px] bg-[#fbeae8] px-2.5 py-1 text-[11.5px] font-bold text-[#b3261e]">
                    {L("يدوي", "Manual")}
                  </span>
                </div>
                <ul className="mt-5 space-y-3.5 text-[14px] text-[#3A3E56]">
                  <li className="flex items-start gap-2.5">
                    <X size={16} className="mt-1 shrink-0 text-[#b3261e]" />
                    <span>
                      {L(
                        "ردود متكررة عبر واتساب على نفس الأسئلة حول الأوقات المتاحة",
                        "Repetitive WhatsApp replies to the same questions about open slots"
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <X size={16} className="mt-1 shrink-0 text-[#b3261e]" />
                    <span>
                      {L(
                        "تأكيد يدوي لكل موعد واحتمال نسيان أو تداخل في الأوقات",
                        "Manual confirmation for every appointment with risk of overlap"
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <X size={16} className="mt-1 shrink-0 text-[#b3261e]" />
                    <span>
                      {L(
                        "صعوبة توزيع العاملات ومتابعة جدول كل موظفة بدقة",
                        "Difficulty distributing staff and tracking each worker's schedule"
                      )}
                    </span>
                  </li>
                </ul>
              </div>

              {/* MAHJZ */}
              <div className="flex flex-col rounded-[10px] border-2 border-[#6C5CE7] bg-[#FFFFFF] p-6">
                <div className="flex items-center justify-between gap-2 border-b border-[#E7E3DD] pb-4">
                  <h3 className="text-[18px] font-extrabold text-[#171A2B]">
                    {L("محجز", "MAHJZ")}
                  </h3>
                  <span className="rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[11.5px] font-bold text-[#5B4BD6]">
                    {L("منظّم وآلي", "Structured")}
                  </span>
                </div>
                <ul className="mt-5 space-y-3.5 text-[14px] text-[#171A2B]">
                  <li className="flex items-start gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-[#1f7a5c]" />
                    <span>
                      {L(
                        "حجز ذاتي عبر رابط عام يعرض الخدمات والأوقات الفارغة تلقائياً",
                        "Self-service booking via a public link showing services and open slots"
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-[#1f7a5c]" />
                    <span>
                      {L(
                        "منع التداخل تلقائياً وتنظيم فترات الراحة والإجازات",
                        "Automatic double-booking prevention with breaks and holiday rules"
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check size={16} className="mt-1 shrink-0 text-[#1f7a5c]" />
                    <span>
                      {L(
                        "وصول مباشر إلى المواعيد وجدول الفريق وتقارير الأداء",
                        "Direct access to appointments, team schedule, and reports"
                      )}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className="mt-5 rounded-[8px] border border-[#1f7a5c]/25 bg-[#e7f4ee] px-5 py-4 text-[13.5px] font-medium text-[#1f7a5c]">
              {L(
                "ملاحظة: الواتساب لا يزال متاحاً للتواصل والتأكيد والدعم، بينما ينظّم محجز الحجز ويقلل الرسائل اليدوية المتكررة.",
                "Note: WhatsApp remains available for communication, confirmation, and support — MAHJZ organizes booking and reduces repetitive manual messages."
              )}
            </div>
          </div>
        </section>

        {/* 7. WORKFLOW (03) */}
        <section id="workflow" className="scroll-mt-20 mahjz-section-border bg-[#FFFFFF] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
            <span className="mahjz-tnum inline-block rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[12px] font-extrabold text-[#6C5CE7]">
              03
            </span>
            <h2 className="mt-3 text-[28px] font-extrabold leading-[1.18] text-[#171A2B] sm:text-[34px]">
              {L("سير العمل في 4 خطوات", "Workflow in 4 steps")}
            </h2>

            <ol className="mt-8 grid overflow-hidden rounded-[10px] border border-[#E7E3DD] bg-[#FAF8F5] divide-y divide-[#E7E3DD] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
              {workflowSteps.map((step, idx) => (
                <li
                  key={step.num}
                  className={cx(
                    "p-6 transition-colors hover:bg-[#EFEDFF]/45",
                    idx > 0 && "lg:border-s lg:border-[#E7E3DD]",
                    idx % 2 === 1 && "sm:border-s sm:border-[#E7E3DD] lg:border-s",
                    idx >= 2 && "sm:border-t sm:border-[#E7E3DD] lg:border-t-0"
                  )}
                >
                  <span className="mahjz-tnum inline-flex h-7 items-center rounded-[6px] bg-[#EFEDFF] px-2.5 text-[12px] font-extrabold text-[#6C5CE7]">
                    {step.num}
                  </span>
                  <h3 className="mt-3 text-[16.5px] font-extrabold text-[#171A2B]">
                    {L(step.titleAr, step.titleEn)}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#3A3E56]">
                    {L(step.descAr, step.descEn)}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 8. PRICING & TRIAL (04) */}
        <section id="pricing" className="scroll-mt-20 mahjz-section-border bg-[#FAF8F5] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
            <span className="mahjz-tnum inline-block rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[12px] font-extrabold text-[#6C5CE7]">
              04
            </span>
            <h2 className="mt-3 text-[28px] font-extrabold leading-[1.18] text-[#171A2B] sm:text-[34px]">
              {L("التجربة والاشتراك", "Trial & pricing")}
            </h2>
            <p className="mt-2 max-w-[56ch] text-[14.5px] text-[#3A3E56]">
              {L(
                "ابدأ بفترة تجربة مجانية لمدة 30 يوماً عند إنشاء حسابك، واختر الخطة المناسبة عند التفعيل.",
                "Start with a 30-day free trial upon creating your account, and choose the plan that fits your business."
              )}
            </p>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {/* Trial */}
              <div className="flex flex-col rounded-[10px] border border-[#E7E3DD] bg-[#FFFFFF] p-6">
                <span className="inline-block w-fit rounded-[6px] border border-[#E7E3DD] bg-[#FAF8F5] px-2.5 py-1 text-[11.5px] font-bold text-[#3A3E56]">
                  {L("عند التسجيل", "Included on signup")}
                </span>
                <h3 className="mt-4 text-[18px] font-extrabold text-[#171A2B]">
                  {L("فترة التجربة", "Free Trial")}
                </h3>
                <div className="mahjz-tnum mt-2 flex items-baseline gap-1.5">
                  <span className="text-[32px] font-extrabold text-[#171A2B]">
                    {L("30 يوماً", "30 days")}
                  </span>
                  <span className="text-[13px] font-semibold text-[#6B6A7A]">
                    {L("مجاناً", "free")}
                  </span>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-[#3A3E56]">
                  {L(
                    "أنشئ نشاطك وأضف الخدمات والفريق وجرّب صفحة الحجز العامة كاملة لمدة 30 يوماً.",
                    "Create your business, add services and staff, and test your public booking link for 30 days."
                  )}
                </p>
                {APP_CONFIG.ALLOW_SIGNUP && (
                  <Link
                    to="/signup"
                    className="mahjz-btn-outline mt-auto pt-0 h-11 text-[13.5px]"
                    style={{ marginTop: "1.5rem" }}
                  >
                    {L("ابدأ التجربة المجانية", "Start free trial")}
                  </Link>
                )}
              </div>

              {/* Monthly */}
              <div className="flex flex-col rounded-[10px] border-2 border-[#6C5CE7] bg-[#FFFFFF] p-6">
                <span className="inline-block w-fit rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[11.5px] font-bold text-[#5B4BD6]">
                  {L("الاشتراك الشهري", "Monthly")}
                </span>
                <h3 className="mt-4 text-[18px] font-extrabold text-[#171A2B]">
                  {L("الباقة الشهرية", "Monthly plan")}
                </h3>
                <div className="mahjz-tnum mt-2 flex items-baseline gap-1.5">
                  <span className="text-[32px] font-extrabold text-[#6C5CE7]">
                    99
                  </span>
                  <span className="text-[14px] font-bold text-[#171A2B]">
                    {L("ريال / شهرياً", "SAR / month")}
                  </span>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-[#3A3E56]">
                  {L(
                    "وصول كامل لصفحة الحجز العامة، إدارة المواعيد والفريق، العروض والباقات، والتقارير.",
                    "Full access to public booking, appointment & team management, offers, packages, and reports."
                  )}
                </p>
                {APP_CONFIG.ALLOW_SIGNUP && (
                  <Link
                    to="/signup"
                    className="mahjz-btn-primary mt-6 h-11 text-[13.5px]"
                  >
                    {L("أنشئ نشاطك الآن", "Create business")}
                    <ArrowIcon size={15} />
                  </Link>
                )}
              </div>

              {/* Yearly */}
              <div className="flex flex-col rounded-[10px] border border-[#E7E3DD] bg-[#FFFFFF] p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-block rounded-[6px] border border-[#E7E3DD] bg-[#FAF8F5] px-2.5 py-1 text-[11.5px] font-bold text-[#3A3E56]">
                    {L("الاشتراك السنوي", "Yearly")}
                  </span>
                  <span className="inline-block rounded-[6px] bg-[#e7f4ee] px-2.5 py-1 text-[11.5px] font-bold text-[#1f7a5c]">
                    {L("توفير شهرين", "Save 2 months")}
                  </span>
                </div>
                <h3 className="mt-4 text-[18px] font-extrabold text-[#171A2B]">
                  {L("الباقة السنوية", "Yearly plan")}
                </h3>
                <div className="mahjz-tnum mt-2 flex items-baseline gap-1.5">
                  <span className="text-[32px] font-extrabold text-[#171A2B]">
                    990
                  </span>
                  <span className="text-[14px] font-bold text-[#171A2B]">
                    {L("ريال / سنوياً", "SAR / year")}
                  </span>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-[#3A3E56]">
                  {L(
                    "جميع مزايا الباقة الشهرية باشتراك سنوي واحد أوفر على الصالون.",
                    "All monthly plan features in a single annual subscription with 2 months saved."
                  )}
                </p>
                {APP_CONFIG.ALLOW_SIGNUP && (
                  <Link
                    to="/signup"
                    className="mahjz-btn-ink mt-6 h-11 text-[13.5px]"
                  >
                    {L("ابدأ بالباقة السنوية", "Start with yearly")}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 9. FAQ (05) */}
        <section id="faq" className="scroll-mt-20 mahjz-section-border bg-[#FFFFFF] py-16 lg:py-20">
          <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <span className="mahjz-tnum inline-block rounded-[6px] bg-[#EFEDFF] px-2.5 py-1 text-[12px] font-extrabold text-[#6C5CE7]">
                  05
                </span>
                <h2 className="mt-3 text-[28px] font-extrabold leading-[1.18] text-[#171A2B] sm:text-[34px]">
                  {L("الأسئلة الشائعة", "Frequently asked questions")}
                </h2>
              </div>

              <div className="lg:col-span-8 space-y-3">
                {faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={faq.qEn}
                      className="mahjz-faq-card"
                      data-open={isOpen ? "true" : "false"}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-[15.5px] font-bold text-[#171A2B] cursor-pointer"
                      >
                        <span>{L(faq.qAr, faq.qEn)}</span>
                        <ChevronDown
                          size={18}
                          className={cx(
                            "shrink-0 text-[#6B6A7A] transition-transform duration-200",
                            isOpen && "rotate-180 text-[#6C5CE7]"
                          )}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-[#E7E3DD] px-5 py-4 text-[14px] leading-relaxed text-[#3A3E56]">
                          {L(faq.aAr, faq.aEn)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 10. CLOSING CTA */}
        <section className="bg-[#171A2B] py-14 text-[#FAF8F5]">
          <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-5 lg:flex-row lg:items-center lg:px-8">
            <div>
              <h2 className="text-[26px] font-extrabold leading-tight sm:text-[32px]">
                {L(
                  "جاهز لتنظيم حجوزات نشاطك؟",
                  "Ready to organize your business bookings?"
                )}
              </h2>
              <p className="mt-2 text-[14.5px] text-[#FAF8F5]/75">
                {L(
                  "أنشئ حسابك وابدأ فترة التجربة المجانية لمدة 30 يوماً.",
                  "Create your account and start your 30-day free trial."
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {APP_CONFIG.ALLOW_SIGNUP && (
                <Link to="/signup" className="mahjz-btn-primary h-11 px-6 text-[14px]">
                  {L("أنشئ نشاطك", "Create business")}
                  <ArrowIcon size={16} />
                </Link>
              )}
              <Link
                to="/login"
                className="inline-flex h-11 items-center justify-center rounded-[8px] border border-[#FAF8F5]/25 px-5 text-[14px] font-bold text-[#FAF8F5] hover:bg-[#FAF8F5]/10 transition-colors"
              >
                {L("تسجيل الدخول", "Sign in")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-[#E7E3DD] bg-[#FAF8F5] py-12">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <Link to="/" className="inline-flex items-center gap-3" aria-label="محجز MAHJZ">
                <img
                  src="/images/logo-trimmed.png"
                  alt="محجز MAHJZ"
                  className="h-[34px] w-auto object-contain"
                />
                <span className="text-[16px] font-extrabold text-[#171A2B]">
                  محجز MAHJZ
                </span>
              </Link>
              <p className="mt-3 max-w-[42ch] text-[13.5px] leading-relaxed text-[#6B6A7A]">
                {L(
                  "منصة حجز وإدارة مواعيد للصالونات ومراكز التجميل: صفحة حجز عامة باسم نشاطك، وجدول يومي منظم للفريق.",
                  "Booking and appointment management platform for salons and beauty centers: a public booking page in your name and a structured daily team schedule."
                )}
              </p>
            </div>

            <div>
              <h4 className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#171A2B]">
                {L("المنتج", "Product")}
              </h4>
              <ul className="mt-3 space-y-2.5 text-[13.5px] font-semibold text-[#3A3E56]">
                <li>
                  <a href="#features" className="hover:text-[#171A2B]">
                    {L("المزايا", "Features")}
                  </a>
                </li>
                <li>
                  <a href="#workflow" className="hover:text-[#171A2B]">
                    {L("سير العمل", "Workflow")}
                  </a>
                </li>
                <li>
                  <a href="#pricing" className="hover:text-[#171A2B]">
                    {L("السعر", "Pricing")}
                  </a>
                </li>
                <li>
                  <a href="#faq" className="hover:text-[#171A2B]">
                    {L("الأسئلة الشائعة", "FAQ")}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-[12.5px] font-extrabold uppercase tracking-wider text-[#171A2B]">
                {L("قانوني والدعم", "Legal & Support")}
              </h4>
              <ul className="mt-3 space-y-2.5 text-[13.5px] font-semibold text-[#3A3E56]">
                <li>
                  <Link to="/privacy" className="hover:text-[#171A2B]">
                    {L("سياسة الخصوصية", "Privacy Policy")}
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#171A2B]">
                    {L("شروط الخدمة", "Terms of Service")}
                  </Link>
                </li>
                <li>
                  <a
                    href={WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#1f7a5c] hover:underline"
                  >
                    <MessageCircle size={15} />
                    <span>{L("دعم واتساب", "WhatsApp Support")}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#E7E3DD] pt-6 sm:flex-row sm:items-center">
            <p className="mahjz-tnum text-[12.5px] text-[#6B6A7A]">
              © {new Date().getFullYear()} محجز MAHJZ
            </p>
            <p className="text-[12.5px] text-[#6B6A7A]">
              {L("العربية (RTL) · English (LTR)", "Arabic (RTL) · English (LTR)")}
            </p>
          </div>
        </div>
      </footer>

      {/* 11. FIXED WHATSAPP BUTTON */}
      <a
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mahjz-wa-float"
        aria-label={L("تواصل عبر واتساب", "Contact via WhatsApp")}
      >
        <MessageCircle size={18} />
        <span>{L("واتساب", "WhatsApp")}</span>
      </a>
    </div>
  );
};

export default MainPage;
