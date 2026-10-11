import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FiNavigation2 } from "react-icons/fi";
import { HiArrowRight } from "react-icons/hi";
import {
  HiOutlineDocumentText,
  HiOutlineIdentification,
  HiOutlineCreditCard,
  HiOutlineShieldCheck,
  HiOutlineExclamationCircle,
  HiOutlineBan,
  HiOutlineScale,
} from "react-icons/hi";
import { MdOutlineDashboard } from "react-icons/md";

const TermsOfService = () => {
  const { t, i18n } = useTranslation();

  const sections = [
    { key: "section1", icon: <HiOutlineDocumentText />, color: "from-blue-500 to-cyan-400" },
    { key: "section2", icon: <HiOutlineIdentification />, color: "from-violet-500 to-purple-400" },
    { key: "section3", icon: <HiOutlineCreditCard />, color: "from-emerald-500 to-teal-400" },
    { key: "section4", icon: <HiOutlineShieldCheck />, color: "from-amber-500 to-orange-400" },
    { key: "section5", icon: <HiOutlineExclamationCircle />, color: "from-pink-500 to-rose-400" },
    { key: "section6", icon: <HiOutlineBan />, color: "from-red-500 to-orange-400" },
    { key: "section7", icon: <HiOutlineScale />, color: "from-indigo-500 to-blue-400" },
  ];

  return (
    <div className="min-h-screen bg-[#fafbff] text-[#1a1a1a] antialiased">
      {/* Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-100 py-4 px-6 md:px-12">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-[#0081ff] rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200/50">
              <MdOutlineDashboard className="w-5 h-5 fill-white shrink-0" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-[#0081ff]">
              Nexus
            </span>
          </Link>
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors"
          >
            <HiArrowRight className={i18n.language === "ar" ? "" : "rotate-180"} />
            {t("termsPage.backToHome")}
          </Link>
        </div>
      </nav>

      {/* Hero Header */}
      <section className="pt-32 pb-16 px-6 relative overflow-hidden text-center">
        <div className="absolute top-10 left-1/2 -translate-x-1/2 w-full max-w-3xl h-80 bg-gradient-to-br from-indigo-100/60 via-blue-100/40 to-cyan-100/60 blur-[100px] -z-10 rounded-full"></div>

        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-400 text-white text-3xl mb-8 shadow-xl shadow-indigo-200/50 mx-auto" data-aos="zoom-in">
          <HiOutlineDocumentText />
        </div>

        <h1
          className={`text-4xl sm:text-6xl font-black text-[#1a1a1a] leading-tight tracking-tighter mb-4 ${i18n.language === "en" ? "font-['Playfair_Display']" : ""}`}
          data-aos="fade-up"
        >
          {t("termsPage.title")}
        </h1>
        <p className="max-w-xl mx-auto text-base sm:text-lg text-slate-500 font-medium mb-4" data-aos="fade-up" data-aos-delay="100">
          {t("termsPage.subtitle")}
        </p>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest" data-aos="fade-up" data-aos-delay="150">
          {t("termsPage.lastUpdated")}
        </p>
      </section>

      {/* Content */}
      <section className="max-w-4xl mx-auto px-6 pb-24">
        <div className="space-y-6">
          {sections.map((s, i) => (
            <div
              key={s.key}
              className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-lg transition-all duration-300 overflow-hidden group"
              data-aos="fade-up"
              data-aos-delay={i * 80}
            >
              <div className="p-8 sm:p-10">
                <div className="flex items-start gap-5">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${s.color} text-white flex items-center justify-center text-xl shrink-0 group-hover:scale-110 transition-transform`}>
                    {s.icon}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-lg sm:text-xl font-extrabold text-slate-800">
                        {t(`termsPage.${s.key}Title`)}
                      </h3>
                    </div>
                    <p className="text-slate-500 font-medium text-sm sm:text-base leading-relaxed">
                      {t(`termsPage.${s.key}Text`)}
                    </p>
                  </div>
                </div>
              </div>
              <div className={`h-1 w-full bg-gradient-to-r ${s.color} opacity-0 group-hover:opacity-100 transition-opacity duration-300`}></div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-slate-100 px-6 sm:px-12 flex flex-col sm:flex-row justify-between items-center gap-8 text-slate-500 text-sm text-center">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-[#0081ff] rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200/50">
            <MdOutlineDashboard className="w-5 h-5 fill-white shrink-0" />
          </div>
          <span className="text-xl font-bold text-[#0081ff]">Nexus</span>
        </div>
        <div className="flex gap-8 font-bold">
          <Link to="/privacy" className="hover:text-blue-600 transition-colors">
            {t("landing.privacy")}
          </Link>
          <Link to="/terms" className="text-blue-600">
            {t("landing.terms")}
          </Link>
        </div>
        <p>{t("landing.footerRights")}</p>
      </footer>
    </div>
  );
};

export default TermsOfService;
