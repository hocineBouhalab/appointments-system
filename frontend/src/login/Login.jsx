import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HiEye, HiEyeOff, HiOutlineMail } from "react-icons/hi";
import { IoLanguageOutline, IoLockClosedOutline } from "react-icons/io5";
import { LuArrowLeft, LuArrowRight, LuCalendarDays } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import useAuthStore from "../store/useAuthStore";
import { APP_CONFIG } from "../config";
import "./login.css";

const LoginUI = () => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (event) => {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    setError("");

    if (!password) {
      setError(t("auth.noPassword"));
      return;
    }

    try {
      const user = await useAuthStore
        .getState()
        .login({ email: cleanEmail, password });

      if (user?.isActive === false || user?.accountStatus === "disabled") {
        await useAuthStore.getState().logout();
        setError(
          isArabic
            ? "هذا الحساب تم تعطيله من قبل الإدارة."
            : "This account has been disabled.",
        );
        return;
      }

      navigate("/dashboard");
    } catch (loginError) {
      const message =
        loginError.response?.data?.message ||
        loginError.message ||
        t("auth.emailOrPassword");
      setError(message);
    }
  };

  const toggleLanguage = () => {
    i18n.changeLanguage(isArabic ? "en" : "ar");
  };

  return (
    <main
      className="mahjz-login"
      dir={isArabic ? "rtl" : "ltr"}
    >
      <section className="login-auth-panel">
        <div className="login-topbar">
          <Link to="/" className="login-back-link">
            {isArabic ? (
              <LuArrowRight aria-hidden="true" />
            ) : (
              <LuArrowLeft aria-hidden="true" />
            )}
            <span>{t("common.back", "Back")}</span>
          </Link>

          <button
            type="button"
            className="login-language-toggle"
            onClick={toggleLanguage}
            aria-label={
              isArabic ? "Switch to English" : "التبديل إلى العربية"
            }
          >
            <IoLanguageOutline aria-hidden="true" />
            <span>{isArabic ? "EN" : "عربي"}</span>
          </button>
        </div>

        <div className="login-form-shell">
          <div className="login-mobile-brand">
            <img src="/images/logo.png" alt="محجز" />
          </div>

          <div className="login-heading">
            <span className="login-heading-eyebrow">
              {isArabic ? "لوحة إدارة الصالون" : "Salon management"}
            </span>
            <h1>{t("auth.signIn")}</h1>
            <p>{t("auth.signInDesc")}</p>
          </div>

          <form className="login-form" onSubmit={handleLogin}>
            <label className="login-field">
              <span>{t("auth.businessEmail")}</span>
              <div className="login-input-shell">
                <HiOutlineMail aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  dir="ltr"
                  required
                />
              </div>
            </label>

            <label className="login-field">
              <span>{t("auth.password")}</span>
              <div className="login-input-shell">
                <IoLockClosedOutline aria-hidden="true" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  required
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={
                    showPassword
                      ? isArabic
                        ? "إخفاء كلمة المرور"
                        : "Hide password"
                      : isArabic
                        ? "إظهار كلمة المرور"
                        : "Show password"
                  }
                >
                  {showPassword ? (
                    <HiEyeOff aria-hidden="true" />
                  ) : (
                    <HiEye aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {error && (
              <div className="login-error" role="alert">
                <strong>{t("auth.errorDetected")}</strong>
                <p>{error}</p>
              </div>
            )}

            <button type="submit" className="login-submit">
              <span>{t("auth.signInBtn")}</span>
              {isArabic ? (
                <LuArrowLeft aria-hidden="true" />
              ) : (
                <LuArrowRight aria-hidden="true" />
              )}
            </button>
          </form>

          <p className="login-signup">
            <span>{t("auth.noAccount")}</span>{" "}
            {APP_CONFIG.ALLOW_SIGNUP ? (
              <Link to="/signup">{t("auth.createFree")}</Link>
            ) : (
              <span
                className="login-signup-disabled"
                title="Coming Soon / قريباً"
              >
                {t("auth.createFree")}
              </span>
            )}
          </p>
        </div>
      </section>

      <aside className="login-brand-panel" aria-label="محجز">
        <div className="login-brand-orb login-brand-orb-one" />
        <div className="login-brand-orb login-brand-orb-two" />
        <div className="login-brand-mark">
          <img src="/images/logo.png" alt="محجز" />
        </div>
        <div className="login-brand-content">
          <div className="login-brand-copy">
            <span className="login-brand-kicker">
              <LuCalendarDays aria-hidden="true" />
              {isArabic ? "إدارة المواعيد والصالون" : "Appointments & salon"}
            </span>
            <h2>
              {isArabic
                ? "نظام مواعيد متكامل لتجربة أكثر احترافية"
                : "A complete booking system for a more professional salon"}
            </h2>
            <p>
              {isArabic
                ? "أدر المواعيد والعملاء والفريق والتقارير من مكان واحد."
                : "Manage appointments, clients, staff and reports from one place."}
            </p>
          </div>
        </div>
      </aside>
    </main>
  );
};

export default LoginUI;
