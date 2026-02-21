import { useEffect, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import useClientsStore from "../../store/clientsStore";

export default function ClientFilterBar() {
  const [selected, setSelected] = useState("Last Visit");
  const [open, setOpen] = useState(false);
  const searchClients = useClientsStore((state) => state.searchClients);
  const sortFiltredClients = useClientsStore(
    (state) => state.sortFiltredClients,
  );

  const options = ["Last Vist" , "Name", "Total Spent", "Appointments"];

  useEffect(() => {
    sortFiltredClients(selected);
  }, [selected]);

  return (
    <div className="flex items-center justify-between gap-6 w-full">
      {/* 🔎 Search Bar */}
      <div className="relative flex-1 w-[60%]">
        <Search
          size={18}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          placeholder="Search clients..."
          onChange={(e) => searchClients(e.target.value)}
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-300 bg-white shadow-sm 
                     focus:outline-none
                     transition duration-200"
        />
      </div>

      {/* 🎯 Custom Select */}
      <div className="relative w-28 md:w-40 lg:w-64">
        <div
          onClick={() => setOpen(!open)}
          className="flex items-center justify-between bg-white border border-gray-300 
                     rounded-xl px-4 py-3 cursor-pointer shadow-sm hover:shadow-md 
                     transition duration-200 text-[12px] md:text-[13px] lg:text-[15px] "
        >
          <span className="text-gray-800 font-medium">{selected}</span>
          <ChevronDown
            size={18}
            className={`transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </div>

        {open && (
          <div
            className="absolute mt-2 w-full bg-white border border-gray-200 
                          rounded-xl shadow-lg overflow-hidden z-50"
          >
            {options.map((option) => (
              <div
                key={option}
                onClick={() => {
                  setSelected(option);
                  setOpen(false);
                }}
                className="px-4 py-3 hover:bg-indigo-50 hover:text-indigo-600 
                           cursor-pointer transition duration-150"
              >
                {option}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
