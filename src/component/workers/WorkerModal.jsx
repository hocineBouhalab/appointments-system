import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { X, Users, Briefcase } from "lucide-react";
import useWorkersStore from "../../store/workersStore";
import useServiceStore from "../../store/serviceStore";
import useAuthStore from "../../store/useAuthStore";
import { useTranslation } from "react-i18next";

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const WorkerModal = () => {
  const { t, i18n } = useTranslation();
  const toggleWorkerModul = useWorkersStore((state) => state.toggleWorkerModul);
  const addWorker = useWorkersStore((state) => state.addWorker);
  const editingWorker = useWorkersStore((state) => state.editingWorker);
  const setEditingWorker = useWorkersStore((state) => state.setEditingWorker);
  const updateWorker = useWorkersStore((state) => state.updateWorker);
  const user = useAuthStore((state) => state.user);

  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const activeServices = services.filter((s) => s.isActive === true);

  const [worker, setWorker] = useState({
    name: "",
    name_en: "",
    phone: "",
    specializations: [],
    isActive: true,
    workingDays: {
      Monday: true,
      Tuesday: true,
      Wednesday: true,
      Thursday: true,
      Friday: false,
      Saturday: true,
      Sunday: false,
    },
  });

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  useEffect(() => {
    if (editingWorker) {
      setWorker({
        name: editingWorker.name || "",
        name_en: editingWorker.name_en || "",
        phone: editingWorker.phone || "",
        specializations: editingWorker.specializations || [],
        isActive: editingWorker.isActive ?? true,
        workingDays: editingWorker.workingDays || {
          Monday: true, Tuesday: true, Wednesday: true, Thursday: true,
          Friday: false, Saturday: true, Sunday: false,
        },
      });
    }
  }, [editingWorker]);

  const handleClose = () => {
    setEditingWorker(null);
    toggleWorkerModul();
  };

  const toggleSpecialization = (serviceId) => {
    setWorker((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(serviceId)
        ? prev.specializations.filter((id) => id !== serviceId)
        : [...prev.specializations, serviceId],
    }));
  };

  const toggleDay = (day) => {
    setWorker((prev) => ({
      ...prev,
      workingDays: {
        ...prev.workingDays,
        [day]: !prev.workingDays[day],
      },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!worker.name.trim()) return;

    if (editingWorker) {
      await updateWorker(editingWorker.id, worker);
    } else {
      await addWorker(worker);
    }
    handleClose();
  };

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-200 custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-violet-50 rounded-lg">
              <Users size={20} className="text-violet-600" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">
              {editingWorker
                ? t('common.edit') + " " + (i18n.language?.startsWith('ar') ? editingWorker.name : (editingWorker.name_en || editingWorker.name))
                : t('workers.addWorker')}
            </h2>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-slate-50 rounded-full transition-colors group">
            <X size={20} className="text-slate-400 cursor-pointer group-hover:text-slate-600" />
          </button>
        </div>

        {/* Body */}
        <form className="p-6 space-y-5" onSubmit={handleSubmit}>
          {/* Names */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">
                {t('workers.workerName')} (العربية)
              </label>
              <input
                required
                type="text"
                dir="rtl"
                placeholder="مثال: فاطمة"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-600 outline-none text-slate-800"
                value={worker.name}
                onChange={(e) => setWorker({ ...worker, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">
                {t('workers.workerName')} (English)
              </label>
              <input
                type="text"
                placeholder="Example: Fatima"
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-600 outline-none text-slate-800"
                value={worker.name_en}
                onChange={(e) => setWorker({ ...worker, name_en: e.target.value })}
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="flex items-center gap-1 text-sm font-bold text-slate-700 mb-2">
              {t('modal.phone')}
              <span className="text-[10px] font-normal text-gray-400">({t('modal.optional')})</span>
            </label>
            <input
              type="number"
              placeholder="966xxxxxxxxx"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-600 outline-none text-slate-800"
              value={worker.phone}
              onChange={(e) => setWorker({ ...worker, phone: e.target.value })}
            />
          </div>

          {/* Specializations */}
          <div>
            <label className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
              <Briefcase size={16} className="text-violet-600" />
              {t('workers.specializations')}
            </label>
            <p className="text-xs text-slate-400 mb-2">{t('workers.specializationsHint')}</p>
            {activeServices.length === 0 ? (
              <div className="p-4 bg-slate-50 text-slate-400 rounded-lg text-center border border-slate-200 text-sm">
                {t('services.noServicesFound')}
              </div>
            ) : (
              <div className="service-checkbox-grid">
                {activeServices.map((srv) => {
                  const isSelected = worker.specializations.includes(srv.id);
                  return (
                    <label
                      key={srv.id}
                      className={`service-checkbox-item ${isSelected ? 'selected' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSpecialization(srv.id)}
                      />
                      <span className="truncate">
                        {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Working Days */}
          <div>
            <label className="text-sm font-bold text-slate-700 mb-2 block">
              {t('workers.workingDays')}
            </label>
            <div className="working-days-grid">
              {DAYS.map((day) => (
                <label
                  key={day}
                  className={`day-chip ${worker.workingDays[day] ? 'active' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={worker.workingDays[day] || false}
                    onChange={() => toggleDay(day)}
                  />
                  {t(`settings.days.${day}`, day)}
                </label>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center gap-3 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 py-3 px-4 border border-slate-200 text-slate-600 font-bold rounded-xl cursor-pointer hover:bg-slate-50 transition-all"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 cursor-pointer bg-violet-600 text-white font-bold rounded-xl shadow-lg shadow-violet-100 hover:bg-violet-700 active:scale-[0.98] transition-all"
            >
              {t('workers.saveWorker')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default WorkerModal;
