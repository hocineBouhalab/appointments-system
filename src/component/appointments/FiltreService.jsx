import { useEffect, useMemo, useState } from "react";
import useServiceStore from "../../store/serviceStore";
import ProSelect from "../ui/ProSelect";

const FiltreService = ({ onSelect }) => {
  const [selectedService, setSelectedService] = useState("All Service");

  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  const serviceOptions = useMemo(() => {
    const allOptions = [{ label: "All Service", value: "All Service" }];
    const mappedServices = (services || []).map((service) => ({
      label: service.name.charAt(0).toUpperCase() + service.name.slice(1),
      value: service.name.charAt(0).toUpperCase() + service.name.slice(1),
    }));
    return [...allOptions, ...mappedServices];
  }, [services]);

  return (
    <div className="filter-container">
      <div className="filter-relative">
        <ProSelect
          options={serviceOptions}
          value={selectedService}
          onChange={(value) => {
            setSelectedService(value);
            onSelect(value);
          }}
          className="w-46"
        />
      </div>
    </div>
  );
};

export default FiltreService;
