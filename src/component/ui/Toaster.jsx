import React from "react";
import useUiStore from "../../store/uiStore";
import { IoCheckmarkCircle, IoWarning, IoInformationCircle } from "react-icons/io5";
import "./ui.css";

const Toaster = () => {
  const toasts = useUiStore((state) => state.toasts);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" dir="ltr">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-item toast-${toast.type}`}>
          <div className="toast-icon">
            {toast.type === "success" && <IoCheckmarkCircle size={20} />}
            {toast.type === "warning" && <IoWarning size={20} className="text-amber-500" />}
            {toast.type === "error" && <IoWarning size={20} className="text-rose-500" />}
            {toast.type === "info" && <IoInformationCircle size={20} />}
          </div>
          <div className="toast-message" dir="auto">{toast.message}</div>
        </div>
      ))}
    </div>
  );
};

export default Toaster;
