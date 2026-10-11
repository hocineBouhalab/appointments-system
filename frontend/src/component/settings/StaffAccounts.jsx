import { useEffect, useState } from "react";
import { createUserWithEmailAndPassword } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "../../firebase";
import useAuthStore from "../../store/useAuthStore";
import useUiStore from "../../store/uiStore";

const DEFAULT_RECEPTIONIST_PERMISSIONS = [
  "dashboard",
  "appointments",
  "daily-appointments",
  "giftcards",
];

const StaffAccounts = () => {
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

  useEffect(() => {
    if (!admin?.uid) return undefined;

    const q = query(
      collection(db, "users"),
      where("role", "==", "receptionist"),
      where("managedBy", "==", admin.uid),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rows = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      setAccounts(rows);
    });

    return () => unsubscribe();
  }, [admin?.uid]);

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
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );

      const user = userCredential.user;

      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        displayName: fullName,
        email,
        role: "receptionist",
        permissions: DEFAULT_RECEPTIONIST_PERMISSIONS,
        isActive: true,
        accountStatus: "active",
        managedBy: admin?.uid ?? null,
        linkedAccountUid: admin?.uid ?? null,
        primaryAccountUid: admin?.uid ?? null,
        createdBy: admin?.uid ?? null,
        createdAt: new Date().toISOString(),
        language: "arabic",
        currency: "usd",
        notificationsEnabled: true,
      });

      setForm({ fullName: "", email: "", password: "" });
      showToast("تم إنشاء حساب موظفة الاستقبال بنجاح.", "success");
    } catch (err) {
      const message = err?.message || "حدث خطأ أثناء إنشاء الحساب.";
      setError(message);
      showToast("فشل إنشاء الحساب", "error");
    } finally {
      setLoading(false);
    }
  };

  const toggleAccountStatus = async (account) => {
    const nextStatus = !account.isActive;
    const targetDocId = account.id || account.uid;
    if (!targetDocId) {
      showToast("فشل تحديث حالة الحساب.", "error");
      return;
    }

    try {
      await updateDoc(doc(db, "users", targetDocId), {
        isActive: nextStatus,
        accountStatus: nextStatus ? "active" : "disabled",
      });
      showToast(
        nextStatus ? "تم تفعيل الحساب بنجاح." : "تم تعطيل الحساب بنجاح.",
        nextStatus ? "success" : "warning",
      );
    } catch (error) {
      console.error("toggleAccountStatus error:", error);
      showToast("فشل تحديث حالة الحساب.", "error");
    }
  };

  const deleteAccount = async (account) => {
    const targetDocId = account?.id || account?.uid;
    if (!targetDocId) return;

    try {
      await deleteDoc(doc(db, "users", targetDocId));
      showToast("تم حذف الحساب بنجاح.", "success");
    } catch (error) {
      console.error("deleteAccount error:", error);
      showToast("فشل حذف الحساب.", "error");
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-6 text-slate-800">
      <div className="bg-white rounded-3xl shadow-lg border border-slate-200 p-6 mb-6">
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            Staff accounts
          </p>
          <h2 className="text-2xl font-black mt-2">إدارة حسابات موظفة الاستقبال</h2>
        </div>

        <form onSubmit={handleCreateAccount} className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">اسم الموظفة</label>
            <input
              type="text"
              name="fullName"
              value={form.fullName}
              onChange={handleChange}
              placeholder="اسم الموظفة"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">البريد الإلكتروني</label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="reception@example.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">كلمة المرور</label>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-blue-400"
            />
          </div>

          <div className="md:col-span-3 flex items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-md hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "جاري الإنشاء..." : "إنشاء حساب جديد"}
            </button>
            {error && <p className="text-sm font-bold text-red-600">{error}</p>}
          </div>
        </form>
      </div>

      <div className="bg-white rounded-3xl shadow-lg border border-slate-200 p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-xl font-black">قائمة الحسابات</h3>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
            {accounts.length} حساب
          </span>
        </div>

        <div className="space-y-3">
          {accounts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-5 text-sm text-slate-500">
              لا توجد حسابات موظفة الاستقبال حتى الآن.
            </div>
          ) : (
            accounts.map((account) => (
              <div
                key={account.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="text-base font-black text-slate-800">{account.displayName || "غير مسجل"}</p>
                  <p className="text-sm text-slate-500">{account.email}</p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleAccountStatus(account)}
                    className={`rounded-full px-3 py-2 text-xs font-black ${
                      account.isActive
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    }`}
                  >
                    {account.isActive ? "مفعل" : "معطل"}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteAccount(account)}
                    className="rounded-full bg-slate-200 px-3 py-2 text-xs font-black text-slate-700 hover:bg-slate-300"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default StaffAccounts;
