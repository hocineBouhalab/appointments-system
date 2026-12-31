import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { X, Banknote, Tag, FileText, LayoutGrid, Trash2 } from "lucide-react";
import useServiceStore from "../../store/serviceStore";
import useAuthStore from "../../store/useAuthStore";
import useUiStore from "../../store/uiStore";
import { serviceOfService } from "../../services/serviceOfService";
import { IoIosAddCircleOutline } from "react-icons/io";
import ProSelect from "../ui/ProSelect";
import useAnalyticsStore from "../../store/analyticsStore";
import { getCurrencySymbol } from "../../services/currencyUtils";
import { useTranslation } from "react-i18next";
import { APP_CONFIG } from "../../config";

const DEFAULT_SERVICE = {
  name: "",
  name_ar: "",
  category: "",
  price: "",
  description: "",
  description_ar: "",
  isActive: false,
  lastUse: "",
  totalBookingCount: 0,
  totalBookingPrice: 0,
  color: "#3b82f6",
  duration: 30,
  capacity: 1,
  capacityByDay: null,
  allowParallel: false,
  useQuantitySelector: false,
  quantityLabel: "",
  quantityLabel_ar: "",
  minQuantity: 1,
  maxQuantity: 10,
  hasRest: false,
  restDuration: 0,
  hasFixedSlots: false,
  fixedSlots: null,
  note: "",
};

const buildInitialService = (editingService) => {
  if (!editingService) return DEFAULT_SERVICE;
  return {
    ...DEFAULT_SERVICE,
    ...editingService,
  };
};

const ServiceModal = () => {
  const { t, i18n } = useTranslation();
  const ToggleService = useServiceStore((state) => state.ToggleService);
  const user = useAuthStore((state) => state.user);
  const currency = useAnalyticsStore((state) => state.currency);
  const currencySymbol = getCurrencySymbol(currency);
  const category = useServiceStore((state) => state.category);
  const fetchCategory = useServiceStore((state) => state.fetchCategory);
  const deleteCategory = useServiceStore((state) => state.deleteCategory);
  const editingService = useServiceStore((state) => state.editingService);
  const setEditingService = useServiceStore((state) => state.setEditingService);
  const date = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const [service, setService] = useState(() => buildInitialService(editingService));

  const [showNoteInput, setShowNoteInput] = useState(() => Boolean(editingService?.note));
  const [advancedCapacity, setAdvancedCapacity] = useState(() => Boolean(editingService?.capacityByDay));

  const [categoryModul, setCategoryModul] = useState(false);
  const [addCategory, setAddCategory] = useState({
    categoryName: "",
  });

  const addCategoryNameFn = useServiceStore((state) => state.addCategory);

  const handelAddCategoryName = async (e) => {
    e.preventDefault();
    if (addCategory.categoryName.trim()) {
      await addCategoryNameFn({ categoryName: addCategory.categoryName.trim() });
    }
    setAddCategory({
      categoryName: "",
    });

    setCategoryModul(false);
  };

  const handleClose = () => {
    setEditingService(null);
    ToggleService();
  };

  const handelSubmit = async (e) => {
    e.preventDefault();
    if (service) {
      try {
        if (editingService) {
          await serviceOfService.updateService(editingService.id, service);
          useUiStore.getState().showToast(t("services.updateSuccess", "تم تعديل الخدمة بنجاح"), "success");
        } else {
          await serviceOfService.addService(service, {
            title: t('notifications.newService'),
            clientName: service.name,
            amount: service.price,
            time: date,
            icon: "👤",
            uid: user?.uid,
            type: "service",
          }, date);
          useUiStore.getState().showToast(t("services.addSuccess", "تمت إضافة الخدمة بنجاح"), "success");
        }
        useServiceStore.getState().fetchService();
        handleClose();
      } catch (err) {
        console.error("Service submit failed:", err);
        useUiStore.getState().showToast(t("common.error", "حدث خطأ أثناء حفظ الخدمة"), "error");
      }
    }
  };

  useEffect(() => {
    fetchCategory();
  }, [fetchCategory]);

  return ReactDOM.createPortal(
    <div className="fixed inset-0 z-9999 flex items-center justify-center p-4 bg-mahj-ink/45 backdrop-blur-sm">
      {/* Container */}
      <div className="bg-white w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-mahj-line animate-in fade-in zoom-in duration-200 custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-mahj-line-soft">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-mahj-violet-tint rounded-lg">
              <LayoutGrid size={20} className="text-mahj-violet" />
            </div>
            <h2 className="text-xl font-bold text-mahj-ink">
              {editingService ? t('common.edit') + " " + (i18n.language?.startsWith('ar') && editingService.name_ar ? editingService.name_ar : editingService.name) : t('services.addNewService')}
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-mahj-violet-tint rounded-full transition-colors group"
          >
            <X
              size={20}
              className="text-mahj-muted cursor-pointer group-hover:text-mahj-ink"
            />
          </button>
        </div>

        {/* Body */}
        <form className="p-6 space-y-5" onSubmit={handelSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-mahj-ink-soft mb-2">
                {t('services.serviceName')} (English)
              </label>
              <input
                required
                type="text"
                placeholder="Example: UI/UX Design"
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                value={service.name}
                onChange={(e) =>
                  setService({
                    ...service,
                    name: e.target.value,
                  })
                }
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-mahj-ink-soft mb-2">
                {t('services.serviceName')} (العربية)
              </label>
              <input
                required
                type="text"
                dir="rtl"
                placeholder="مثال: تصميم واجهة المستخدم"
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                value={service.name_ar}
                onChange={(e) =>
                  setService({
                    ...service,
                    name_ar: e.target.value,
                  })
                }
              />
            </div>
          </div>

          {/* Row: Category & Price */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Category */}
            <div>
              <div className="head-category flex justify-between align-middle ">
                <label className="text-sm font-bold text-mahj-ink-soft mb-2 flex items-center gap-2">
                  <Tag size={16} className="text-mahj-violet" /> {t('services.category')}
                </label>
                {category?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCategoryModul(!categoryModul)}
                    className="text-xl text-mahj-violet cursor-pointer"
                  >
                    <IoIosAddCircleOutline />
                  </button>
                )}
              </div>
              <div
                className={`relative flex justify-between ${category?.length === 0 ? "top-2" : ""}  `}
              >
                {category?.length === 0 && (
                  <button
                    type="button"
                    className="add-category"
                    onClick={() => setCategoryModul(!categoryModul)}
                  >
                    <IoIosAddCircleOutline className=" text-lg " /> {t('services.addCategory')}
                  </button>
                )}
                {category?.length > 0 && (
                  <ProSelect
                    options={category.map((item) => ({
                      label:
                        item.categoryName.charAt(0).toUpperCase() +
                        item.categoryName.slice(1),
                      value: item.categoryName.toLowerCase(),
                    }))}
                    value={service.category}
                    placeholder={t('services.chooseCategory')}
                    onChange={(selectedCategory) =>
                      setService({
                        ...service,
                        category: selectedCategory,
                      })
                    }
                  />
                )}
              </div>
            </div>

            {/* Price */}
            <div>
              <label className="text-sm font-bold text-mahj-ink-soft mb-2 flex items-center gap-2">
                {t('services.price')} ({currencySymbol})
              </label>
              <input
                required
                type="number"
                placeholder="0.00"
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                value={service.price}
                onChange={(e) =>
                  setService({ ...service, price: e.target.value })
                }
              />
              {service.useQuantitySelector && (
                <p className="mt-1 text-[10px] font-medium text-amber-600">
                  {i18n.language?.startsWith('ar')
                    ? 'عند تفعيل العدد، هذا السعر يصبح سعر الوحدة الواحدة.'
                    : 'When quantity mode is enabled, this price becomes the single-unit price.'}
                </p>
              )}
            </div>

            {/* Duration */}
            <div>
              <label className="text-sm font-bold text-mahj-ink-soft mb-2 flex items-center gap-2">
                <LayoutGrid size={16} className="text-mahj-violet" /> {t('services.duration', 'Duration (Minutes)')}
              </label>
              <input
                required
                type="number"
                placeholder="30"
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                value={service.duration}
                onChange={(e) =>
                  setService({ ...service, duration: parseInt(e.target.value) || 0 })
                }
              />
              {service.useQuantitySelector && (
                <p className="mt-1 text-[10px] font-medium text-amber-600">
                  {i18n.language?.startsWith('ar')
                    ? 'عند تفعيل العدد، هذه المدة تصبح مدة الوحدة الواحدة.'
                    : 'When quantity mode is enabled, this duration becomes the single-unit duration.'}
                </p>
              )}
            </div>

            {/* Capacity */}
            <div className={`${advancedCapacity ? 'md:col-span-2' : ''} flex flex-col`}>
              <label className="text-sm font-bold text-mahj-ink-soft flex items-center gap-2 whitespace-nowrap mb-2">
                <LayoutGrid size={16} className="text-mahj-violet shrink-0" /> {t('services.capacity', 'Max Bookings (Staff)')}
              </label>
              
              {!advancedCapacity ? (
                <input
                  required
                  type="number"
                  placeholder="1"
                  min="1"
                  className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none text-mahj-ink"
                  value={service.capacity}
                  onChange={(e) =>
                    setService({ ...service, capacity: parseInt(e.target.value) || 1 })
                  }
                />
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                    <div key={day} className="flex items-center gap-2 bg-mahj-paper p-2 rounded-lg border border-mahj-line">
                      <span className="text-xs font-medium text-mahj-ink-soft w-16 truncate" title={t(`settings.days.${day}`, day)}>{t(`settings.days.${day}`, day)}</span>
                      <input
                        type="number"
                        min="0"
                        className="w-full px-2 py-1 bg-white border border-mahj-line rounded-md focus:ring-1 focus:ring-mahj-violet outline-none text-mahj-ink text-sm"
                        value={service.capacityByDay?.[day] ?? service.capacity}
                        onChange={(e) => setService({
                          ...service,
                          capacityByDay: {
                            ...service.capacityByDay,
                            [day]: parseInt(e.target.value) || 0
                          }
                        })}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Service Toggle Controls (Full Width Row) */}
            <div className="md:col-span-2 flex flex-col gap-3 mt-1">
              <div className="flex flex-wrap items-center gap-2 justify-start">
                {/* Advanced Capacity Toggle */}
                <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-md border transition-colors ${advancedCapacity ? 'bg-mahj-violet-tint text-mahj-violet-dark border-mahj-violet/20' : 'text-mahj-muted bg-mahj-paper hover:bg-mahj-fill border-mahj-line'}`}>
                  <input
                    type="checkbox"
                    checked={advancedCapacity}
                    onChange={(e) => {
                      setAdvancedCapacity(e.target.checked);
                      if (e.target.checked && !service.capacityByDay) {
                        setService({
                          ...service,
                          capacityByDay: {
                            Monday: service.capacity,
                            Tuesday: service.capacity,
                            Wednesday: service.capacity,
                            Thursday: service.capacity,
                            Friday: service.capacity,
                            Saturday: service.capacity,
                            Sunday: service.capacity
                          }
                        });
                      } else if (!e.target.checked) {
                         setService({
                          ...service,
                          capacityByDay: null
                        });
                      }
                    }}
                    className="rounded text-mahj-violet focus:ring-mahj-violet"
                  />
                  <span className="font-medium">{t('services.advancedPerDay', 'Per Day')}</span>
                </label>

                {/* Allow Parallel Toggle */}
                <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-md border transition-colors ${service.allowParallel ? 'bg-mahj-ok-bg text-mahj-ok border-mahj-ok/20' : 'text-mahj-muted bg-mahj-paper hover:bg-mahj-fill border-mahj-line'}`}>
                  <input
                    type="checkbox"
                    checked={service.allowParallel || false}
                    onChange={(e) => setService({ ...service, allowParallel: e.target.checked })}
                    className="rounded text-mahj-ok focus:ring-mahj-ok"
                  />
                  <span className="font-medium">{t('services.allowParallel', 'Allow Parallel')}</span>
                </label>

                <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-md border transition-colors ${service.useQuantitySelector ? 'bg-mahj-warn-bg text-mahj-warn border-mahj-warn/20' : 'text-mahj-muted bg-mahj-paper hover:bg-mahj-fill border-mahj-line'}`}>
                  <input
                    type="checkbox"
                    checked={service.useQuantitySelector || false}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setService({
                        ...service,
                        useQuantitySelector: enabled,
                        minQuantity: enabled ? Math.max(1, Number(service.minQuantity) || 1) : 1,
                        maxQuantity: enabled ? Math.max(Math.max(1, Number(service.minQuantity) || 1), Number(service.maxQuantity) || 10) : 10,
                      });
                    }}
                    className="rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span className="font-medium">{i18n.language?.startsWith('ar') ? 'حسب العدد' : 'By Quantity'}</span>
                </label>

                {/* Rest Duration Toggle */}
                {APP_CONFIG.ENABLE_SERVICE_REST_TIME && (
                  <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-md border transition-colors ${service.hasRest ? 'bg-mahj-violet-tint text-mahj-violet-dark border-mahj-violet/20' : 'text-mahj-muted bg-mahj-paper hover:bg-mahj-fill border-mahj-line'}`}>
                    <input
                      type="checkbox"
                      checked={service.hasRest || false}
                      onChange={(e) => setService({ ...service, hasRest: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="font-medium">{t('services.hasRest', 'Rest Period')}</span>
                  </label>
                )}

                {/* Fixed Slots Toggle */}
                <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-md border transition-colors ${service.hasFixedSlots ? 'bg-mahj-warn-bg text-mahj-warn border-mahj-warn/20' : 'text-mahj-muted bg-mahj-paper hover:bg-mahj-fill border-mahj-line'}`}>
                  <input
                    type="checkbox"
                    checked={service.hasFixedSlots || false}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      setService({ 
                        ...service, 
                        hasFixedSlots: enabled,
                        fixedSlots: enabled && !service.fixedSlots ? {
                          Monday: [], Tuesday: [], Wednesday: [], Thursday: [], Friday: [], Saturday: [], Sunday: []
                        } : service.fixedSlots
                      });
                    }}
                    className="rounded text-mahj-warn focus:ring-mahj-warn"
                  />
                  <span className="font-medium">{t('services.fixedSlots', 'Fixed Slots')}</span>
                </label>
              </div>

              {/* Fixed Slots Settings */}
              {service.useQuantitySelector && (
                <div className="p-3 bg-amber-50/40 border border-amber-100 rounded-xl space-y-3 animate-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center gap-2">
                    <Banknote size={14} className="text-amber-600" />
                    <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest">
                      {i18n.language?.startsWith('ar') ? 'إعدادات الخدمة حسب العدد' : 'Quantity-Based Service'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        {i18n.language?.startsWith('ar') ? 'اسم الوحدة (English)' : 'Unit Label (English)'}
                      </label>
                      <input
                        type="text"
                        placeholder="nails / sessions / pages"
                        className="w-full px-3 py-2 bg-white border border-amber-100 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 text-sm"
                        value={service.quantityLabel || ""}
                        onChange={(e) => setService({ ...service, quantityLabel: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        {i18n.language?.startsWith('ar') ? 'اسم الوحدة (العربية)' : 'Unit Label (Arabic)'}
                      </label>
                      <input
                        type="text"
                        dir="rtl"
                        placeholder="أظافر / جلسات / صفحات"
                        className="w-full px-3 py-2 bg-white border border-amber-100 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 text-sm"
                        value={service.quantityLabel_ar || ""}
                        onChange={(e) => setService({ ...service, quantityLabel_ar: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        {i18n.language?.startsWith('ar') ? 'أقل عدد' : 'Minimum Quantity'}
                      </label>
                      <input
                        type="number"
                        min="1"
                        className="w-full px-3 py-2 bg-white border border-amber-100 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 text-sm"
                        value={service.minQuantity ?? 1}
                        onChange={(e) => {
                          const minValue = Math.max(1, parseInt(e.target.value, 10) || 1);
                          setService({
                            ...service,
                            minQuantity: minValue,
                            maxQuantity: Math.max(minValue, parseInt(service.maxQuantity, 10) || minValue),
                          });
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        {i18n.language?.startsWith('ar') ? 'أقصى عدد' : 'Maximum Quantity'}
                      </label>
                      <input
                        type="number"
                        min={Math.max(1, Number(service.minQuantity) || 1)}
                        className="w-full px-3 py-2 bg-white border border-amber-100 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none text-slate-800 text-sm"
                        value={service.maxQuantity ?? 10}
                        onChange={(e) => {
                          const minValue = Math.max(1, Number(service.minQuantity) || 1);
                          const maxValue = Math.max(minValue, parseInt(e.target.value, 10) || minValue);
                          setService({
                            ...service,
                            maxQuantity: maxValue,
                          });
                        }}
                      />
                    </div>
                  </div>

                  <p className="text-[10px] text-amber-700 font-medium">
                    {i18n.language?.startsWith('ar')
                      ? 'عند اختيار هذه الخدمة في الحجز، سيطلب النظام العدد ثم يحسب السعر والمدة تلقائيًا بناءً على سعر ومدة الوحدة الواحدة.'
                      : 'When this service is selected during booking, the system asks for the quantity and automatically multiplies the unit price and duration.'}
                  </p>
                </div>
              )}

              {service.hasFixedSlots && service.fixedSlots && (
                <div className="p-3 bg-orange-50/30 border border-orange-100 rounded-xl space-y-3 animate-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center gap-2 mb-2">
                    <LayoutGrid size={14} className="text-mahj-warn" />
                    <span className="text-[10px] font-bold text-mahj-warn uppercase tracking-widest">{t('services.fixedSlotsTitle', 'Specific Daily Slots')}</span>
                  </div>
                  
                  <div className="space-y-3">
                    {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                      <div key={day} className="flex flex-col gap-1.5 bg-white/50 p-2 rounded-lg border border-orange-100/50">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-600">{t(`settings.days.${day}`, day)}</span>
                          <button 
                            type="button"
                            onClick={() => {
                              const newSlots = [...(service.fixedSlots[day] || []), "12:00"];
                              setService({
                                ...service,
                                fixedSlots: { ...service.fixedSlots, [day]: newSlots }
                              });
                            }}
                            className="text-[10px] font-bold text-mahj-warn flex items-center gap-1"
                          >
                            <IoIosAddCircleOutline size={14} /> {t('common.add')}
                          </button>
                        </div>
                        
                        <div className="flex flex-wrap gap-2">
                          {(service.fixedSlots[day] || []).length === 0 && (
                            <span className="text-[10px] text-slate-400 italic">{t('services.noFixedSlots', 'No specific slots')}</span>
                          )}
                          {(service.fixedSlots[day] || []).map((time, idx) => (
                            <div key={idx} className="flex items-center gap-1 bg-white border border-orange-200 rounded-md p-1 shadow-sm">
                              <input
                                type="time"
                                className="bg-transparent text-[10px] font-bold outline-none border-none p-0 w-16"
                                value={time}
                                onChange={(e) => {
                                  const newSlots = [...service.fixedSlots[day]];
                                  newSlots[idx] = e.target.value;
                                  setService({
                                    ...service,
                                    fixedSlots: { ...service.fixedSlots, [day]: newSlots }
                                  });
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const newSlots = service.fixedSlots[day].filter((_, i) => i !== idx);
                                  setService({
                                    ...service,
                                    fixedSlots: { ...service.fixedSlots, [day]: newSlots }
                                  });
                                }}
                                className="text-red-400 hover:text-red-600"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {APP_CONFIG.ENABLE_SERVICE_REST_TIME && service.hasRest && (
                <div className="animate-in slide-in-from-top-1 duration-200">
                  <div className="flex items-center gap-2 bg-indigo-50/50 p-2.5 rounded-xl border border-indigo-100">
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">{t('services.restDuration', 'Rest Time (Min)')}</span>
                    <select
                      className="w-24 px-2 py-1 bg-white border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-600 outline-none text-slate-800 text-sm font-bold appearance-none cursor-pointer"
                      value={service.restDuration || 15}
                      onChange={(e) => setService({ ...service, restDuration: parseInt(e.target.value) || 0 })}
                    >
                      <option value={15}>15 {t('common.minutes')}</option>
                      <option value={30}>30 {t('common.minutes')}</option>
                      <option value={45}>45 {t('common.minutes')}</option>
                      <option value={60}>60 {t('common.minutes')}</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Descriptions */}
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="text-sm font-bold text-mahj-ink-soft mb-2 flex items-center gap-2">
                <FileText size={16} className="text-mahj-violet" /> {t('services.serviceDescription')} (English)
              </label>
              <textarea
                required
                rows="2"
                placeholder="Description in English..."
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none resize-none text-mahj-ink"
                value={service.description}
                onChange={(e) =>
                  setService({ ...service, description: e.target.value })
                }
              ></textarea>
            </div>
            <div>
              <label className="text-sm font-bold text-mahj-ink-soft mb-2 flex items-center gap-2">
                <FileText size={16} className="text-mahj-violet" /> {t('services.serviceDescription')} (العربية)
              </label>
              <textarea
                required
                rows="2"
                dir="rtl"
                placeholder="الوصف باللغة العربية..."
                className="w-full px-4 py-2.5 bg-mahj-paper border border-mahj-line rounded-xl focus:ring-2 focus:ring-mahj-violet/30 focus:border-mahj-violet outline-none resize-none text-mahj-ink"
                value={service.description_ar}
                onChange={(e) =>
                  setService({ ...service, description_ar: e.target.value })
                }
              ></textarea>
            </div>
          </div>

          {/* Service Note Toggle and Input */}
          <div className="space-y-3">
            <div className="flex justify-end">
              <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-md border transition-colors ${showNoteInput ? 'bg-mahj-warn-bg text-mahj-warn border-mahj-warn/20' : 'text-mahj-muted bg-mahj-paper hover:bg-mahj-fill border-mahj-line'}`}>
                <input
                  type="checkbox"
                  checked={showNoteInput}
                  onChange={(e) => setShowNoteInput(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500"
                />
                <span className="font-medium">{t('services.addNote', 'Add Service Note')}</span>
              </label>
            </div>
            
            {showNoteInput && (
              <div className="animate-in slide-in-from-top-2 duration-200">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1.5 block">
                  {t('services.serviceNote', 'Service Note (Shown to Client)')}
                </label>
                <textarea
                  rows="3"
                  placeholder={t('services.notePlaceholder', 'Example: Please arrive 10 minutes before your appointment...')}
                  className="w-full px-4 py-3 bg-amber-50/50 border border-amber-100 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none resize-none text-sm text-slate-700"
                  value={service.note || ""}
                  onChange={(e) => setService({ ...service, note: e.target.value })}
                ></textarea>
                <p className="text-[10px] text-amber-600 font-medium mt-1">
                  {t('services.noteHint', 'This note will appear to clients as a mandatory popup when they select this service.')}
                </p>
              </div>
            )}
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
              {t('services.saveService')}
            </button>
          </div>
        </form>
      </div>

      {categoryModul && (
        <div className="fixed inset-0 z-10000 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 shadow-xl border border-mahj-line relative max-h-[80vh] flex flex-col">
            <h3 className="text-lg font-bold text-mahj-ink mb-4">{t('services.addCategory')}</h3>
            
            <div className="mb-4 overflow-y-auto custom-scrollbar flex-shrink max-h-48 border border-mahj-line rounded-lg p-2">
              {category?.length === 0 ? (
                <p className="text-sm text-mahj-muted text-center py-4">{t('common.noData', 'No data available')}</p>
              ) : (
                <ul className="space-y-2">
                  {category.map((cat) => (
                    <li key={cat.id} className="flex justify-between items-center bg-mahj-paper p-2 rounded-md">
                      <span className="text-sm font-medium capitalize text-mahj-ink-soft">{cat.categoryName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(i18n.language?.startsWith('ar') ? 'هل أنت متأكد من حذف هذا التصنيف؟' : 'Are you sure you want to delete this category?')) {
                            deleteCategory(cat.id);
                          }
                        }}
                        className="text-mahj-danger hover:bg-mahj-danger-bg p-1.5 rounded-md transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <form onSubmit={handelAddCategoryName} className="mt-auto">
              <input
                type="text"
                className="w-full border border-mahj-line p-3 rounded-lg mb-4 outline-none focus:border-mahj-violet focus:ring-2 focus:ring-mahj-violet/20"
                placeholder={t('services.categoryNamePlaceholder')}
                onChange={(e) =>
                  setAddCategory({
                    categoryName: e.target.value,
                  })
                }
                value={addCategory.categoryName}
                required
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 py-2 bg-mahj-paper text-mahj-ink-soft rounded-lg cursor-pointer"
                  onClick={() => setCategoryModul(false)}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-mahj-ink text-white rounded-lg disabled:bg-mahj-line disabled:text-mahj-muted cursor-pointer"
                  disabled={!addCategory.categoryName.trim()}
                >
                  {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

export default ServiceModal;
