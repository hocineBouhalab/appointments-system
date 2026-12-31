import React, { useEffect, useState } from "react";
import { MoreHorizontal, Trash2, Edit3 } from "lucide-react";
import useWorkersStore from "../../store/workersStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import { useTranslation } from "react-i18next";

const MAX_VISIBLE_SPECIALIZATIONS = 4;

const WorkerCard = () => {
  const { t, i18n } = useTranslation();
  const { showConfirm } = useUiStore();
  const [openMenuId, setOpenMenuId] = useState(null);
  const [expandedWorkerIds, setExpandedWorkerIds] = useState({});

  const toggleSpecializations = (workerId) => {
    setExpandedWorkerIds((previous) => ({
      ...previous,
      [workerId]: !previous[workerId],
    }));
  };

  const filteredWorkers = useWorkersStore((state) => state.filteredWorkers);
  const deleteWorker = useWorkersStore((state) => state.deleteWorker);
  const activeWorker = useWorkersStore((state) => state.activeWorker);
  const setEditingWorker = useWorkersStore((state) => state.setEditingWorker);
  const toggleWorkerModul = useWorkersStore((state) => state.toggleWorkerModul);

  const services = useServiceStore((state) => state.services);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.worker-menu-container')) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getServiceName = (serviceId) => {
    const srv = services.find((s) => s.id === serviceId);
    if (!srv) return serviceId;
    return i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name;
  };

  const handleDelete = (id) => {
    showConfirm({
      title: t('common.delete') + "?",
      text: t('workers.deleteConfirmText'),
      confirmButtonText: t('common.delete'),
      cancelButtonText: t('common.cancel'),
      onConfirm: () => deleteWorker(id),
    });
    setOpenMenuId(null);
  };

  const handleEdit = (worker) => {
    setEditingWorker(worker);
    toggleWorkerModul();
    setOpenMenuId(null);
  };

  if (!filteredWorkers || filteredWorkers.length === 0) {
    return (
      <div className="col-span-full py-16 text-center">
        <div className="w-20 h-20 bg-mahj-violet-tint rounded-2xl flex items-center justify-center mx-auto mb-4 border-2 border-dashed border-mahj-violet/20">
          <span className="text-3xl">👩‍💼</span>
        </div>
        <h3 className="text-lg font-bold text-mahj-ink mb-1">{t('workers.noWorkers')}</h3>
        <p className="text-sm text-mahj-muted">{t('workers.noWorkersDesc')}</p>
      </div>
    );
  }

  return (
    <>
      {filteredWorkers.map((w) => (
        <div
          key={w.id}
          className="bg-white border border-mahj-line rounded-2xl p-5 shadow-sm hover:shadow-lg transition-all duration-200"
        >
          {/* Header */}
          <div className="flex justify-between items-start mb-3 relative">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-mahj-violet flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-mahj-violet/20 overflow-hidden shrink-0">
                {w.photo ? (
                  <img src={w.photo} alt={w.name} className="w-full h-full object-cover" />
                ) : (
                  (w.name || "?").charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <h3 className="font-bold text-mahj-ink text-base">
                  {i18n.language?.startsWith('ar') ? w.name : (w.name_en || w.name)}
                </h3>
                {w.phone && (
                  <p className="text-xs text-mahj-muted font-medium mt-0.5" dir="ltr">{w.phone}</p>
                )}
              </div>
            </div>

            <div className="worker-menu-container">
              <button
                type="button"
                onClick={() => setOpenMenuId(openMenuId === w.id ? null : w.id)}
                className="text-mahj-muted hover:text-mahj-ink cursor-pointer p-1 rounded-full hover:bg-mahj-violet-tint transition-colors"
              >
                <MoreHorizontal size={20} />
              </button>

              {openMenuId === w.id && (
                <div className="absolute right-0 top-10 w-36 bg-white border border-mahj-line rounded-xl shadow-xl z-50 py-1 animate-in fade-in zoom-in duration-150">
                  <button
                    onClick={() => handleEdit(w)}
                    className="w-full px-4 py-2 text-sm text-mahj-ink-soft flex items-center gap-2 hover:bg-mahj-violet-tint transition-colors cursor-pointer"
                  >
                    <Edit3 size={16} className="text-mahj-violet" /> {t('common.edit')}
                  </button>
                  <button
                    onClick={() => handleDelete(w.id)}
                    className="w-full px-4 py-2 text-sm text-mahj-danger flex items-center gap-2 hover:bg-mahj-danger-bg transition-colors cursor-pointer"
                  >
                    <Trash2 size={16} /> {t('common.delete')}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Specializations */}
          <div className="mb-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-mahj-muted mb-2">{t('workers.specializations')}</p>
            <div className="flex flex-wrap gap-1.5">
              {(w.specializations || []).length === 0 ? (
                <span className="text-xs text-mahj-muted italic">{t('workers.noSpecializations')}</span>
              ) : (
                <>
                  {(expandedWorkerIds[w.id]
                    ? w.specializations
                    : w.specializations.slice(0, MAX_VISIBLE_SPECIALIZATIONS)
                  ).map((specId) => (
                    <span
                      key={specId}
                      className="spec-tag bg-mahj-violet-tint text-mahj-violet-dark border border-mahj-violet/20"
                    >
                      {getServiceName(specId)}
                    </span>
                  ))}
                  {w.specializations.length > MAX_VISIBLE_SPECIALIZATIONS && (
                    <button
                      type="button"
                      onClick={() => toggleSpecializations(w.id)}
                      className="text-xs font-bold text-mahj-violet-dark hover:text-mahj-violet underline underline-offset-2 cursor-pointer"
                      aria-expanded={Boolean(expandedWorkerIds[w.id])}
                    >
                      {expandedWorkerIds[w.id]
                        ? (i18n.language?.startsWith('ar') ? 'عرض أقل' : 'Show less')
                        : (i18n.language?.startsWith('ar')
                            ? `إظهار المزيد (+${w.specializations.length - MAX_VISIBLE_SPECIALIZATIONS})`
                            : `Show more (+${w.specializations.length - MAX_VISIBLE_SPECIALIZATIONS})`)}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Working Days */}
          <div className="mb-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-mahj-muted mb-2">{t('workers.workingDays')}</p>
            <div className="flex flex-wrap gap-1">
              {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => (
                <span
                  key={day}
                  className={`text-[10px] font-bold px-2 py-1 rounded transition-all ${
                    w.workingDays?.[day]
                      ? 'bg-mahj-ok-bg text-mahj-ok border border-mahj-ok/20'
                      : 'bg-mahj-paper text-mahj-muted border border-mahj-line opacity-60'
                  }`}
                >
                  {t(`settings.days.${day}`, day)}
                </span>
              ))}
            </div>
          </div>

          {/* Footer: Toggle */}
          <div className="flex justify-between items-center pt-3 border-t border-mahj-line-soft">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${
              w.isActive
                ? 'bg-mahj-ok-bg text-mahj-ok border border-mahj-ok/20'
                : 'bg-mahj-paper text-mahj-muted border border-mahj-line'
            }`}>
              {w.isActive ? t('services.active') : t('services.inactive')}
            </span>

            <button
              type="button"
              onClick={() => activeWorker(w.id, w.isActive)}
              className={`relative cursor-pointer inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                w.isActive ? "bg-mahj-violet" : "bg-mahj-line"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  w.isActive
                    ? i18n.language?.startsWith('ar') ? "-translate-x-6" : "translate-x-6"
                    : i18n.language?.startsWith('ar') ? "-translate-x-1" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>
      ))}
    </>
  );
};

export default WorkerCard;
