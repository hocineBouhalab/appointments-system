import React, { useState, useEffect } from "react";
import { IoClose, IoCheckmark } from "react-icons/io5";
import { Search } from "lucide-react";
import usePackageStore from "../../store/packageStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import { packageService } from "../../services/packageService";
import { useTranslation } from "react-i18next";
import { formatMoney } from "../../services/currencyUtils";
import useAnalyticsStore from "../../store/analyticsStore";

const PackageModal = () => {
  const { t, i18n } = useTranslation();
  const TogglePackageModul = usePackageStore((state) => state.TogglePackageModul);
  const editingPackage = usePackageStore((state) => state.editingPackage);
  
  const services = useServiceStore((state) => state.services);
  const showToast = useUiStore((state) => state.showToast);
  const currency = useAnalyticsStore((state) => state.currency);

  const [name, setName] = useState("");
  const [name_ar, setName_ar] = useState("");
  const [description, setDescription] = useState("");
  const [description_ar, setDescription_ar] = useState("");
  const [packagePrice, setPackagePrice] = useState("");
  const [selectedServices, setSelectedServices] = useState([]);
  
  const [searchService, setSearchService] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (editingPackage) {
      setName(editingPackage.name || "");
      setName_ar(editingPackage.name_ar || "");
      setDescription(editingPackage.description || "");
      setDescription_ar(editingPackage.description_ar || "");
      setPackagePrice(editingPackage.packagePrice || "");
      setSelectedServices(editingPackage.services || []);
    }
  }, [editingPackage]);

  const toggleServiceSelection = (srv) => {
    const isSelected = selectedServices.some(s => s.id === srv.id);
    if (isSelected) {
      setSelectedServices(prev => prev.filter(s => s.id !== srv.id));
    } else {
      setSelectedServices(prev => [...prev, {
        id: srv.id,
        name: srv.name,
        name_ar: srv.name_ar || srv.name,
        price: srv.price,
        duration: srv.duration || 30,
        restDuration: srv.restDuration || 0,
        hasRest: srv.hasRest || false,
        allowParallel: srv.allowParallel || false,
        capacity: srv.capacity || 1,
        capacityByDay: srv.capacityByDay || null,
        hasFixedSlots: srv.hasFixedSlots || false,
        fixedSlots: srv.fixedSlots || null,
      }]);
    }
  };

  const totalOriginalPrice = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);
  const totalDuration = selectedServices.reduce((sum, s) => sum + (parseInt(s.duration) || 0), 0);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name || !name_ar || !packagePrice || selectedServices.length === 0) {
      showToast(t('common.fillAllFields', 'Please fill all required fields'), 'error');
      return;
    }

    setIsSubmitting(true);
    
    const packageData = {
      name,
      name_ar,
      description,
      description_ar,
      packagePrice: parseFloat(packagePrice),
      totalOriginalPrice,
      totalDuration,
      services: selectedServices,
      isActive: editingPackage ? editingPackage.isActive : true,
    };

    try {
      const now = new Date().toISOString();
      if (editingPackage) {
        await packageService.updatePackage(editingPackage.id, packageData);
        showToast(t("packages.updateSuccess", "تم تعديل الباقة بنجاح"), "success");
      } else {
        await packageService.addPackage(packageData, now);
        showToast(t("packages.addSuccess", "تمت إضافة الباقة بنجاح"), "success");
      }
      usePackageStore.getState().fetchPackages();
      TogglePackageModul();
    } catch (error) {
      console.error("Package submit error:", error);
      showToast(t("common.error", "حدث خطأ أثناء حفظ الباقة"), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredServices = services.filter(s => {
    if (!searchService) return true;
    const q = searchService.toLowerCase();
    return (s.name && s.name.toLowerCase().includes(q)) || (s.name_ar && s.name_ar.toLowerCase().includes(q));
  });

  return (
    <div className="package-modal-overlay">
      <div className="package-modal-content animate-in zoom-in-95 duration-200">
        <div className="package-modal-header">
          <h2 className="text-xl font-bold text-mahj-ink">
            {editingPackage ? t('packages.editPackage', 'Edit Package') : t('packages.addPackage', 'Add Package')}
          </h2>
          <button
            type="button"
            onClick={() => TogglePackageModul()}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-mahj-paper hover:bg-mahj-violet-tint text-mahj-ink-soft transition-colors cursor-pointer"
          >
            <IoClose size={20} />
          </button>
        </div>

        <div className="package-modal-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="package-form-group">
              <label>{t('packages.packageName', 'Package Name (English)')} <span className="text-mahj-danger">*</span></label>
              <input
                type="text"
                className="package-form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. VIP Care"
                required
              />
            </div>
            <div className="package-form-group">
              <label>{t('packages.packageNameAr', 'Package Name (Arabic)')} <span className="text-mahj-danger">*</span></label>
              <input
                type="text"
                className="package-form-input"
                value={name_ar}
                onChange={(e) => setName_ar(e.target.value)}
                placeholder="مثال: باقة العناية VIP"
                required
                dir="rtl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="package-form-group">
              <label>{t('services.description', 'Description')}</label>
              <textarea
                className="package-form-input min-h-[80px] resize-none"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="English description"
              ></textarea>
            </div>
            <div className="package-form-group">
              <label>{t('services.description_ar', 'Arabic Description')}</label>
              <textarea
                className="package-form-input min-h-[80px] resize-none"
                value={description_ar}
                onChange={(e) => setDescription_ar(e.target.value)}
                placeholder="الوصف بالعربية"
                dir="rtl"
              ></textarea>
            </div>
          </div>

          <div className="package-form-group mt-2">
            <label className="flex items-center justify-between">
              <span>{t('packages.selectServices', 'Select Services')} <span className="text-mahj-danger">*</span></span>
              <span className="text-xs text-mahj-violet-dark bg-mahj-violet-tint px-2 py-0.5 rounded-full font-bold">
                {selectedServices.length} {t('packages.selectServices', 'selected')}
              </span>
            </label>
            
            <div className="relative mb-2">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-mahj-muted" />
              <input 
                type="text"
                placeholder={t('services.searchServices', 'Search...')}
                value={searchService}
                onChange={(e) => setSearchService(e.target.value)}
                className="w-full bg-mahj-paper border border-mahj-line rounded-lg pl-9 pr-3 py-2 text-sm outline-none focus:border-mahj-violet focus:ring-2 focus:ring-mahj-violet/15"
              />
            </div>

            <div className="services-selector-container">
              {filteredServices.length === 0 ? (
                <div className="p-4 text-center text-sm text-mahj-muted">{t('services.noServices', 'No services found')}</div>
              ) : (
                filteredServices.map(srv => {
                  const isSelected = selectedServices.some(s => s.id === srv.id);
                  return (
                    <div 
                      key={srv.id} 
                      className="service-selector-item"
                      onClick={() => toggleServiceSelection(srv)}
                    >
                      <div className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border ${isSelected ? 'bg-mahj-violet border-mahj-violet text-white' : 'border-mahj-line'}`}>
                        {isSelected && <IoCheckmark size={14} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-mahj-ink truncate">
                          {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                        </div>
                        <div className="text-xs text-mahj-muted truncate">{srv.category}</div>
                      </div>
                      <div className="text-sm font-bold text-mahj-ink-soft shrink-0">
                        {formatMoney(srv.price || 0, currency, i18n.language)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="bg-mahj-paper p-4 rounded-xl border border-mahj-line-soft flex flex-col gap-4 mt-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-mahj-muted">{t('packages.originalPrice', 'Total Original Price')}</div>
              <div className="text-lg font-bold text-mahj-ink-soft line-through">
                {formatMoney(totalOriginalPrice, currency, i18n.language)}
              </div>
            </div>
            
            <div className="flex items-center justify-between border-t border-mahj-line pt-4">
              <div className="flex-1 me-4">
                 <label className="text-sm font-bold text-mahj-violet-dark block mb-1">{t('packages.packagePrice', 'Package Price')} <span className="text-mahj-danger">*</span></label>
                 <div className="relative">
                   <input
                     type="number"
                     min="0"
                     step="0.01"
                     className="w-full bg-white border-2 border-mahj-violet/20 focus:border-mahj-violet rounded-lg py-2 px-3 outline-none text-lg font-bold text-mahj-violet-dark"
                     value={packagePrice}
                     onChange={(e) => setPackagePrice(e.target.value)}
                     required
                   />
                 </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-mahj-ok uppercase mb-1">{t('packages.savings', 'Savings')}</div>
                <div className="text-lg font-black text-mahj-ok bg-mahj-ok-bg px-3 py-1 rounded-lg border border-mahj-ok/20 inline-block">
                  {formatMoney(Math.max(0, totalOriginalPrice - (parseFloat(packagePrice) || 0)), currency, i18n.language)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="package-modal-footer">
          <button
            type="button"
            onClick={() => TogglePackageModul()}
            className="px-6 py-2.5 rounded-xl font-bold text-mahj-ink-soft hover:bg-mahj-paper transition-colors"
          >
            {t('common.cancel', 'Cancel')}
          </button>
          <button
            onClick={handleSave}
            disabled={isSubmitting}
            className="px-8 py-2.5 rounded-xl font-bold text-white bg-mahj-ink hover:bg-mahj-violet-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
          >
            {isSubmitting ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              t('common.save', 'Save')
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PackageModal;
