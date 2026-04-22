import React from "react";
import useUiStore from "../../store/uiStore";
import { IoWarningOutline } from "react-icons/io5";
import "./ui.css";

const ConfirmModal = () => {
  const { confirmDialog, closeConfirm } = useUiStore();

  if (!confirmDialog) return null;

  return (
    <div className="confirm-overlay">
      <div className="confirm-modal">
        <div className="confirm-content">
          <div className="confirm-icon icon-warning">
            <IoWarningOutline size={28} />
          </div>
          <h3 className="confirm-title">{confirmDialog.title}</h3>
          <p className="confirm-text">{confirmDialog.text}</p>
        </div>
        <div className="confirm-actions">
          <button 
            type="button" 
            className="confirm-btn btn-cancel cursor-pointer" 
            onClick={confirmDialog.onCancel || closeConfirm}
          >
            {confirmDialog.cancelButtonText}
          </button>
          <button 
            type="button" 
            className="confirm-btn btn-confirm cursor-pointer" 
            onClick={confirmDialog.onConfirm}
          >
            {confirmDialog.confirmButtonText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
