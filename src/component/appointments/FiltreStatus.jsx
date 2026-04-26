import { useState } from "react";
import ProSelect from "../ui/ProSelect";
import { useTranslation } from "react-i18next";

const FiltreStatus = ({ onSelect }) => {
  const { t } = useTranslation();
  const statusOptions = [
    { label: t('appointments.allStatus'), value: "All Status" },
    { label: t('dashboard.confirmed'), value: "confirmed" },
    { label: t('dashboard.pending'), value: "pending" },
    { label: t('dashboard.cancelled'), value: "cancelled" },
  ];
  const [selectedStatus, setSelectedStatus] = useState("All Status");

  return (
    <div className="filter-container">
      <div className="filter-relative">
        <ProSelect
          options={statusOptions}
          value={selectedStatus}
          onChange={(value) => {
            setSelectedStatus(value);
            onSelect(value);
          }}
          className="w-42"
        />
      </div>
    </div>
  );
};

export default FiltreStatus;
