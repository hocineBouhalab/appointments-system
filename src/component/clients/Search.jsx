import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import useClientsStore from "../../store/clientsStore";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";

export default function ClientFilterBar() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(
    () => localStorage.getItem("clients-sort-option") || "Last Visit",
  );
  const [query, setQuery] = useState(
    () => localStorage.getItem("clients-search-query") || "",
  );
  const searchClients = useClientsStore((state) => state.searchClients);
  const sortFilteredClients = useClientsStore(
    (state) => state.sortFilteredClients,
  );

  const options = [
    { label: t('clients.sortOptions.lastVisit'), value: "Last Visit" },
    { label: t('clients.sortOptions.name'), value: "Name" },
    { label: t('clients.sortOptions.totalSpent'), value: "Total Spent" },
    { label: t('clients.sortOptions.appointments'), value: "Appointments" },
    { label: t('clients.sortOptions.vip'), value: "VIP" }
  ];

  useEffect(() => {
    localStorage.setItem("clients-sort-option", selected);
    sortFilteredClients(selected);
  }, [selected, sortFilteredClients]);

  useEffect(() => {
    const timer = setTimeout(() => {
      searchClients(query);
      localStorage.setItem("clients-search-query", query);
    }, 250);

    return () => clearTimeout(timer);
  }, [query, searchClients]);

  return (
    <div className="flex w-full flex-row items-center gap-2 md:gap-4">
      <div className="relative flex-1 min-w-[10px]">
        <Search
          size={18}
          className="absolute start-4 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          placeholder={t('clients.searchPlaceholder')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-11 w-full rounded-xl border border-slate-300 bg-white ps-11 pe-10 text-sm shadow-sm transition duration-200 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-100"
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

      <div className="relative w-32 md:w-36 lg:w-40 shrink-0">
        <ProSelect
          options={options}
          value={selected}
          onChange={setSelected}
          placeholder={t('clients.sortBy')}
        />
      </div>
    </div>
  );
}
