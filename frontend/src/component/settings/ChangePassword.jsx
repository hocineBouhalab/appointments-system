import { useState } from "react";
import { Link } from "react-router-dom";
import { IoArrowBackOutline, IoLockClosedOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import { authApi } from "../../api/authApi";
import useAuthStore from "../../store/useAuthStore";
import useUiStore from "../../store/uiStore";
import { isReceptionistRole } from "../../utils/accessControl";

const ChangePassword = () => {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const showToast = useUiStore((state) => state.showToast);
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isArabic = i18n.language?.startsWith("ar");

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (form.newPassword.length < 6) {
      showToast(t("settings.passwordMinLength"), "error");
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      showToast(t("settings.passwordMismatch"), "error");
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      showToast(t("settings.passwordChanged"), "success");
    } catch (error) {
      showToast(
        error.response?.data?.message || t("settings.passwordChangeFailed"),
        "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const backPath = isReceptionistRole(user)
    ? "/dashboard"
    : "/settings";

  return (
    <div className="settings section">
      <div className="mb-4">
        <Link
          to={backPath}
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
        >
          <IoArrowBackOutline />
          {t("settings.backToSettings")}
        </Link>
      </div>

      <div className="settings-head head">
        <h1>{t("settings.changePassword")}</h1>
        <p>{t("settings.changePasswordDescription")}</p>
      </div>

      <div className="setting-info">
        <div className="profile-card">
          <div className="profile-card-head">
            <div className="profile-card-icon">
              <IoLockClosedOutline className="profile-icon" />
            </div>
            <div className="profile-card-text">
              <h1>{t("settings.changePassword")}</h1>
              <h4>{t("settings.changePasswordDescription")}</h4>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="settings-details space-y-5"
            dir={isArabic ? "rtl" : "ltr"}
          >
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                {t("settings.currentPassword")}
              </span>
              <input
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                required
                value={form.currentPassword}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    currentPassword: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                {t("settings.newPassword")}
              </span>
              <input
                type="password"
                name="newPassword"
                autoComplete="new-password"
                minLength={6}
                required
                value={form.newPassword}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    newPassword: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold text-slate-700">
                {t("settings.confirmPassword")}
              </span>
              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                value={form.confirmPassword}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    confirmPassword: event.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
              />
            </label>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? t("settings.savingPassword")
                : t("settings.savePassword")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChangePassword;
