import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import useClientsStore from "../../store/clientsStore";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";

export default function ClientFilterBar() {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState(() => {
    const saved = localStorage.getItem("clients-sort-option");
    if (saved === "Last Visit" && !localStorage.getItem("migrated-sort-v1")) {
      localStorage.setItem("migrated-sort-v1", "true");
      return "Date Added";
    }
    return saved || "Date Added";
  });
  const [query, setQuery] = useState(
    () => localStorage.getItem("clients-search-query") || "",
  );
  const [loyaltyOnly, setLoyaltyOnly] = useState(
    () => localStorage.getItem("clients-loyalty-only") === "true",
  );
  const clients = useClientsStore((state) => state.clients);
  const applyClientFilters = useClientsStore((state) => state.applyClientFilters);

  const options = [
    { label: i18n.language?.startsWith('ar') ? 'تاريخ الإضافة' : 'Date Added', value: "Date Added" },
    { label: t('clients.sortOptions.lastVisit'), value: "Last Visit" },
    { label: t('clients.sortOptions.name'), value: "Name" },
    { label: t('clients.sortOptions.totalSpent'), value: "Total Spent" },
    { label: t('clients.sortOptions.appointments'), value: "Appointments" }
  ];

  useEffect(() => {
    localStorage.setItem("clients-sort-option", selected);
    localStorage.setItem("clients-loyalty-only", String(loyaltyOnly));
  }, [selected, loyaltyOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem("clients-search-query", query);
      applyClientFilters({
        query,
        sortName: selected,
        loyaltyOnly,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [query, selected, loyaltyOnly, clients, applyClientFilters]);

  return (
    <div className="clients-filter-controls flex w-full flex-col gap-3 md:flex-row md:items-center md:gap-4 flex-wrap">
      <div className="relative flex-1 min-w-[200px]">
        <Search
          size={18}
          className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          placeholder={t('clients.searchPlaceholder')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="client-search-input h-11 w-full rounded-xl border border-slate-300 bg-white ps-11 pe-10 text-sm shadow-sm transition duration-200 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        )}
      </div>

      <div className="flex w-full gap-2 md:w-auto md:shrink-0">
        <div className="relative flex-1 md:w-36 lg:w-40 md:flex-none">
          <ProSelect
            className="client-sort-select"
            options={options}
            value={selected}
            onChange={setSelected}
            placeholder={t('clients.sortBy')}
          />
        </div>

        <button
          type="button"
          onClick={() => setLoyaltyOnly((prev) => !prev)}
          aria-pressed={loyaltyOnly}
          className={`client-loyalty-filter h-11 shrink-0 rounded-xl border px-4 text-sm font-bold transition-all ${
            loyaltyOnly
              ? "border-amber-300 bg-amber-50 text-amber-700 shadow-sm"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          }`}
        >
          {t('clients.sortOptions.vip', 'Loyalty')}
        </button>
      </div>
    </div>
  );
}
