import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  HiOutlineCollection,
  HiOutlineDatabase,
  HiOutlineLockClosed,
  HiOutlineRefresh,
  HiOutlineUserCircle,
  HiShieldCheck,
  HiArrowRight,
} from "react-icons/hi";
import { IoLanguageOutline } from "react-icons/io5";
import { LuArrowLeft } from "react-icons/lu";
import "./legalPages.css";

const PrivacyPolicy = () => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");

  const sections = [
    {
      key: "section1",
      icon: <HiOutlineCollection />,
      tone: "violet",
    },
    {
      key: "section2",
      icon: <HiOutlineDatabase />,
      tone: "blue",
    },
    {
      key: "section3",
      icon: <HiOutlineLockClosed />,
      tone: "green",
    },
    {
      key: "section4",
      icon: <HiOutlineUserCircle />,
      tone: "amber",
    },
    {
      key: "section5",
      icon: <HiOutlineRefresh />,
      tone: "violet",
    },
  ];

  const toggleLanguage = () => {
    i18n.changeLanguage(isArabic ? "en" : "ar");
  };

  return (
    <main
      className="legal-page"
      dir={isArabic ? "rtl" : "ltr"}
      lang={isArabic ? "ar" : "en"}
    >
      <header className="legal-header">
        <div className="legal-header-inner">
          <Link to="/" className="legal-brand" aria-label="محجز">
            <img src="/images/logo.png" alt="محجز" />
          </Link>

          <nav className="legal-header-actions" aria-label="Legal page actions">
            <button
              type="button"
              className="legal-language-toggle"
              onClick={toggleLanguage}
              aria-label={
                isArabic ? "Switch to English" : "التبديل إلى العربية"
              }
            >
              <IoLanguageOutline aria-hidden="true" />
              <span>{isArabic ? "EN" : "عربي"}</span>
            </button>
            <Link to="/" className="legal-back-link">
              {isArabic ? (
                <LuArrowLeft aria-hidden="true" />
              ) : (
                <HiArrowRight
                  className="legal-back-arrow-en"
                  aria-hidden="true"
                />
              )}
              <span>{t("privacyPage.backToHome")}</span>
            </Link>
          </nav>
        </div>
      </header>

      <div className="legal-page-shell">
        <section className="legal-hero">
          <div className="legal-hero-icon">
            <HiShieldCheck aria-hidden="true" />
          </div>
          <div className="legal-hero-copy">
            <span className="legal-eyebrow">
              {isArabic ? "خصوصية البيانات" : "Data privacy"}
            </span>
            <h1>{t("privacyPage.title")}</h1>
            <p>{t("privacyPage.subtitle")}</p>
            <time>{t("privacyPage.lastUpdated")}</time>
          </div>
        </section>

        <section className="legal-document" aria-label={t("privacyPage.title")}>
          <div className="legal-document-list">
            {sections.map((section, index) => (
              <article
                key={section.key}
                className={`legal-section-card legal-tone-${section.tone}`}
              >
                <div
                  className="legal-section-index"
                  aria-hidden="true"
                >
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div className="legal-section-icon">
                  {React.cloneElement(section.icon, {
                    "aria-hidden": true,
                  })}
                </div>
                <div className="legal-section-copy">
                  <h2>{t(`privacyPage.${section.key}Title`)}</h2>
                  <p>{t(`privacyPage.${section.key}Text`)}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <footer className="legal-footer">
        <div className="legal-footer-inner">
          <Link to="/" className="legal-footer-brand" aria-label="محجز">
            <img src="/images/logo.png" alt="محجز" />
          </Link>
          <nav className="legal-footer-links" aria-label="Legal links">
            <Link to="/privacy" className="is-active">
              {t("landing.privacy")}
            </Link>
            <Link to="/terms">{t("landing.terms")}</Link>
          </nav>
          <p>{t("landing.footerRights")}</p>
        </div>
      </footer>
    </main>
  );
};

export default PrivacyPolicy;
