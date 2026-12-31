import { useEffect, useState, useCallback } from "react";
import businessApi from "../../api/businessApi";
import useAuthStore from "../../store/useAuthStore";
import useUiStore from "../../store/uiStore";
import { useTranslation } from "react-i18next";
import {
  IoAddOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoKeyOutline,
  IoMailOutline,
  IoPersonOutline,
  IoPowerOutline,
  IoTrashOutline,
} from "react-icons/io5";

const StaffAccounts = () => {
  const { i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const admin = useAuthStore((state) => state.user);
  const { showToast } = useUiStore();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
  });
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingPasswordId, setEditingPasswordId] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPasswordId, setSavingPasswordId] = useState(null);

  const loadStaff = useCallback(async () => {
    try {
      const data = await businessApi.getStaff();
      setAccounts(Array.isArray(data) ? data : data?.data || []);
    } catch (err) {
      console.error("Failed to fetch staff:", err);
    }
  }, []);

  useEffect(() => {
    if (admin?.uid) {
      loadStaff();
    }
  }, [admin?.uid, loadStaff]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  };

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    setError("");

    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const password = form.password.trim();

    if (!fullName || !email || !password) {
      setError("الرجاء إدخال الاسم والبريد الإلكتروني وكلمة المرور.");
      return;
    }

    if (password.length < 6) {
      setError("يجب أن تكون كلمة المرور 6 أحرف على الأقل.");
      return;
    }

    try {
      setLoading(true);
      await businessApi.createStaff({
        email,
        password,
        displayName: fullName,
      });

      setForm({ fullName: "", email: "", password: "" });
      showToast("تم إنشاء حساب موظفة الاستقبال بنجاح.", "success");
      await loadStaff();
    } catch (err) {
      const message = err.response?.data?.message || err?.message || "حدث خطأ أثناء إنشاء الحساب.";
      setError(message);
      showToast("فشل إنشاء الحساب", "error");
    } finally {
      setLoading(false);
    }
  };

  const toggleAccountStatus = async (account) => {
    const nextStatus = !account.isActive;
    const targetDocId = account.id;
    if (!targetDocId) {
      showToast("فشل تحديث حالة الحساب.", "error");
      return;
    }

    try {
      await businessApi.updateStaff(targetDocId, {
        isActive: nextStatus,
      });
      showToast(
        nextStatus ? "تم تفعيل الحساب بنجاح." : "تم تعطيل الحساب بنجاح.",
        nextStatus ? "success" : "warning",
      );
      await loadStaff();
    } catch (error) {
      console.error("toggleAccountStatus error:", error);
      showToast("فشل تحديث حالة الحساب.", "error");
    }
  };

  const deleteAccount = async (account) => {
    const targetDocId = account?.id;
    if (!targetDocId) return;
    const confirmed = window.confirm(
      isArabic
        ? "هل تريد حذف حساب الموظفة نهائياً؟"
        : "Delete this staff account permanently?",
    );
    if (!confirmed) return;

    try {
      await businessApi.deleteStaff(targetDocId);
      showToast("تم حذف الحساب بنجاح.", "success");
      await loadStaff();
    } catch (error) {
      console.error("deleteAccount error:", error);
      showToast("فشل حذف الحساب.", "error");
    }
  };

  const openPasswordEditor = (account) => {
    setEditingPasswordId(account.id);
    setNewPassword("");
    setShowPassword(false);
  };

  const cancelPasswordEditor = () => {
    setEditingPasswordId(null);
    setNewPassword("");
    setShowPassword(false);
  };

  const savePassword = async (account) => {
    if (newPassword.length < 6) {
      showToast(
        isArabic
          ? "يجب أن تكون كلمة المرور 6 أحرف على الأقل."
          : "Password must be at least 6 characters.",
        "error",
      );
      return;
    }

    try {
      setSavingPasswordId(account.id);
      await businessApi.updateStaff(account.id, { password: newPassword });
      showToast(
        isArabic
          ? "تم تغيير كلمة مرور الموظفة بنجاح."
          : "Staff password changed successfully.",
        "success",
      );
      cancelPasswordEditor();
    } catch (passwordError) {
      console.error("savePassword error:", passwordError);
      showToast(
        isArabic ? "فشل تغيير كلمة المرور." : "Failed to change password.",
        "error",
      );
    } finally {
      setSavingPasswordId(null);
    }
  };

  return (
    <div className="staff-accounts-section" dir={isArabic ? "rtl" : "ltr"}>
      <section className="staff-create-card">
        <div className="staff-card-heading">
          <div className="staff-card-heading-icon">
            <IoPersonOutline aria-hidden="true" />
          </div>
          <div>
            <h2>{isArabic ? "إنشاء حساب موظفة" : "Create staff account"}</h2>
            <p>
              {isArabic
                ? "أضيفي حساب استقبالي جديد وحددي كلمة المرور."
                : "Add a receptionist account and set its password."}
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateAccount} className="staff-create-form">
          <label>
            <span>{isArabic ? "اسم الموظفة" : "Staff name"}</span>
            <input
              type="text"
              name="fullName"
              value={form.fullName}
              onChange={handleChange}
              placeholder={isArabic ? "اسم الموظفة" : "Staff name"}
            />
          </label>
          <label>
            <span>{isArabic ? "البريد الإلكتروني" : "Email"}</span>
            <div className="staff-input-with-icon">
              <IoMailOutline aria-hidden="true" />
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="reception@example.com"
                dir="ltr"
              />
            </div>
          </label>
          <label>
            <span>{isArabic ? "كلمة المرور" : "Password"}</span>
            <div className="staff-input-with-icon">
              <IoKeyOutline aria-hidden="true" />
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                dir="ltr"
              />
            </div>
          </label>
          <div className="staff-create-actions">
            <button type="submit" disabled={loading} className="staff-primary-button">
              <IoAddOutline aria-hidden="true" />
              {loading
                ? (isArabic ? "جاري الإنشاء..." : "Creating...")
                : (isArabic ? "إنشاء حساب" : "Create account")}
            </button>
            {error && <p className="staff-form-error">{error}</p>}
          </div>
        </form>
      </section>

      <section className="staff-list-card">
        <div className="staff-card-heading staff-list-heading">
          <div>
            <h2>{isArabic ? "حسابات الموظفين" : "Staff accounts"}</h2>
            <p>
              {accounts.length} {isArabic ? "حساب" : accounts.length === 1 ? "account" : "accounts"}
            </p>
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="staff-empty-state">
            {isArabic
              ? "لا توجد حسابات موظفين حتى الآن."
              : "No staff accounts have been created yet."}
          </div>
        ) : (
          <div className="staff-account-list">
            {accounts.map((account) => (
              <article key={account.id} className="staff-account-row">
                <div className="staff-account-main">
                  <div className="staff-account-avatar">
                    {(account.displayName || account.email || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="staff-account-copy">
                    <strong>{account.displayName || (isArabic ? "غير مسجل" : "Unnamed")}</strong>
                    <span dir="ltr">{account.email}</span>
                  </div>
                </div>

                <div className="staff-account-actions">
                  <button
                    type="button"
                    className={`staff-status-button ${account.isActive ? "is-active" : "is-inactive"}`}
                    onClick={() => toggleAccountStatus(account)}
                  >
                    <IoPowerOutline aria-hidden="true" />
                    {account.isActive
                      ? (isArabic ? "مفعل" : "Active")
                      : (isArabic ? "معطل" : "Inactive")}
                  </button>
                  <button
                    type="button"
                    className="staff-password-button"
                    onClick={() =>
                      editingPasswordId === account.id
                        ? cancelPasswordEditor()
                        : openPasswordEditor(account)
                    }
                  >
                    <IoKeyOutline aria-hidden="true" />
                    {isArabic ? "كلمة المرور" : "Password"}
                  </button>
                  <button
                    type="button"
                    className="staff-delete-button"
                    onClick={() => deleteAccount(account)}
                    aria-label={isArabic ? "حذف الحساب" : "Delete account"}
                  >
                    <IoTrashOutline aria-hidden="true" />
                  </button>
                </div>

                {editingPasswordId === account.id && (
                  <div className="staff-password-editor">
                    <label>
                      <span>{isArabic ? "كلمة المرور الجديدة" : "New password"}</span>
                      <div className="staff-input-with-icon">
                        <IoKeyOutline aria-hidden="true" />
                        <input
                          type={showPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          placeholder="••••••••"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          className="staff-password-visibility"
                          onClick={() => setShowPassword((visible) => !visible)}
                          aria-label={isArabic ? "إظهار كلمة المرور" : "Show password"}
                        >
                          {showPassword
                            ? <IoEyeOffOutline aria-hidden="true" />
                            : <IoEyeOutline aria-hidden="true" />}
                        </button>
                      </div>
                    </label>
                    <div className="staff-password-actions">
                      <button
                        type="button"
                        className="staff-primary-button"
                        disabled={savingPasswordId === account.id}
                        onClick={() => savePassword(account)}
                      >
                        {savingPasswordId === account.id
                          ? (isArabic ? "جاري الحفظ..." : "Saving...")
                          : (isArabic ? "حفظ كلمة المرور" : "Save password")}
                      </button>
                      <button
                        type="button"
                        className="staff-secondary-button"
                        onClick={cancelPasswordEditor}
                      >
                        {isArabic ? "إلغاء" : "Cancel"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default StaffAccounts;
