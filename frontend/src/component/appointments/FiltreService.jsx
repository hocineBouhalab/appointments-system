import { useEffect, useMemo, useState } from "react";
import useServiceStore from "../../store/serviceStore";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";

const FiltreService = ({ onSelect, setService }) => {
  const { t, i18n } = useTranslation();
  const [selectedService, setSelectedService] = useState("All Service");

  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  const serviceOptions = useMemo(() => {
    const allOptions = [{ label: t('appointments.allService'), value: "All Service" }];
    const mappedServices = (services || []).map((service) => ({
      label: i18n.language?.startsWith('ar') && service.name_ar ? service.name_ar : (service.name.charAt(0).toUpperCase() + service.name.slice(1)),
      value: service.name.charAt(0).toUpperCase() + service.name.slice(1),
    }));
    return [...allOptions, ...mappedServices];
  }, [services, t, i18n.language]);

  return (
    <div className="filter-container">
      <div className="filter-relative">
        <ProSelect
          options={serviceOptions}
          value={selectedService}
          onChange={(value) => {
            setSelectedService(value);
            if (onSelect) onSelect(value);
            if (setService) setService(value);
          }}
          className="w-46"
        />
      </div>
    </div>
  );
};

export default FiltreService;
