import { useEffect } from "react";
import useServiceStore from "../../store/serviceStore";

const FiltreService = ({ onSelect }) => {
  const SERVICES = [
    "Web Development",
    "Mobile App",
    "UI/UX Design",
    "Consultation",
  ];

  const services = useServiceStore((state)=> state.services)
  const fetchService = useServiceStore((state)=> state.fetchService)

  useEffect(()=> {
    fetchService();
  }, [])

  return (
    <div className="filter-container">
      <div className="filter-relative">
        <select
          className="filter-select"
          onChange={(e) => onSelect(e.target.value)}
        >
          <option className="py-2" selected>
            All Service
          </option>
          {services &&
            services.map((ser, index) => (
              <option key={index} className="py-2">
                {ser.name.charAt(0).toUpperCase() + ser.name.slice(1)}
              </option>
            ))}
        </select>

        <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};

export default FiltreService;
