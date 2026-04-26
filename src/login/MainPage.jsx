import React, { useEffect, useState } from "react";
import "./test.css";
import { HiArrowRight, HiCheckCircle, HiMenu, HiX } from "react-icons/hi";
import {
  HiOutlineCalendar,
  HiOutlineUserGroup,
  HiOutlineChartBar,
  HiOutlineShieldCheck,
  HiOutlineLightningBolt,
  HiOutlineTranslate,
  HiOutlineDocumentReport,
} from "react-icons/hi";
import { FiNavigation2 } from "react-icons/fi";
import { Link } from "react-router-dom";
import useAppointmentsStore from "../store/appointmentsStore";
import { useTranslation } from "react-i18next";
import { MdOutlineDashboard } from "react-icons/md";
import { APP_CONFIG } from "../config"; // ✅ استيراد الإعدادات

const WHATSAPP_NUMBER = "213671704995";
const WHATSAPP_TRIAL_MSG = (lang) =>
  lang === "ar"
    ? "مرحباً، أريد طلب حساب تجريبي مجاني في Nexus. شكراً!"
    : "Hello, I would like to request a free trial account on Nexus. Thank you!";
const WHATSAPP_CONTACT_MSG = (lang) =>
  lang === "ar"
    ? "مرحباً، لدي استفسار حول خدمات Nexus."
    : "Hello, I have an inquiry about Nexus services.";

const MainPage = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const appointmentsCount = useAppointmentsStore(
    (state) => state.appointmentsCount,
  );
  const { t, i18n } = useTranslation();

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === "ar" ? "en" : "ar");
  };

  const whatsappTrialLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_TRIAL_MSG(i18n.language))}`;
  const whatsappContactLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_CONTACT_MSG(i18n.language))}`;

  useEffect(() => {
    appointmentsCount();
  }, [appointmentsCount]);

  return (
    <>
      <div className="min-h-screen bg-white text-[#1a1a1a] antialiased">
        {/* --- 1. Navbar --- */}
        <nav className="fixed top-0 left-0 right-0 z-100 bg-white/80 backdrop-blur-md border-b border-slate-100 py-4 px-6 md:px-12">
          <div className="max-w-7xl mx-auto flex justify-between items-center">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-linear-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
                <MdOutlineDashboard className="w-6 h-6 shrink-0" />
              </div>
              <span className="text-xl font-extrabold tracking-tight text-[#1a1a1a]">
                Nexus <span className="text-blue-600">Tech</span>
              </span>
            </div>

            {/* Desktop Links */}
            <div className="hidden md:flex! gap-10 font-medium text-slate-500 text-sm">
              <a href="#features" className="hover:text-blue-600 transition-colors">
                {t("landing.features")}
              </a>
              <a href="#why-nexus" className="hover:text-blue-600 transition-colors">
                {t("landing.whyNexus")}
              </a>
              <a href="#pricing" className="hover:text-blue-600 transition-colors">
                {t("landing.pricing")}
              </a>
            </div>

            {/* Desktop Auth & Mobile Toggle */}
            <div className="flex items-center gap-4 md:gap-6">
              <button
                onClick={toggleLanguage}
                className="text-sm font-bold text-slate-700 hover:text-blue-600 transition-colors"
              >
                {i18n.language === "ar" ? "English" : "العربية"}
              </button>

              <div className="hidden md:flex! items-center gap-6">
                <Link
                  to="/login"
                  className="text-sm font-bold text-slate-700 hover:text-blue-600 transition-colors"
                >
                  {t("landing.signIn")}
                </Link>
                {APP_CONFIG.ALLOW_SIGNUP ? (
                  <Link
                    to="/signup"
                    className="bg-blue-600 text-white px-6 py-2.5 rounded-full text-sm font-bold flex items-center gap-2 hover:bg-blue-700 transition-all"
                  >
                    {t("landing.getStarted")}{" "}
                    <HiArrowRight className={i18n.language === "ar" ? "rotate-180" : ""} />
                  </Link>
                ) : (
                  <span
                    className="relative bg-slate-200 text-slate-400 px-6 py-2.5 rounded-full text-sm font-bold flex items-center gap-2 cursor-not-allowed select-none"
                    title={t("landing.comingSoon")}
                  >
                    {t("landing.getStarted")}{" "}
                    <HiArrowRight className={i18n.language === "ar" ? "rotate-180" : ""} />
                    <span className="absolute -top-2 -right-2 bg-amber-400 text-[9px] text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow-sm">
                      {t("landing.comingSoon")}
                    </span>
                  </span>
                )}
              </div>

              {/* Mobile Button */}
              <button
                className="md:hidden text-2xl text-slate-600"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
              >
                {isMenuOpen ? <HiX /> : <HiMenu />}
              </button>
            </div>
          </div>

          {/* Mobile Menu Overlay */}
          {isMenuOpen && (
            <div className="absolute top-full left-0 right-0 bg-white border-b border-slate-100 p-6 flex flex-col gap-6 md:hidden shadow-2xl">
              <div className="flex flex-col gap-5 font-bold text-slate-600 text-lg">
                <a href="#features" onClick={() => setIsMenuOpen(false)}>
                  {t("landing.features")}
                </a>
                <a href="#why-nexus" onClick={() => setIsMenuOpen(false)}>
                  {t("landing.whyNexus")}
                </a>
                <a href="#pricing" onClick={() => setIsMenuOpen(false)}>
                  {t("landing.pricing")}
                </a>
              </div>
              <div className="h-px bg-slate-100" />
              <div className="flex flex-col gap-4">
                <Link
                  to="/login"
                  className="text-center py-2 font-bold text-slate-700"
                >
                  {t("landing.signIn")}
                </Link>
                {APP_CONFIG.ALLOW_SIGNUP ? (
                  <Link
                    to="/signup"
                    className="bg-blue-600 text-white py-4 rounded-xl text-center font-bold"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    {t("landing.getStarted")}
                  </Link>
                ) : (
                  <span className="bg-slate-200 text-slate-400 py-4 rounded-xl text-center font-bold cursor-not-allowed select-none relative">
                    {t("landing.getStarted")}
                    <span className="absolute -top-2 right-4 bg-amber-400 text-[9px] text-white font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {t("landing.comingSoon")}
                    </span>
                  </span>
                )}
              </div>
            </div>
          )}
        </nav>

        {/* --- 2. Hero Section --- */}
        <section
          className="pt-24 sm:pt-28 pb-20 px-6 relative overflow-hidden text-center"
          data-aos="fade-down"
        >
          <div className="absolute top-20 left-1/2 -translate-x-1/2 w-full max-w-200 h-100 bg-blue-100/50 blur-[120px] -z-10 rounded-full"></div>

          <div
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-blue-50 border border-blue-100 text-[#0081ff] text-[10px] sm:text-xs font-bold mb-10 uppercase tracking-widest mx-auto"
            data-aos="zoom-in"
            data-aos-delay="50"
          >
            <HiCheckCircle className="shrink-0" /> {t("landing.heroBadge")}
          </div>

          <h1
            className={`text-4xl sm:text-7xl md:text-8xl font-black text-[#1a1a1a] leading-none tracking-tighter mb-10 ${i18n.language === 'en' ? "font-['Playfair_Display']" : ""}`}
            data-aos="fade-up"
            data-aos-delay="100"
          >
            {t("landing.heroTitle")} <br className="hidden sm:block" />
            <span className={`italic bg-linear-to-r from-[#0061ff] via-[#60efff] to-[#00dbde] bg-clip-text text-transparent px-2 ${i18n.language === 'en' ? "font-['Plus_Jakarta_Sans']" : ""}`}>
              {t("landing.heroTitleHighlight")}
            </span>
          </h1>

          <p
            className="max-w-2xl mx-auto text-base sm:text-xl text-slate-500 font-medium leading-relaxed mb-12 opacity-90"
            data-aos="fade-up"
            data-aos-delay="150"
          >
            {t("landing.heroSubtitle")}
          </p>

          <div
            className="flex flex-row flex-wrap gap-4 justify-center items-center"
            data-aos="fade-up"
            data-aos-delay="200"
          >
            {APP_CONFIG.ALLOW_SIGNUP ? (
              <Link
                to="/signup"
                className="bg-linear-to-r from-blue-600 to-cyan-500 text-white px-8 py-3 sm:px-10 sm:py-4 rounded-xl text-base sm:text-lg font-bold shadow-xl shadow-blue-100 flex items-center justify-center gap-2 transition-transform active:scale-95 hover:scale-[1.02] w-fit no-underline"
              >
                {t("landing.startFreeTrial")}{" "}
                <HiArrowRight className={i18n.language === "ar" ? "rotate-180" : ""} />
              </Link>
            ) : (
              <a
                href={whatsappTrialLink}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-linear-to-r from-blue-600 to-cyan-500 text-white px-8 py-3 sm:px-10 sm:py-4 rounded-xl text-base sm:text-lg font-bold shadow-xl shadow-blue-100 flex items-center justify-center gap-2 transition-transform active:scale-95 hover:scale-[1.02] w-fit no-underline"
              >
                {t("landing.startFreeTrial")}{" "}
                <HiArrowRight className={i18n.language === "ar" ? "rotate-180" : ""} />
              </a>
            )}
            <a
              href={whatsappContactLink}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-slate-50 text-slate-800 px-8 py-3 sm:px-10 sm:py-4 rounded-xl text-base sm:text-lg font-bold border border-slate-200 hover:bg-white transition-all active:scale-95 w-fit no-underline"
            >
              {t("landing.contactUs")}
            </a>
          </div>
        </section>

        {/* --- 3. Stats Section --- */}
        <section className="max-w-7xl mx-auto px-6 py-10" data-aos="fade-up">
          <div className="flex flex-wrap justify-center gap-4 sm:gap-8 text-[11px] sm:text-sm font-bold text-emerald-500 text-center">
            <span className="flex items-center gap-1">
              <HiCheckCircle size={18} className="shrink-0" /> {t("landing.badge1")}
            </span>
            <span className="flex items-center gap-1">
              <HiCheckCircle size={18} className="shrink-0" /> {t("landing.badge2")}
            </span>
            <span className="flex items-center gap-1">
              <HiCheckCircle size={18} className="shrink-0" /> {t("landing.badge3")}
            </span>
          </div>


        </section>

        {/* --- 4. Features Section --- */}
        <section
          id="features"
          className="max-w-7xl mx-auto px-6 py-24"
          data-aos="fade-up"
        >
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-extrabold mb-4">
              {t("landing.featuresTitle")}{" "}
              <span className="text-blue-500">
                {t("landing.featuresTitleHighlight")}
              </span>
            </h2>
            <p className="text-slate-500 font-medium text-sm sm:text-base">
              {t("landing.featuresSubtitle")}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                icon: <HiOutlineCalendar />,
                title: t("landing.feature1Title"),
                desc: t("landing.feature1Desc"),
              },
              {
                icon: <HiOutlineUserGroup />,
                title: t("landing.feature2Title"),
                desc: t("landing.feature2Desc"),
              },
              {
                icon: <HiOutlineChartBar />,
                title: t("landing.feature3Title"),
                desc: t("landing.feature3Desc"),
              },
            ].map((f, i) => (
              <div
                key={i}
                className="bg-white p-10 rounded-2xl border border-slate-50 shadow-sm hover:shadow-md transition-all group text-start"
                data-aos="fade-up"
                data-aos-delay={i * 100}
              >
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center text-2xl mb-6 group-hover:scale-110 transition-transform">
                  {f.icon}
                </div>
                <h3 className="text-xl font-extrabold mb-3">{f.title}</h3>
                <p className="text-slate-500 text-sm leading-relaxed font-medium">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* --- 5. Why Nexus Section (replaces Testimonials) --- */}
        <section
          id="why-nexus"
          className="py-24 bg-slate-50 px-6"
          data-aos="fade-up"
        >
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-5xl font-extrabold mb-4">
                {t("landing.whyNexusTitle")}{" "}
                <span className="text-blue-500 italic">
                  {t("landing.whyNexusTitleHighlight")}
                </span>
              </h2>
              <p className="text-slate-500 font-medium text-sm sm:text-base">
                {t("landing.whyNexusSubtitle")}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  icon: <HiOutlineShieldCheck />,
                  title: t("landing.why1Title"),
                  desc: t("landing.why1Desc"),
                  gradient: "from-blue-500 to-cyan-400",
                  bg: "bg-blue-50",
                  iconColor: "text-blue-500",
                },
                {
                  icon: <HiOutlineLightningBolt />,
                  title: t("landing.why2Title"),
                  desc: t("landing.why2Desc"),
                  gradient: "from-amber-500 to-orange-400",
                  bg: "bg-amber-50",
                  iconColor: "text-amber-500",
                },
                {
                  icon: <HiOutlineTranslate />,
                  title: t("landing.why3Title"),
                  desc: t("landing.why3Desc"),
                  gradient: "from-emerald-500 to-teal-400",
                  bg: "bg-emerald-50",
                  iconColor: "text-emerald-500",
                },
                {
                  icon: <HiOutlineDocumentReport />,
                  title: t("landing.why4Title"),
                  desc: t("landing.why4Desc"),
                  gradient: "from-violet-500 to-purple-400",
                  bg: "bg-violet-50",
                  iconColor: "text-violet-500",
                },
              ].map((item, i) => (
                <div
                  key={i}
                  className="bg-white p-8 rounded-2xl border border-slate-50 shadow-sm hover:shadow-lg transition-all group text-start relative overflow-hidden"
                  data-aos="fade-up"
                  data-aos-delay={i * 100}
                >
                  <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${item.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>
                  <div className={`w-14 h-14 ${item.bg} rounded-2xl flex items-center justify-center text-2xl mb-6 group-hover:scale-110 transition-transform ${item.iconColor}`}>
                    {item.icon}
                  </div>
                  <h3 className="text-lg font-extrabold mb-2">{item.title}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed font-medium">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* --- 6. Pricing Section — Single $29 Card --- */}
        <section id="pricing" className="py-32 px-6" data-aos="fade-up">
          <div className="max-w-7xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl sm:text-5xl font-extrabold mb-4">
                {t("landing.pricingTitle")}{" "}
                <span className="text-blue-500">
                  {t("landing.pricingTitleHighlight")}
                </span>
              </h2>
              <p className="text-slate-500 font-medium text-sm sm:text-base">
                {t("landing.pricingSubtitle")}
              </p>
            </div>

            <div className="max-w-lg mx-auto">
              <div className="relative p-10 sm:p-12 rounded-3xl border-2 border-blue-500 shadow-2xl shadow-blue-100/50 bg-white text-start">
                {/* Badge */}
                <div className={`absolute top-0 ${i18n.language === "ar" ? "left-8" : "right-8"} -translate-y-1/2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-[10px] font-black px-5 py-2 rounded-full uppercase tracking-widest shadow-lg`}>
                  {t("landing.planBadge")}
                </div>

                <h3 className="text-2xl font-extrabold mb-1">{t("landing.planName")}</h3>
                <div className="mb-8 flex items-baseline gap-1">
                  <span className="text-6xl font-black text-slate-900">
                    {i18n.language === 'ar' ? '$ 29' : '29 $'}
                  </span>
                  <span className="text-slate-400 font-bold text-lg">
                    {t("landing.perMonth")}
                  </span>
                </div>

                <a
                  href={whatsappTrialLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 rounded-xl font-extrabold text-sm mb-10 transition-all bg-gradient-to-r from-blue-600 to-cyan-500 text-white hover:shadow-lg hover:scale-[1.02] flex items-center justify-center gap-2 no-underline"
                >
                  {t("landing.startFreeTrial")}{" "}
                  <HiArrowRight className={i18n.language === "ar" ? "rotate-180" : ""} />
                </a>

                <ul className="space-y-4 mt-8">
                  {[
                    t("landing.planFeature1"),
                    t("landing.planFeature2"),
                    t("landing.planFeature3"),
                    t("landing.planFeature4"),
                    t("landing.planFeature5"),
                    t("landing.planFeature6"),
                    t("landing.planFeature7"),
                  ].map((f, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-3 text-sm text-slate-600 font-bold"
                    >
                      <HiCheckCircle className="text-emerald-500 shrink-0 text-lg" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* --- 7. CTA Section --- */}
        <section className="px-6 py-12" data-aos="fade-up">
          <div className="max-w-6xl mx-auto bg-linear-to-br from-blue-600 to-cyan-500 rounded-[2.5rem] p-8 sm:p-16 text-center text-white">
            <h2 className="text-3xl sm:text-5xl font-extrabold mb-4">
              {t("landing.ready")}
            </h2>
            <p className="text-white/80 font-medium text-sm sm:text-base mb-8 max-w-xl mx-auto">
              {t("landing.readySubtitle")}
            </p>
            <a
              href={whatsappTrialLink}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white text-blue-600 px-10 py-4 rounded-xl text-lg font-bold inline-flex items-center gap-2 mx-auto hover:scale-105 transition-transform w-fit no-underline"
            >
              {t("landing.startFreeTrial")}{" "}
              <HiArrowRight
                className={i18n.language === "ar" ? "rotate-180" : ""}
              />
            </a>
          </div>
        </section>

        {/* --- 8. Footer --- */}
        <footer className="py-12 border-t border-slate-100 px-6 sm:px-12 flex flex-col sm:flex-row justify-between items-center gap-8 text-slate-500 text-sm text-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30">
              <MdOutlineDashboard className="w-6 h-6 shrink-0" />
            </div>
            <span className="text-xl font-bold text-[#1a1a1a]">Nexus <span className="text-blue-600">Tech</span></span>
          </div>
          <div className="flex gap-8 font-bold">
            <Link to="/privacy" className="hover:text-blue-600 transition-colors">
              {t("landing.privacy")}
            </Link>
            <Link to="/terms" className="hover:text-blue-600 transition-colors">
              {t("landing.terms")}
            </Link>
          </div>
          <p>{t("landing.footerRights")}</p>
        </footer>
      </div>
    </>
  );
};

export default MainPage;
