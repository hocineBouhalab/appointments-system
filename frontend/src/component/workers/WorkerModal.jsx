import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { X, Users, Briefcase, Camera, Image as ImageIcon, Trash2 } from "lucide-react";
import useWorkersStore from "../../store/workersStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import { workersService } from "../../services/workersService";
import { useTranslation } from "react-i18next";
import useAnalyticsStore from "../../store/analyticsStore";

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const createWorkerState = (editingWorker = null) => ({
  name: editingWorker?.name || "",
  name_en: editingWorker?.name_en || "",
  phone: editingWorker?.phone || "",
  specializations: editingWorker?.specializations || [],
  isActive: editingWorker?.isActive ?? true,
  workingDays: editingWorker?.workingDays || {
    Monday: true,
    Tuesday: true,
    Wednesday: true,
    Thursday: true,
    Friday: false,
    Saturday: true,
    Sunday: false,
  },
  photo: editingWorker?.photo || "",
});

const WorkerModal = () => {
  const { t, i18n } = useTranslation();
  const toggleWorkerModul = useWorkersStore((state) => state.toggleWorkerModul);
  const editingWorker = useWorkersStore((state) => state.editingWorker);
  const setEditingWorker = useWorkersStore((state) => state.setEditingWorker);

  const services = useServiceStore((state) => state.services);
  const fetchService = useServiceStore((state) => state.fetchService);
  const activeServices = services.filter((s) => s.isActive === true);

  const [worker, setWorker] = useState(() => createWorkerState(editingWorker));
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const fileInputRef = React.useRef(null);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  const compressImage = (file, maxWidth = 512, quality = 0.85) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/webp", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert(i18n.language?.startsWith('ar') ? 'الرجاء اختيار صورة صحيحة.' : 'Please select a valid image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert(i18n.language?.startsWith('ar') ? 'حجم الصورة يجب أن يكون أقل من 5 ميجابايت.' : 'Image must be less than 5MB.');
      return;
    }
    
    setIsUploadingPhoto(true);
    try {
      const base64 = await compressImage(file);
      setWorker((prev) => ({ ...prev, photo: base64 }));
    } catch (err) {
      console.error("Failed to compress image", err);
      alert(i18n.language?.startsWith('ar') ? 'فشل في رفع الصورة' : 'Failed to upload photo');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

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

    try {
      const now = new Date().toISOString();
      if (editingWorker) {
        await workersService.updateWorker(editingWorker.id, worker);
        useUiStore.getState().showToast(t("workers.updateSuccess", "تم تحديث بيانات العاملة"), "success");
      } else {
        await workersService.addWorker(worker, now);
        useUiStore.getState().showToast(t("workers.addSuccess", "تمت إضافة العاملة بنجاح"), "success");
      }
      useWorkersStore.getState().fetchWorkers();
      handleClose();
    } catch (err) {
      console.error("Worker submit failed:", err);
      useUiStore.getState().showToast(t("common.error", "حدث خطأ أثناء حفظ البيانات"), "error");
    }
  };

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-mahj-ink/45 backdrop-blur-sm">
      <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-mahj-line animate-in fade-in zoom-in duration-200 custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-mahj-line-soft">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-mahj-violet-tint rounded-lg">
              <Users size={20} className="text-mahj-violet" />
            </div>
            <h2 className="text-xl font-bold text-mahj-ink">
              {editingWorker
                ? t('common.edit') + " " + (i18n.language?.startsWith('ar') ? editingWorker.name : (editingWorker.name_en || editingWorker.name))
                : t('workers.addWorker')}
            </h2>
          </div>
          <button type="button" onClick={handleClose} className="p-2 hover:bg-mahj-violet-tint rounded-full transition-colors group">
            <X size={20} className="text-mahj-muted cursor-pointer group-hover:text-mahj-ink" />
          </button>
        </div>

        {/* Body */}
        <form className="p-6 space-y-5" onSubmit={handleSubmit}>
          
          {/* Photo Upload */}
          <div className="flex flex-col items-center justify-center mb-6">
            <div className="relative group">
              <div 
                onClick={() => !isUploadingPhoto && fileInputRef.current?.click()}
                className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full border-4 border-mahj-violet-tint flex items-center justify-center bg-mahj-paper cursor-pointer overflow-hidden shadow-lg transition-all ${isUploadingPhoto ? 'opacity-50' : 'group-hover:border-mahj-violet/20'}`}
              >
                {worker.photo ? (
                  <img src={worker.photo} alt="Worker Avatar" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon size={32} className="text-mahj-muted group-hover:text-mahj-violet transition-colors" />
                )}
                
                {/* Overlay on hover */}
                <div className="absolute inset-0 bg-slate-900/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera size={24} className="text-white mb-1" />
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                    {i18n.language?.startsWith('ar') ? 'تغيير الصورة' : 'Change'}
                  </span>
                </div>

                {isUploadingPhoto && (
                  <div className="absolute inset-0 bg-slate-900/40 flex items-center justify-center backdrop-blur-sm">
                    <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  </div>
                )}
              </div>

              {worker.photo && !isUploadingPhoto && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setWorker((prev) => ({ ...prev, photo: "" }));
                  }}
                  className="absolute -top-1 -right-1 bg-mahj-danger-bg hover:bg-mahj-danger-bg text-mahj-danger p-2 rounded-full shadow-sm transition-all z-10 cursor-pointer"
                  title={i18n.language?.startsWith('ar') ? 'حذف الصورة' : 'Remove Photo'}
                >
                  <Trash2 size={16} />
                </button>
              )}

              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handlePhotoChange} 
                accept="image/*" 
                className="hidden" 
              />
            </div>
          </div>

          {/* Names */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-mahj-ink-soft mb-2">
                {t('workers.workerName')} (العربية)
              </label>
              <input
                required
                type="text"
                dir="rtl"
                placeholder="مثال: فاطمة"
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                value={worker.name}
                onChange={(e) => setWorker({ ...worker, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-mahj-ink-soft mb-2">
                {t('workers.workerName')} (English)
              </label>
              <input
                type="text"
                placeholder="Example: Fatima"
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                value={worker.name_en}
                onChange={(e) => setWorker({ ...worker, name_en: e.target.value })}
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="flex items-center gap-1 text-sm font-bold text-mahj-ink-soft mb-2">
              {t('modal.phone')}
              <span className="text-[10px] font-normal text-mahj-muted">({t('modal.optional')})</span>
            </label>
            <input
              type="number"
              placeholder={(() => {
                const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
                const prefix = country === 'MA' ? '212' : '966';
                return `${prefix}xxxxxxxxx`;
              })()}
              className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
              value={worker.phone}
              onChange={(e) => setWorker({ ...worker, phone: e.target.value })}
            />
          </div>

          {/* Specializations */}
          <div>
            <label className="text-sm font-bold text-mahj-ink-soft mb-2 flex items-center gap-2">
              <Briefcase size={16} className="text-mahj-violet" />
              {t('workers.specializations')}
            </label>
            <p className="text-xs text-mahj-muted mb-2">{t('workers.specializationsHint')}</p>
            {activeServices.length === 0 ? (
              <div className="p-4 bg-mahj-paper text-mahj-muted rounded-lg text-center border border-mahj-line text-sm">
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
            <label className="text-sm font-bold text-mahj-ink-soft mb-2 block">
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
              className="flex-1 py-3 px-4 border border-mahj-line text-mahj-ink-soft font-bold rounded-xl cursor-pointer hover:bg-mahj-paper transition-all"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 cursor-pointer bg-mahj-ink text-white font-bold rounded-xl shadow-lg hover:bg-mahj-violet-dark active:scale-[0.98] transition-all"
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
