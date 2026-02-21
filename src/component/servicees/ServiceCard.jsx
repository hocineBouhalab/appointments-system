import React, { useEffect, useState } from "react";
import { MoreHorizontal, DollarSign, Clock, TrendingUp } from "lucide-react";
import useServiceStore from "../../store/serviceStore";
const ServiceCard = () => {
  const fetchService = useServiceStore((state) => state.fetchService);
  const services = useServiceStore((state) => state.services);
  const activeService = useServiceStore((state) => state.activeService);
  const filteredService = useServiceStore((state) => state.filteredService);

  useEffect(() => {
    fetchService();
    if (services) {
      console.log(services);
    }
  }, []);

  if (!filteredService || filteredService.length === 0) {
    return (
      <div className="col-span-full py-10 text-center text-gray-400 font-medium">
        No services found. Try adjusting your filters.
      </div>
    );
  }

  return (
    <>
      {filteredService &&
        filteredService.map((s) => (
          <div
            key={s.id}
            className="service-card bg-white border border-gray-100 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow w-full sm:w-[48%] lg:w-[38%]"
          >
            {/* Header: Title and Menu */}
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-bold text-gray-800 text-lg leading-tight">
                {s.name.charAt(0).toUpperCase() + s.name.slice(1)}
              </h3>
              <button className="text-gray-400 hover:text-gray-600">
                <MoreHorizontal size={20} />
              </button>
            </div>
            {/* Badge */}
            <div className="mb-4">
              <span className="bg-blue-50 text-blue-600 text-xs font-semibold px-3 py-1 rounded-full border border-blue-100">
                {s.category}
              </span>
            </div>
            {/* Description */}
            <p className="text-gray-500 text-sm mb-6 overflow-hidden line-clamp-2 wrap-break-words leading-relaxed w-full h-11">
              {s.description}
            </p>
            {/* Price and Time */}
            <div className="flex items-center gap-4 mb-6">
              <div className="flex items-center text-green-600 font-bold text-lg">
                <DollarSign size={18} />
                <span>{s.price}</span>
              </div>
              <div className="flex items-center text-gray-400 text-sm gap-1">
                <Clock size={16} />
                <span>3h</span>
              </div>
            </div>
            {/* Footer: Analytics and Toggle */}
            <div className="flex justify-between items-center pt-4 border-t border-gray-50">
              <div className="flex items-center gap-2 text-cyan-500">
                <TrendingUp size={16} />
                <span className="text-sm font-medium text-gray-600">
                  67 bookings
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-medium">
                  Active
                </span>
                <button
                  onClick={() => activeService(s.id, s.isActive)}
                  className={`relative cursor-pointer inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                    s.isActive ? "bg-blue-600" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      s.isActive ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        ))}
    </>
  );
};

export default ServiceCard;
