import React, { useState, useEffect } from "react";
import "./test.css";
import { Link } from "react-router-dom";
import { 
  HiArrowLeft,
  HiArrowRight,
  HiCheckCircle, 
  HiChevronDown, 
  HiOutlineCalendar, 
  HiOutlineUserGroup, 
  HiOutlineBell, 
  HiOutlineChartBar,
  HiOutlineClock,
  HiOutlineCurrencyDollar,
  HiPlay,
  HiX,
  HiMenu
} from "react-icons/hi";
import { MdOutlineDashboard } from "react-icons/md";
import { FaWhatsapp, FaRegSadTear, FaRegCalendarTimes, FaRegComments, FaRegClock } from "react-icons/fa";
import { useTranslation } from "react-i18next";
import { APP_CONFIG } from "../config";

// --- Constants ---
const WHATSAPP_NUMBER = "213671704995";
const WEBSITE_URL = "https://bookingsystem.nexustec.xyz";
const PRICE_ORIGINAL = "199";
const PRICE_CURRENT = "110";
const TRIAL_DAYS = "4";
const MAX_EARLY_ADOPTERS = "20";

// --- Translations ---
const CONTENT = {
  ar: {
    navFeatures: "المميزات",
    navHow: "كيف يعمل",
    navPricing: "عرض الإطلاق",
    login: "تسجيل الدخول",
    signup: "إنشاء حساب",
    contact: "تواصل معنا",
    startFree: "ابدأ تجربتك المجانية",
    privacy: "سياسة الخصوصية",
    terms: "شروط الخدمة",
    badge: "🎉 عرض الإطلاق - لأول 20 نشاط فقط",
    heroTitle1: "وداعاً للخبطة",
    heroTitle2: "المواعيد",
    heroSub: "نظام حجز مواعيد ذكي يخلي زبائنك يحجزون بأنفسهم خلال ثواني، وجدولك ينظم نفسه تلقائياً. مصمم خصيصاً للصالونات والعيادات في الخليج.",
    seeHow: "شاهد كيف يعمل",
    trialNote: "*4 أيام مجاناً • بدون بطاقة ائتمانية",
    mockToday: "مواعيد اليوم",
    mockActive: "نشط",
    mockAppt1: "قص شعر + سيشوار",
    mockAppt1Time: "10:30 ص",
    mockAppt2: "تنظيف بشرة",
    mockAppt2Time: "11:15 ص",
    mockNewAppt: "حجز جديد مؤكد!",
    mockPaid: "تم الدفع بنجاح",
    mockRev: "أرباح اليوم",
    mockRevInc: "▲ +15% عن الأمس",
    socialProof: "ينظم مواعيد صالونات وعيادات احترافية في الخليج",
    problemTitle1: "هل هذا يصف",
    problemTitle2: "شغلتك يومياً؟",
    prob1: "رسائل واتساب لا تنتهي للرد على الاستفسارات",
    prob2: "مواعيد ضايعة بسبب النسيان وعدم التأكيد",
    prob3: "جدول ملخبط وتداخل في المواعيد يحرجك مع زبائنك",
    prob4: "وقت ضايع بالرد اليدوي بدلاً من التركيز على عملك",
    solTitle1: "Nexus Book",
    solTitle2: "يحل كل هذا",
    solSub: "صممنا النظام ليكون المساعد الشخصي الذي لا ينام، ليرتب مواعيدك ويزيد أرباحك.",
    feat1Title: "حجز ذاتي 24/7",
    feat1Desc: "يخلي الزبون يحجز بنفسه أونلاين خلال ثواني بدون تدخل منك.",
    feat2Title: "تنظيم ذكي للوقت",
    feat2Desc: "ينظم المواعيد حسب مدة كل خدمة تلقائياً ويمنع التداخل.",
    feat3Title: "إدارة الموظفين",
    feat3Desc: "إدارة عدد الكراسي أو الموظفين المتاحين في نفس الوقت.",
    feat4Title: "تنبيهات تلقائية",
    feat4Desc: "رسائل تذكير للزبائن قبل الموعد لتقليل الـ No-shows.",
    feat5Title: "دعم العملات الخليجية",
    feat5Desc: "يدعم الريال، الدرهم، والدينار بشكل كامل.",
    feat6Title: "تقارير شاملة",
    feat6Desc: "لوحة تحكم ذكية مع تقارير أرباح وإحصائيات مفصلة.",
    howTitle: "كيف يعمل النظام؟",
    howSub: "3 خطوات بسيطة تفصلك عن الراحة التامة.",
    how1Title: "أنشئ حسابك بدقيقتين",
    how1Desc: "سجل بيانات نشاطك، أضف شعارك، وحدد أوقات العمل.",
    how2Title: "أضف خدماتك وموظفيك",
    how2Desc: "حدد الخدمات التي تقدمها، مدتها، أسعارها.",
    how3Title: "شارك رابط حجزك",
    how3Desc: "انشر الرابط في بايو الانستقرام أو الواتساب.",
    priceTitle1: "سعر بسيط.",
    priceTitle2: "قيمة لا تقاس.",
    priceSub: "باقة واحدة متكاملة، بدون تعقيدات أو رسوم مخفية.",
    priceBadge: `عرض الإطلاق - ثابت مدى الحياة لأول ${MAX_EARLY_ADOPTERS} نشاط`,
    pricePlan: "الباقة الاحترافية",
    priceMonth: "ريال / شهرياً",
    priceFeat1: "موقع حجز خاص بنشاطك",
    priceFeat2: "عدد غير محدود من المواعيد والزبائن",
    priceFeat3: "عدد غير محدود من الموظفين والخدمات",
    priceFeat4: "لوحة تحكم وتقارير مالية",
    priceFeat5: "تنبيهات تلقائية للزبائن",
    priceFeat6: "دعم فني على مدار الساعة",
    priceBtn: "ابدأ 4 أيام مجاناً",
    priceCancel: "بدون بطاقة ائتمانية • إلغاء في أي وقت",
    faqTitle: "الأسئلة الشائعة",
    faq1q: "هل أحتاج بطاقة ائتمانية للتجربة؟",
    faq1a: "لا، يمكنك البدء وتجربة النظام مجاناً بدون تفاصيل دفع.",
    faq2q: "هل يدعم النظام اللغة العربية؟",
    faq2a: "نعم! النظام يدعم العربية والانجليزية بنسبة 100%.",
    faq3q: "هل يدعم التاريخ الهجري؟",
    faq3a: "نعم، النظام يوفر دعماً كاملاً للتاريخ الهجري.",
    faq4q: "كم عدد الخدمات المسموح به؟",
    faq4a: "غير محدود! إضافة أي عدد من الخدمات دون رسوم.",
    faq5q: "هل يمكنني إلغاء اشتراكي؟",
    faq5a: "بالتأكيد، يمكنك الإلغاء في أي لحظة.",
    faq6q: "كيف يصل التذكير للزبون؟",
    faq6a: "عبر رسائل الواتساب والـ SMS التلقائية.",
    ctaTitle: "جاهز تريح نفسك من لخبطة المواعيد؟",
    ctaBtn: "ابدأ تجربتك المجانية الآن",
    footerRights: "جميع الحقوق محفوظة."
  },
  en: {
    navFeatures: "Features",
    navHow: "How it Works",
    navPricing: "Pricing",
    login: "Log In",
    signup: "Sign Up",
    contact: "Contact Us",
    startFree: "Start Free Trial",
    privacy: "Privacy Policy",
    terms: "Terms of Service",
    badge: `🎉 Launch Offer - First ${MAX_EARLY_ADOPTERS} Businesses`,
    heroTitle1: "Say Goodbye to",
    heroTitle2: "Booking Chaos",
    heroSub: "A smart booking system that lets clients book themselves in seconds, while your schedule organizes itself. Designed for salons & clinics.",
    seeHow: "See How it Works",
    trialNote: `*${TRIAL_DAYS} Days Free • No Credit Card Required`,
    mockToday: "Today's Appts",
    mockActive: "Active",
    mockAppt1: "Haircut + Blowdry",
    mockAppt1Time: "10:30 AM",
    mockAppt2: "Facial Treatment",
    mockAppt2Time: "11:15 AM",
    mockNewAppt: "New Booking Confirmed!",
    mockPaid: "Payment Successful",
    mockRev: "Today's Revenue",
    mockRevInc: "▲ +15% vs yesterday",
    socialProof: "Trusted by professional salons and clinics across the Gulf",
    problemTitle1: "Does this describe your",
    problemTitle2: "daily routine?",
    prob1: "Endless WhatsApp messages answering booking inquiries",
    prob2: "Lost appointments due to forgetting or no-shows",
    prob3: "Messy schedules and embarrassing double-bookings",
    prob4: "Wasted time replying manually instead of working",
    solTitle1: "Nexus Book",
    solTitle2: "Solves It All",
    solSub: "Built to be your 24/7 personal assistant, organizing your schedule and boosting your revenue.",
    feat1Title: "24/7 Self Booking",
    feat1Desc: "Clients can book online in seconds without any intervention.",
    feat2Title: "Smart Scheduling",
    feat2Desc: "Automatically organizes appointments based on service duration.",
    feat3Title: "Staff Management",
    feat3Desc: "Manage available chairs and staff members simultaneously.",
    feat4Title: "Automated Reminders",
    feat4Desc: "Send automated reminders to clients to reduce no-shows.",
    feat5Title: "Multi-Currency",
    feat5Desc: "Full support for SAR, AED, and KWD.",
    feat6Title: "Comprehensive Reports",
    feat6Desc: "Smart dashboard with detailed financial reports and stats.",
    howTitle: "How Does It Work?",
    howSub: "3 simple steps to total peace of mind.",
    how1Title: "Create Account",
    how1Desc: "Register your business, add your logo and working hours.",
    how2Title: "Add Services",
    how2Desc: "Set your services, durations, prices, and staff members.",
    how3Title: "Share Your Link",
    how3Desc: "Put your link in your Instagram bio and let clients book.",
    priceTitle1: "Simple Price.",
    priceTitle2: "Infinite Value.",
    priceSub: "One complete plan, no hidden fees or complications.",
    priceBadge: `Launch Offer - Lifetime price for first ${MAX_EARLY_ADOPTERS} businesses`,
    pricePlan: "Professional Plan",
    priceMonth: "SAR / Month",
    priceFeat1: "Your own booking website",
    priceFeat2: "Unlimited appointments & clients",
    priceFeat3: "Unlimited staff & services",
    priceFeat4: "Dashboard & financial reports",
    priceFeat5: "Automated client reminders",
    priceFeat6: "24/7 Premium Support",
    priceBtn: `Start ${TRIAL_DAYS} Days Free`,
    priceCancel: "No credit card required • Cancel anytime",
    faqTitle: "Frequently Asked Questions",
    faq1q: "Do I need a credit card to try?",
    faq1a: "No, you can start your free trial without any payment details.",
    faq2q: "Does it support both languages?",
    faq2a: "Yes! Full support for English and Arabic (RTL).",
    faq3q: "Is Hijri calendar supported?",
    faq3a: "Yes, full support for Hijri dates alongside Gregorian.",
    faq4q: "How many services can I add?",
    faq4a: "Unlimited! Add as many services as you need for free.",
    faq5q: "Can I cancel my subscription?",
    faq5a: "Absolutely, there are no contracts and you can cancel anytime.",
    faq6q: "How are clients reminded?",
    faq6a: "Through automated WhatsApp and SMS messages.",
    ctaTitle: "Ready to end the booking chaos?",
    ctaBtn: "Start Your Free Trial Now",
    footerRights: "All rights reserved."
  }
};

const MainPage = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const { i18n } = useTranslation();

  const isEn = i18n.language?.startsWith('en');
  const t = CONTENT[isEn ? 'en' : 'ar'];

  const toggleLanguage = () => {
    i18n.changeLanguage(isEn ? "ar" : "en");
  };

  const whatsappLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hello, I would like to try Nexus Book!")}`;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const PROBLEMS = [
    { icon: <FaWhatsapp size={24} />, text: t.prob1 },
    { icon: <FaRegCalendarTimes size={24} />, text: t.prob2 },
    { icon: <FaRegComments size={24} />, text: t.prob3 },
    { icon: <FaRegClock size={24} />, text: t.prob4 }
  ];

  const FEATURES = [
    { icon: <HiOutlineCalendar size={28} />, title: t.feat1Title, desc: t.feat1Desc },
    { icon: <HiOutlineClock size={28} />, title: t.feat2Title, desc: t.feat2Desc },
    { icon: <HiOutlineUserGroup size={28} />, title: t.feat3Title, desc: t.feat3Desc },
    { icon: <HiOutlineBell size={28} />, title: t.feat4Title, desc: t.feat4Desc },
    { icon: <HiOutlineCurrencyDollar size={28} />, title: t.feat5Title, desc: t.feat5Desc },
    { icon: <HiOutlineChartBar size={28} />, title: t.feat6Title, desc: t.feat6Desc }
  ];

  const FAQS = [
    { q: t.faq1q, a: t.faq1a },
    { q: t.faq2q, a: t.faq2a },
    { q: t.faq3q, a: t.faq3a },
    { q: t.faq4q, a: t.faq4a },
    { q: t.faq5q, a: t.faq5a },
    { q: t.faq6q, a: t.faq6a }
  ];

  const ArrowIcon = isEn ? HiArrowRight : HiArrowLeft;

  return (
    <div className={`min-h-screen bg-[#f8fafc] text-[#0f172a] ${isEn ? "font-['Plus_Jakarta_Sans']" : "font-['Tajawal']"} overflow-x-hidden selection:bg-blue-200 selection:text-blue-900`} dir={isEn ? "ltr" : "rtl"}>
      
      {/* Light Background & Particles */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="mesh-bg-light"></div>
        <div className="particles-light">
          {[...Array(15)].map((_, i) => (
            <div 
              key={i} 
              className="particle-light" 
              style={{ 
                left: `${Math.random() * 100}%`, 
                animationDuration: `${15 + Math.random() * 20}s`,
                animationDelay: `${Math.random() * 5}s`
              }} 
            />
          ))}
        </div>
      </div>

      {/* --- Navbar --- */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? 'bg-white/80 backdrop-blur-xl border-b border-slate-200 py-3 shadow-sm' : 'bg-transparent py-5'} px-6 md:px-12`}>
        <div className="max-w-7xl mx-auto flex justify-between items-center relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-[0_0_15px_rgba(37,99,235,0.3)]">
              <MdOutlineDashboard size={24} />
            </div>
            <span className="text-2xl font-black tracking-tight text-slate-900">Nexus <span className="text-blue-600">Book</span></span>
          </div>

          <div className="hidden md:flex gap-8 font-bold text-slate-500">
            <a href="#features" className="hover:text-blue-600 transition-colors">{t.navFeatures}</a>
            <a href="#demo" className="hover:text-blue-600 transition-colors">{t.navHow}</a>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">{t.navPricing}</a>
          </div>

          <div className="hidden md:flex items-center gap-4">
            <button
              onClick={toggleLanguage}
              className="text-sm font-bold text-slate-600 hover:text-blue-600 transition-colors bg-white/50 px-4 py-2 rounded-full border border-slate-200 hover:bg-white shadow-sm"
            >
              {isEn ? "العربية" : "English"}
            </button>
            <Link to="/login" className="text-sm font-bold text-slate-600 hover:text-blue-600 transition-colors">
              {t.login}
            </Link>
            {APP_CONFIG.ALLOW_SIGNUP ? (
              <Link to="/signup" className="shimmer-effect bg-blue-600 text-white px-6 py-2.5 rounded-full text-sm font-bold hover:bg-blue-700 glow-box-light shadow-md transition-all">
                {t.signup}
              </Link>
            ) : (
              <span className="bg-slate-200 text-slate-500 px-6 py-2.5 rounded-full text-sm font-bold cursor-not-allowed border border-slate-300">
                {isEn ? "Sign Up (Soon)" : "إنشاء حساب (قريباً)"}
              </span>
            )}
          </div>

          <button className="md:hidden text-2xl text-slate-700 p-2" onClick={() => setIsMenuOpen(!isMenuOpen)}>
            {isMenuOpen ? <HiX /> : <HiMenu />}
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        {isMenuOpen && (
          <div className="absolute top-full left-0 right-0 bg-white/95 backdrop-blur-2xl border-b border-slate-200 p-6 flex flex-col gap-6 md:hidden shadow-xl">
            <div className="flex flex-col gap-5 font-bold text-slate-600 text-lg">
              <a href="#features" onClick={() => setIsMenuOpen(false)}>{t.navFeatures}</a>
              <a href="#demo" onClick={() => setIsMenuOpen(false)}>{t.navHow}</a>
              <a href="#pricing" onClick={() => setIsMenuOpen(false)}>{t.navPricing}</a>
              <button onClick={() => { toggleLanguage(); setIsMenuOpen(false); }} className="text-start text-blue-600">
                {isEn ? "Switch to Arabic" : "التبديل للإنجليزية"}
              </button>
            </div>
            <div className="h-px bg-slate-200" />
            <div className="flex flex-col gap-4">
              <Link to="/login" className="text-center py-3 font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl" onClick={() => setIsMenuOpen(false)}>
                {t.login}
              </Link>
              {APP_CONFIG.ALLOW_SIGNUP ? (
                <Link to="/signup" className="bg-blue-600 text-white py-4 rounded-xl text-center font-bold" onClick={() => setIsMenuOpen(false)}>
                  {t.signup}
                </Link>
              ) : (
                <span className="bg-slate-200 text-slate-500 py-4 rounded-xl text-center font-bold border border-slate-300 cursor-not-allowed">
                  {isEn ? "Sign Up (Soon)" : "إنشاء حساب (قريباً)"}
                </span>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* --- 1. Hero Section --- */}
      <section className="relative pt-40 pb-20 px-6 min-h-[90vh] flex items-center z-10">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          
          <div className={`z-10 ${isEn ? "text-left" : "text-right"}`}>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-sm font-bold mb-6">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
              </span>
              {t.badge}
            </div>
            
            <h1 className="text-5xl sm:text-6xl md:text-7xl font-black leading-[1.2] mb-6 text-slate-900">
              {t.heroTitle1} <br />
              <span className="text-gradient-blue">{t.heroTitle2}</span>
            </h1>
            
            <p className="text-xl text-slate-600 leading-relaxed mb-10 max-w-lg font-medium">
              {t.heroSub}
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <a href={whatsappLink} target="_blank" rel="noreferrer" className="shimmer-effect bg-blue-600 text-white px-8 py-4 rounded-xl text-lg font-bold flex items-center justify-center gap-3 hover:scale-105 transition-all glow-box-light shadow-lg">
                {t.startFree}
                <ArrowIcon size={20} />
              </a>
              <a href="#demo" className="glass-panel-light text-slate-800 px-8 py-4 rounded-xl text-lg font-bold flex items-center justify-center gap-3 hover:bg-white transition-all">
                <HiPlay size={20} className="text-blue-600" />
                {t.seeHow}
              </a>
            </div>
            <p className="mt-4 text-sm text-slate-500 font-medium">{t.trialNote}</p>
          </div>

          <div className="relative h-[500px] w-full hidden lg:block perspective-1000">
            {/* Animated Floating UI Elements */}
            
            {/* Main Calendar Card */}
            <div className="absolute top-10 left-20 w-80 bg-white p-6 rounded-2xl float-1 z-20 border border-slate-200 shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <span className="font-bold text-lg text-slate-900">{t.mockToday}</span>
                <span className="text-blue-600 bg-blue-50 px-3 py-1 rounded-full text-xs font-bold border border-blue-100">{t.mockActive}</span>
              </div>
              <div className="space-y-3">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-sm text-slate-800">{t.mockAppt1}</div>
                    <div className="text-xs text-slate-500">أحمد محمد</div>
                  </div>
                  <div className="text-blue-600 text-sm font-bold">{t.mockAppt1Time}</div>
                </div>
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="font-bold text-sm text-slate-800">{t.mockAppt2}</div>
                    <div className="text-xs text-slate-500">سارة خالد</div>
                  </div>
                  <div className="text-blue-600 text-sm font-bold">{t.mockAppt2Time}</div>
                </div>
              </div>
            </div>

            {/* Notification Badge */}
            <div className="absolute top-40 -right-10 w-64 bg-white p-4 rounded-xl float-2 z-30 flex items-center gap-4 border border-slate-200 border-l-4 border-l-blue-500 shadow-xl">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <HiCheckCircle size={24} />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900">{t.mockNewAppt}</div>
                <div className="text-xs text-slate-500">{t.mockPaid}</div>
              </div>
            </div>

            {/* Revenue Card */}
            <div className="absolute bottom-20 left-10 w-60 bg-white p-5 rounded-2xl float-3 z-10 border border-slate-200 shadow-2xl">
              <div className="text-xs text-slate-500 mb-1">{t.mockRev}</div>
              <div className="text-3xl font-black text-slate-900 mb-2">2,450 <span className="text-sm text-blue-600">{isEn ? 'SAR' : 'ريال'}</span></div>
              <div className="text-xs text-emerald-600 flex items-center gap-1 font-bold">
                {t.mockRevInc}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- 2. Social Proof --- */}
      <section className="py-10 border-y border-slate-200 bg-white/50 relative z-10">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-slate-500 font-bold mb-6">{t.socialProof}</p>
          <div className="flex justify-center items-center gap-8 md:gap-16 flex-wrap opacity-60 text-slate-800">
            <span className="text-xl font-bold tracking-widest uppercase">Glow Clinic</span>
            <span className="text-xl font-black tracking-tighter uppercase">The Salon</span>
            <span className="text-xl font-bold italic uppercase">Beauty Hub</span>
            <span className="text-xl font-serif tracking-widest uppercase">Elegance</span>
          </div>
        </div>
      </section>

      {/* --- 3. Problem Section --- */}
      <section className="py-24 px-6 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-black mb-6 text-slate-900">
              {t.problemTitle1} <span className="text-red-500">{t.problemTitle2}</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PROBLEMS.map((prob, i) => (
              <div key={i} className="glass-panel-light p-8 rounded-2xl problem-card group text-center md:text-start cursor-default bg-white shadow-sm border border-slate-200 hover:border-emerald-200 hover:shadow-md">
                <div className="icon-wrapper w-16 h-16 rounded-2xl flex items-center justify-center mb-6 mx-auto md:mx-0">
                  {prob.icon}
                </div>
                <p className="text-lg font-bold text-slate-700 group-hover:text-slate-900 transition-colors">{prob.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- 4. Solution Section --- */}
      <section id="features" className="py-24 px-6 relative z-10 bg-gradient-to-b from-transparent to-blue-50/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-black mb-6 text-slate-900"><span className="text-gradient-blue">{t.solTitle1}</span> {t.solTitle2}</h2>
            <p className="text-slate-600 font-medium text-lg max-w-2xl mx-auto">{t.solSub}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feat, i) => (
              <div key={i} className="glass-panel-light bg-white p-8 rounded-2xl transition-all group border border-slate-200 hover:border-blue-300 shadow-sm hover:shadow-lg">
                <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all border border-blue-100">
                  {feat.icon}
                </div>
                <h3 className="text-xl font-bold mb-3 text-slate-900">{feat.title}</h3>
                <p className="text-slate-600 leading-relaxed font-medium">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- 5. How It Works --- */}
      <section id="demo" className="py-24 px-6 relative z-10">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-20">
            <h2 className="text-3xl md:text-5xl font-black mb-6 text-slate-900">{t.howTitle}</h2>
            <p className="text-slate-600 font-medium text-lg">{t.howSub}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 relative">
            <div className="timeline-connector-light md:col-span-3 absolute inset-0 hidden md:block"></div>
            
            {[
              { num: "1", title: t.how1Title, desc: t.how1Desc },
              { num: "2", title: t.how2Title, desc: t.how2Desc },
              { num: "3", title: t.how3Title, desc: t.how3Desc }
            ].map((step, i) => (
              <div key={i} className={`text-center relative z-10 p-4 ${isEn ? "lg:text-center" : ""}`}>
                <div className="w-16 h-16 bg-blue-600 text-white rounded-full flex items-center justify-center text-2xl font-black mx-auto mb-6 glow-box-light shadow-xl border-4 border-white">
                  {step.num}
                </div>
                <h3 className="text-xl font-bold mb-3 text-slate-900">{step.title}</h3>
                <p className="text-slate-600 font-medium leading-relaxed max-w-xs mx-auto">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- 6. Pricing Section --- */}
      <section id="pricing" className="py-24 px-6 relative z-10 border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-black mb-4 text-slate-900">{t.priceTitle1} <span className="text-gradient-blue">{t.priceTitle2}</span></h2>
            <p className="text-slate-600 font-medium text-lg">{t.priceSub}</p>
          </div>

          <div className="max-w-md mx-auto">
            <div className="glass-panel-light p-1 border-blue-200 rounded-[2.5rem] relative shadow-2xl">
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold px-6 py-2 rounded-full uppercase tracking-widest shadow-lg whitespace-nowrap z-20">
                {t.priceBadge}
              </div>
              
              <div className="bg-white rounded-[2.2rem] p-10 pt-14 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl"></div>
                
                <div className="text-center border-b border-slate-100 pb-8 mb-8 relative z-10">
                  <h3 className="text-2xl font-bold mb-4 text-slate-900">{t.pricePlan}</h3>
                  <div className={`flex justify-center items-baseline gap-2 mb-2 ${isEn ? 'flex-row-reverse' : ''}`}>
                    <span className="text-2xl text-slate-400 line-through decoration-red-500/50">{PRICE_ORIGINAL}</span>
                    <span className="text-6xl font-black text-slate-900">{PRICE_CURRENT}</span>
                    <span className="text-slate-600 font-bold">{t.priceMonth}</span>
                  </div>
                </div>

                <ul className="space-y-4 mb-10 relative z-10">
                  {[
                    t.priceFeat1,
                    t.priceFeat2,
                    t.priceFeat3,
                    t.priceFeat4,
                    t.priceFeat5,
                    t.priceFeat6
                  ].map((feat, i) => (
                    <li key={i} className="flex items-center gap-3 text-slate-700 font-bold">
                      <HiCheckCircle className="text-blue-600 text-xl shrink-0" />
                      {feat}
                    </li>
                  ))}
                </ul>

                <a href={whatsappLink} target="_blank" rel="noreferrer" className="w-full shimmer-effect bg-blue-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-blue-700 transition-colors flex justify-center items-center shadow-lg relative z-10">
                  {t.priceBtn}
                </a>
                <p className="text-center text-slate-500 font-medium text-xs mt-4 relative z-10">{t.priceCancel}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* --- 7. FAQ Section --- */}
      <section className="py-24 px-6 relative z-10 bg-slate-50">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-5xl font-black mb-6 text-slate-900">{t.faqTitle}</h2>
          </div>
          <div className="space-y-4">
            {FAQS.map((faq, i) => (
              <div 
                key={i} 
                className={`glass-panel-light bg-white border rounded-xl overflow-hidden cursor-pointer transition-all ${openFaqIndex === i ? 'border-blue-400 shadow-md' : 'border-slate-200'}`}
                onClick={() => setOpenFaqIndex(openFaqIndex === i ? -1 : i)}
              >
                <div className="p-6 flex justify-between items-center font-bold text-lg text-slate-900">
                  {faq.q}
                  <HiChevronDown className={`transition-transform duration-300 ${openFaqIndex === i ? 'rotate-180 text-blue-600' : 'text-slate-400'}`} />
                </div>
                <div className={`faq-answer ${openFaqIndex === i ? 'faq-open' : ''}`}>
                  <div className="px-6 pb-6 text-slate-600 font-medium leading-relaxed border-t border-slate-100 pt-4">
                    {faq.a}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --- 8. Final CTA Section --- */}
      <section className="py-24 px-6 relative z-10 bg-white">
        <div className="max-w-5xl mx-auto rounded-[3rem] p-12 md:p-20 text-center relative overflow-hidden shadow-2xl border border-blue-100">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-600 to-cyan-500"></div>
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCI+PHBhdGggZD0iTTAgMGg0MHY0MEgwVjB6IiBmaWxsPSJub25lIi8+PHBhdGggZD0iTTAgMTAuNWwxMC41IDEwLjVMMCAzMS41VjQwaDIxdjIuMUgzMS41VjQwSDQwdjIxSDEwLjVWMGgyMXYxMC41SDMxLjVWMGgxMC41IiBmaWxsPSJyZ2JhKDI1NSwyNTUsMjU1LDAuMDUpIi8+PC9zdmc+')] mix-blend-overlay"></div>
          
          <div className="relative z-10">
            <h2 className="text-4xl md:text-6xl font-black mb-8 text-white drop-shadow-md">
              {t.ctaTitle}
            </h2>
            <a href={whatsappLink} target="_blank" rel="noreferrer" className="shimmer-effect bg-white text-blue-600 px-10 py-5 rounded-2xl text-xl font-black inline-flex items-center gap-3 mx-auto hover:scale-105 transition-transform shadow-xl">
              {t.ctaBtn}
              <ArrowIcon />
            </a>
            <p className="mt-6 text-blue-100 font-bold">
              {t.priceCancel}
            </p>
          </div>
        </div>
      </section>

      {/* --- 9. Footer --- */}
      <footer className="py-12 border-t border-slate-200 px-6 sm:px-12 bg-slate-50 relative z-10 text-center sm:text-start">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-6 text-slate-500 font-medium text-sm">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white">
              <MdOutlineDashboard size={18} />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-900">Nexus <span className="text-blue-600">Book</span></span>
          </div>
          <div className="flex gap-8">
            <Link to="/privacy" className="hover:text-blue-600 transition-colors font-bold">{t.privacy}</Link>
            <Link to="/terms" className="hover:text-blue-600 transition-colors font-bold">{t.terms}</Link>
          </div>
          <p className="font-bold">© {new Date().getFullYear()} Nexus Tech. {t.footerRights}</p>
        </div>
      </footer>
    </div>
  );
};

export default MainPage;
