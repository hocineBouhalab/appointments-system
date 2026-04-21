import { useState } from "react";
import ProSelect from "../ui/ProSelect";

const FiltreStatus = ({ onSelect }) => {
  const statusOptions = ["All Status", "confirmed", "pending", "cancelled"];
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
