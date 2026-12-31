import {
  createElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Building2,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  CirclePlay,
  Clock3,
  Eye,
  EyeOff,
  Search,
  ShieldAlert,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { superAdminApi } from "../../api/superAdminApi";
import useAuthStore from "../../store/useAuthStore";

const PAGE_SIZE = 10;

const getErrorMessage = (error, fallback) =>
  error?.userMessage || error?.response?.data?.message || fallback;

const formatDate = (value, locale) =>
  value
    ? new Date(value).toLocaleDateString(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

const statusLabel = (status, text) =>
  ({
    active: text("نشط", "Active"),
    suspended: text("معلّق", "Suspended"),
    disabled: text("مؤرشف", "Archived"),
  })[status] || status;

export default function SuperAdminPage() {
  const { i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith("ar");
  const locale = isArabic ? "ar-SA" : "en-US";
  const text = useCallback((ar, en) => (isArabic ? ar : en), [isArabic]);
  const logout = useAuthStore((state) => state.logout);

  const [overview, setOverview] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [auditLogs, setAuditLogs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [details, setDetails] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [plan, setPlan] = useState("trial");
  const [expiryDate, setExpiryDate] = useState("");
  const [landingOrder, setLandingOrder] = useState(0);
  const [showOnLanding, setShowOnLanding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [busyAction, setBusyAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const money = useMemo(
    () => (value, currency = "SAR") =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency || "SAR",
        maximumFractionDigits: 0,
      }).format(Number(value || 0)),
    [locale],
  );

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const [summary, pageData, auditData] = await Promise.all([
        superAdminApi.getOverview(),
        superAdminApi.getAccounts({
          page: pagination.page,
          pageSize: PAGE_SIZE,
          search: search.trim() || undefined,
          status: statusFilter || undefined,
        }),
        superAdminApi.getAuditLog(30),
      ]);
      setOverview(summary);
      setAccounts(pageData.accounts || []);
      setPagination(pageData.pagination);
      setAuditLogs(auditData || []);
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          text("تعذّر تحميل بيانات المنصة.", "Could not load platform data."),
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [pagination.page, search, statusFilter, text]);

  const loadDetails = useCallback(async () => {
    if (!selectedId) {
      setDetails(null);
      return;
    }

    setDetailsLoading(true);
    try {
      const result = await superAdminApi.getAccount(selectedId);
      setDetails(result);
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          text("تعذّر تحميل تفاصيل الحساب.", "Could not load account details."),
        ),
      );
    } finally {
      setDetailsLoading(false);
    }
  }, [selectedId, text]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDirectory();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loadDirectory]);

  useEffect(() => {
    let active = true;
    if (!selectedId) {
      setDetails(null);
      return undefined;
    }

    setDetailsLoading(true);
    superAdminApi
      .getAccount(selectedId)
      .then((result) => {
        if (active) setDetails(result);
      })
      .catch((error) => {
        if (active) {
          setErrorMessage(
            getErrorMessage(
              error,
              text("تعذّر تحميل تفاصيل الحساب.", "Could not load account details."),
            ),
          );
        }
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedId, text]);

  useEffect(() => {
    if (!details?.account) return;
    setPlan(details.account.owner.subscriptionPlan || "trial");
    setExpiryDate(
      details.account.owner.subscriptionExpiresAt
        ? details.account.owner.subscriptionExpiresAt.slice(0, 10)
        : "",
    );
    setLandingOrder(details.account.landingOrder || 0);
    setShowOnLanding(details.account.showOnLanding);
  }, [details]);

  const refreshAfterAction = async () => {
    await loadDirectory();
    await loadDetails();
  };

  const updateStatus = async (account, action) => {
    if (
      action === "archive" &&
      !window.confirm(
        text(
          "سيتم تعطيل الحساب وإخفاؤه مع الاحتفاظ بكل بياناته. هل تريد المتابعة؟",
          "This disables and hides the account while preserving its data. Continue?",
        ),
      )
    ) {
      return;
    }

    const actionKey = `${account.id}:${action}`;
    setBusyAction(actionKey);
    setErrorMessage("");
    try {
      await superAdminApi.updateAccountStatus(account.id, action);
      setSelectedId(account.id);
      await refreshAfterAction();
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          text("تعذّر تحديث حالة الحساب.", "Could not update account status."),
        ),
      );
    } finally {
      setBusyAction("");
    }
  };

  const saveSubscription = async (event) => {
    event.preventDefault();
    if (!details?.account) return;

    setBusyAction("subscription");
    setErrorMessage("");
    try {
      await superAdminApi.updateSubscription(details.account.id, {
        subscriptionPlan: plan,
        subscriptionExpiresAt: expiryDate
          ? new Date(`${expiryDate}T23:59:59`).toISOString()
          : null,
      });
      await refreshAfterAction();
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          text("تعذّر حفظ الباقة.", "Could not save subscription."),
        ),
      );
    } finally {
      setBusyAction("");
    }
  };

  const saveLanding = async () => {
    if (!details?.account) return;

    setBusyAction("landing");
    setErrorMessage("");
    try {
      await superAdminApi.updateLanding(details.account.id, {
        showOnLanding,
        landingOrder: Number(landingOrder),
      });
      await refreshAfterAction();
    } catch (error) {
      setErrorMessage(
        getErrorMessage(
          error,
          text(
            "تعذّر تحديث الظهور في الصفحة الرئيسية.",
            "Could not update homepage visibility.",
          ),
        ),
      );
    } finally {
      setBusyAction("");
    }
  };

  const metricCards = [
    {
      title: text("كل الحسابات", "All accounts"),
      value: overview?.totalAccounts ?? "—",
      icon: Building2,
      tint: "bg-violet-50 text-violet-700",
    },
    {
      title: text("الحسابات النشطة", "Active accounts"),
      value: overview?.activeAccounts ?? "—",
      icon: Check,
      tint: "bg-emerald-50 text-emerald-700",
    },
    {
      title: text("الحسابات المعلّقة", "Suspended accounts"),
      value: overview?.suspendedAccounts ?? "—",
      icon: ShieldAlert,
      tint: "bg-amber-50 text-amber-700",
    },
    {
      title: text("الحسابات المؤرشفة", "Archived accounts"),
      value: overview?.archivedAccounts ?? "—",
      icon: EyeOff,
      tint: "bg-slate-100 text-slate-700",
    },
    {
      title: text("كل الحجوزات", "All appointments"),
      value: overview?.totalAppointments ?? "—",
      icon: CalendarDays,
      tint: "bg-blue-50 text-blue-700",
    },
    {
      title: text("كل العملاء", "All clients"),
      value: overview?.totalClients ?? "—",
      icon: UsersRound,
      tint: "bg-pink-50 text-pink-700",
    },
  ];

  const selectedAccount = details?.account;
  const selectedOwner = selectedAccount?.owner;
  const selectedMetrics = details?.metrics;

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="min-h-screen bg-[#f5f6fa] px-4 py-5 text-[#171a2b] sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-violet-700">
              MAHJZ · PLATFORM
            </p>
            <h1 className="text-2xl font-black sm:text-3xl">
              {text("إدارة المنصة", "Platform administration")}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {text(
                "إدارة حسابات الصالونات ومتابعة النشاط.",
                "Manage salon accounts and monitor platform activity.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            {text("تسجيل الخروج", "Sign out")}
          </button>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        <section
          aria-label={text("ملخص المنصة", "Platform overview")}
          className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >
          {metricCards.map(({ title, value, icon: Icon, tint }) => (
            <article
              key={title}
              className="flex min-h-[112px] items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <p className="text-sm font-semibold text-slate-500">{title}</p>
                <p className="mt-2 text-2xl font-black tabular-nums">{value}</p>
              </div>
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${tint}`}>
                {createElement(Icon, { size: 20 })}
              </span>
            </article>
          ))}
        </section>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,0.9fr)]">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
              <div>
                <h2 className="text-lg font-extrabold">
                  {text("حسابات الصالونات", "Salon accounts")}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {pagination.total} {text("حساب", "accounts")}
                </p>
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <label className="relative min-w-[190px] flex-1 sm:flex-none">
                  <Search
                    size={16}
                    className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPagination((current) => ({ ...current, page: 1 }));
                    }}
                    placeholder={text("ابحث بالصالون أو البريد", "Search salon or email")}
                    aria-label={text("بحث الحسابات", "Search accounts")}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white ps-9 pe-3 text-sm outline-none focus:border-violet-400"
                  />
                </label>
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value);
                    setPagination((current) => ({ ...current, page: 1 }));
                  }}
                  aria-label={text("تصفية حسب الحالة", "Filter by status")}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-violet-400"
                >
                  <option value="">{text("كل الحالات", "All statuses")}</option>
                  <option value="active">{text("نشط", "Active")}</option>
                  <option value="suspended">{text("معلّق", "Suspended")}</option>
                  <option value="disabled">{text("مؤرشف", "Archived")}</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] border-collapse text-start text-sm">
                <thead className="bg-slate-50 text-xs font-bold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{text("الحساب", "Account")}</th>
                    <th className="px-3 py-3">{text("الحالة", "Status")}</th>
                    <th className="px-3 py-3">{text("الحجوزات", "Bookings")}</th>
                    <th className="px-3 py-3">{text("العملاء", "Clients")}</th>
                    <th className="px-3 py-3">{text("قيمة المؤكد", "Confirmed value")}</th>
                    <th className="px-3 py-3">{text("قيمة المكتمل", "Completed value")}</th>
                    <th className="px-4 py-3">{text("إجراء", "Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts.map((account) => {
                    const isSelected = selectedId === account.id;
                    const isActive = account.owner.accountStatus === "active";
                    const action = isActive ? "suspend" : "reactivate";
                    const metrics = account.metrics;
                    return (
                      <tr
                        key={account.id}
                        className={isSelected ? "bg-violet-50/60" : "hover:bg-slate-50"}
                      >
                        <td className="max-w-[260px] px-4 py-3">
                          <button
                            type="button"
                            onClick={() => setSelectedId(account.id)}
                            className="block max-w-full text-start"
                          >
                            <span className="block truncate font-extrabold text-slate-900">
                              {account.name || account.owner.displayName || "—"}
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500">
                              {account.owner.email}
                            </span>
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : account.owner.accountStatus === "suspended"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {statusLabel(account.owner.accountStatus, text)}
                          </span>
                          {account.showOnLanding && (
                            <span className="ms-1 inline-flex text-violet-700" title={text("ظاهر في الصفحة الرئيسية", "Featured on homepage")}>
                              <Eye size={14} />
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 tabular-nums">{metrics.appointmentCount}</td>
                        <td className="px-3 py-3 tabular-nums">{account._count.clients}</td>
                        <td className="px-3 py-3 tabular-nums">
                          {money(metrics.confirmedRevenue, account.owner.currency)}
                        </td>
                        <td className="px-3 py-3 tabular-nums">
                          {money(metrics.completedRevenue, account.owner.currency)}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => void updateStatus(account, action)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-white disabled:opacity-50"
                          >
                            {isActive ? <CirclePause size={14} /> : <CirclePlay size={14} />}
                            {isActive
                              ? text("تعليق", "Suspend")
                              : text("تفعيل", "Reactivate")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {!loading && accounts.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        {text("ماكان حتى حساب مطابق.", "No matching accounts.")}
                      </td>
                    </tr>
                  )}
                  {loading && (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                        {text("جارٍ تحميل الحسابات…", "Loading accounts…")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
              <span className="text-slate-500">
                {text("صفحة", "Page")} {pagination.page} / {Math.max(pagination.totalPages, 1)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() =>
                    setPagination((current) => ({ ...current, page: current.page - 1 }))
                  }
                  aria-label={text("الصفحة السابقة", "Previous page")}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  {isArabic ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() =>
                    setPagination((current) => ({ ...current, page: current.page + 1 }))
                  }
                  aria-label={text("الصفحة التالية", "Next page")}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 disabled:opacity-40"
                >
                  {isArabic ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
                </button>
              </div>
            </div>
          </section>

          <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {!selectedId ? (
              <div className="py-12 text-center">
                <Building2 size={30} className="mx-auto text-slate-300" />
                <p className="mt-3 font-bold text-slate-600">
                  {text("اختار حساب لعرض التفاصيل", "Select an account to see details")}
                </p>
              </div>
            ) : detailsLoading || !selectedAccount ? (
              <p className="py-12 text-center text-sm text-slate-500">
                {text("جارٍ تحميل التفاصيل…", "Loading details…")}
              </p>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-violet-700">
                      {text("تفاصيل الحساب", "Account details")}
                    </p>
                    <h2 className="mt-1 truncate text-xl font-black">
                      {selectedAccount.name || selectedOwner.displayName || "—"}
                    </h2>
                    <p className="mt-1 truncate text-sm text-slate-500">{selectedOwner.email}</p>
                    {selectedOwner.phone && (
                      <p className="mt-1 text-xs text-slate-500">{selectedOwner.phone}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                      selectedOwner.accountStatus === "active"
                        ? "bg-emerald-50 text-emerald-700"
                        : selectedOwner.accountStatus === "suspended"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {statusLabel(selectedOwner.accountStatus, text)}
                  </span>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-3">
                  {[
                    [text("كل الحجوزات", "Appointments"), selectedMetrics.appointmentCount],
                    [text("العملاء", "Clients"), selectedMetrics.clientCount],
                    [text("الفريق", "Staff"), selectedMetrics.staffCount],
                    [text("الخدمات", "Services"), selectedMetrics.serviceCount],
                    [
                      text("إيراد المؤكد", "Confirmed value"),
                      money(selectedMetrics.confirmedRevenue, selectedOwner.currency),
                    ],
                    [
                      text("إيراد المكتمل", "Completed revenue"),
                      money(selectedMetrics.completedRevenue, selectedOwner.currency),
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-slate-50 p-3">
                      <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                      <dd className="mt-1 font-extrabold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  {text(
                    "القيم محسوبة من أسعار الحجوزات حسب حالتها، ولا تعني مدفوعات محصّلة.",
                    "Values use appointment prices by status; they do not represent captured payments.",
                  )}
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {[
                    ["pending", text("معلّق", "Pending")],
                    ["confirmed", text("مؤكد", "Confirmed")],
                    ["completed", text("مكتمل", "Completed")],
                    ["cancelled", text("ملغى", "Cancelled")],
                    ["no_show", text("لم يحضر", "No-show")],
                  ].map(([status, label]) => (
                    <div key={status} className="rounded-lg border border-slate-100 px-3 py-2 text-xs">
                      <span className="text-slate-500">{label}</span>
                      <span className="ms-2 font-extrabold tabular-nums">
                        {selectedMetrics.appointmentStatuses[status] || 0}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {text("تاريخ الإنشاء", "Created")}: {formatDate(selectedOwner.createdAt, locale)}
                  </span>
                  {selectedAccount.slug && (
                    <a
                      href={`/book/${selectedAccount.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-violet-700 hover:underline"
                    >
                      {text("فتح صفحة الحجز", "Open booking page")}
                    </a>
                  )}
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() =>
                      void updateStatus(
                        selectedAccount,
                        selectedOwner.accountStatus === "active"
                          ? "suspend"
                          : "reactivate",
                      )
                    }
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 text-sm font-bold text-white disabled:opacity-50"
                  >
                    {selectedOwner.accountStatus === "active"
                      ? text("تعليق الحساب", "Suspend account")
                      : text("إعادة التفعيل", "Reactivate")}
                  </button>
                  <button
                    type="button"
                    disabled={
                      Boolean(busyAction) ||
                      selectedOwner.accountStatus === "disabled"
                    }
                    onClick={() => void updateStatus(selectedAccount, "archive")}
                    className="min-h-10 rounded-xl border border-rose-200 px-3 text-sm font-bold text-rose-700 disabled:opacity-50"
                  >
                    {text("أرشفة الحساب", "Archive account")}
                  </button>
                </div>

                <form onSubmit={saveSubscription} className="mt-6 border-t border-slate-100 pt-5">
                  <h3 className="font-extrabold">
                    {text("الخطة ومدة التجربة", "Plan and trial")}
                  </h3>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <label className="text-xs font-semibold text-slate-500">
                      {text("الخطة", "Plan")}
                      <select
                        value={plan}
                        onChange={(event) => setPlan(event.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold text-slate-800"
                      >
                        <option value="trial">{text("تجريبي", "Trial")}</option>
                        <option value="monthly">{text("شهري", "Monthly")}</option>
                        <option value="yearly">{text("سنوي", "Yearly")}</option>
                      </select>
                    </label>
                    <label className="text-xs font-semibold text-slate-500">
                      {text("تاريخ الانتهاء", "Expiry date")}
                      <input
                        type="date"
                        value={expiryDate}
                        onChange={(event) => setExpiryDate(event.target.value)}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-2 text-sm font-bold text-slate-800"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={Boolean(busyAction)}
                    className="mt-3 h-10 w-full rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50"
                  >
                    {text("حفظ الخطة", "Save plan")}
                  </button>
                </form>

                <div className="mt-5 border-t border-slate-100 pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {showOnLanding ? (
                        <Eye size={17} className="text-violet-700" />
                      ) : (
                        <EyeOff size={17} className="text-slate-400" />
                      )}
                      <div>
                        <p className="text-sm font-extrabold">
                          {text("الظهور في الصفحة الرئيسية", "Homepage feature")}
                        </p>
                        <p className="text-xs text-slate-500">
                          {text("تظهر أول 3 صالونات النشطة فقط.", "Only the first 3 active salons are shown.")}
                        </p>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold">
                      <span>{text("الترتيب", "Order")}</span>
                      <input
                        type="number"
                        min="0"
                        max="10000"
                        value={landingOrder}
                        onChange={(event) => setLandingOrder(event.target.value)}
                        className="h-9 w-16 rounded-lg border border-slate-200 px-2 text-center"
                      />
                    </label>
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      checked={showOnLanding}
                      disabled={
                        selectedOwner.accountStatus !== "active" &&
                        !showOnLanding
                      }
                      onChange={(event) => setShowOnLanding(event.target.checked)}
                      className="h-4 w-4 accent-violet-700"
                    />
                    {text("إظهار هذا الصالون في الصفحة الرئيسية", "Show this salon on the homepage")}
                  </label>
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => void saveLanding()}
                    className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 text-sm font-bold text-violet-800 disabled:opacity-50"
                  >
                    {text("حفظ إعدادات الظهور", "Save homepage settings")}
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>

        <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
            <Clock3 size={18} className="text-violet-700" />
            <div>
              <h2 className="font-extrabold">{text("سجل تغييرات المشرف", "Admin audit log")}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {text("آخر التغييرات على الحسابات والخطط والظهور.", "Recent account, plan, and homepage changes.")}
              </p>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-800">
                    {entry.targetBusinessName || text("حساب", "Account")} · {entry.action}
                  </p>
                  <p className="text-xs text-slate-500">
                    {entry.actorEmail} · {formatDate(entry.createdAt, locale)}
                  </p>
                </div>
                {selectedId === entry.targetBusinessId && (
                  <span className="text-xs font-semibold text-violet-700">
                    {text("الحساب المحدد", "Selected account")}
                  </span>
                )}
              </div>
            ))}
            {!loading && auditLogs.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-slate-500">
                {text("لا توجد تغييرات مسجلة بعد.", "No changes have been recorded yet.")}
              </p>
            )}
          </div>
        </section>

        <p className="mt-4 text-center text-xs text-slate-400">
          {text(
            "الأرشفة توقف الدخول والظهور العام وتحتفظ ببيانات الحساب.",
            "Archiving blocks login and public listing while preserving account data.",
          )}
        </p>
      </div>
    </div>
  );
}
