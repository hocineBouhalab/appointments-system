import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  HiEye,
  HiEyeOff,
  HiOutlineMail,
  HiOutlineUser,
} from "react-icons/hi";
import { IoLanguageOutline, IoLockClosedOutline } from "react-icons/io5";
import { LuArrowLeft, LuArrowRight, LuCalendarDays } from "react-icons/lu";
import { useTranslation } from "react-i18next";
import useAuthStore from "../store/useAuthStore";
import "./login.css";

const SignUp = () => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const toggleLanguage = () => {
    i18n.changeLanguage(isArabic ? "en" : "ar");
  };

  const handleSignUp = async (event) => {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError(
        isArabic ? "يرجى إدخال الاسم الكامل." : "Please enter your full name.",
      );
      return;
    }
    if (password.length < 6) {
      setError(
        isArabic
          ? "يجب أن تكون كلمة المرور 6 أحرف على الأقل."
          : "Password must be at least 6 characters.",
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(
        isArabic
          ? "كلمتا المرور غير متطابقتين."
          : "Passwords do not match.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanEmail = email.trim().toLowerCase();
      const user = await useAuthStore
        .getState()
        .register({
          email: cleanEmail,
          password,
          displayName: name.trim(),
        });

      if (user) navigate("/dashboard");
    } catch (signUpError) {
      const message =
        signUpError.response?.data?.message ||
        signUpError.message ||
        t("auth.internalError");
      setError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="mahjz-login" dir={isArabic ? "rtl" : "ltr"}>
      <section className="login-auth-panel">
        <div className="login-topbar">
          <Link to="/login" className="login-back-link">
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

        <div className="login-form-shell signup-form-shell">
          <div className="login-mobile-brand">
            <img src="/images/logo.png" alt="محجز" />
          </div>

          <div className="login-heading">
            <span className="login-heading-eyebrow">
              {isArabic ? "ابدأ تجربة محجز" : "Start with MAHJZ"}
            </span>
            <h1>{t("auth.createAccount")}</h1>
            <p>{t("auth.signUpDesc")}</p>
          </div>

          <form className="login-form signup-form" onSubmit={handleSignUp}>
            <label className="login-field">
              <span>{t("auth.fullName")}</span>
              <div className="login-input-shell">
                <HiOutlineUser aria-hidden="true" />
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={
                    isArabic ? "مثال: سارة أحمد" : "Example: Sarah Ahmed"
                  }
                  required
                />
              </div>
            </label>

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

            <div className="signup-password-grid">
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

              <label className="login-field">
                <span>{t("auth.confirmPassword")}</span>
                <div className="login-input-shell">
                  <IoLockClosedOutline aria-hidden="true" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    placeholder="••••••••"
                    dir="ltr"
                    required
                  />
                </div>
              </label>
            </div>

            {error && (
              <div className="login-error" role="alert">
                <strong>{t("auth.errorDetected")}</strong>
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={isSubmitting}
            >
              <span>
                {isSubmitting
                  ? isArabic
                    ? "جاري إنشاء الحساب..."
                    : "Creating account..."
                  : t("auth.signUp")}
              </span>
              {isArabic ? (
                <LuArrowLeft aria-hidden="true" />
              ) : (
                <LuArrowRight aria-hidden="true" />
              )}
            </button>
          </form>

          <p className="login-signup">
            <span>{t("auth.haveAccount")}</span>{" "}
            <Link to="/login">{t("auth.signInLink")}</Link>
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
              {isArabic ? "ابدأ إدارة صالونك" : "Start managing your salon"}
            </span>
            <h2>
              {isArabic
                ? "أنشئ حسابك واستعد لتنظيم كل تفاصيل الصالون"
                : "Create your account and organize every salon detail"}
            </h2>
            <p>
              {isArabic
                ? "المواعيد والعملاء والفريق والتقارير أصبحت أسهل في مكان واحد."
                : "Appointments, clients, staff and reports are simpler in one place."}
            </p>
          </div>
        </div>
      </aside>
    </main>
  );
};

export default SignUp;
