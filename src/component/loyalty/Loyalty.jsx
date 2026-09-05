import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import useAuthStore from "../../store/useAuthStore";
import useLoyaltyStore from "../../store/loyaltyStore";
import useServiceStore from "../../store/serviceStore";
import useUiStore from "../../store/uiStore";
import { FaPlus, FaTrash, FaEdit } from "react-icons/fa";
import { MdOutlineCardMembership } from "react-icons/md";
import { LuCheck } from "react-icons/lu";

const Loyalty = () => {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((state) => state.user);
  const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
  
  const { loyaltyConfig, fetchLoyaltyConfig, toggleLoyaltyProgram, addTier, updateTier, deleteTier, isLoading, updateKidsDiscount, updateDiscountApplyMode } = useLoyaltyStore();
  const { services, fetchService } = useServiceStore();
  const { showConfirm } = useUiStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTierId, setEditingTierId] = useState(null);
  
  // Form State
  const [tierName, setTierName] = useState("");
  const [requiredBookings, setRequiredBookings] = useState(5);
  const [discountPercentage, setDiscountPercentage] = useState(10);
  const [includedServiceIds, setIncludedServiceIds] = useState([]);

  // Kids Discount State
  const [kidsDiscountEnabled, setKidsDiscountEnabled] = useState(false);
  const [kidsDiscountPercentage, setKidsDiscountPercentage] = useState(30);
  const [kidsDiscountLabel, setKidsDiscountLabel] = useState("");

  // Discount Mode State
  const [discountApplyMode, setDiscountApplyMode] = useState("all_after_threshold");

  useEffect(() => {
    if (loyaltyConfig?.kidsDiscount) {
      setKidsDiscountEnabled(loyaltyConfig.kidsDiscount.enabled || false);
      setKidsDiscountPercentage(loyaltyConfig.kidsDiscount.percentage || 30);
      setKidsDiscountLabel(loyaltyConfig.kidsDiscount.label || "");
    }
    if (loyaltyConfig?.discountApplyMode) {
      setDiscountApplyMode(loyaltyConfig.discountApplyMode);
    }
  }, [loyaltyConfig]);

  useEffect(() => {
    if (businessUid) {
      const unsubLoyalty = fetchLoyaltyConfig(businessUid);
      const unsubServices = fetchService();
      
      return () => {
        if (typeof unsubLoyalty === "function") unsubLoyalty();
        if (typeof unsubServices === "function") unsubServices();
      };
    }
  }, [businessUid, fetchLoyaltyConfig, fetchService]);

  const handleToggleService = (serviceId) => {
    setIncludedServiceIds(prev => 
      prev.includes(serviceId) 
        ? prev.filter(id => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const openModal = (tier = null) => {
    if (tier) {
      setEditingTierId(tier.id);
      setTierName(tier.name || "");
      setRequiredBookings(tier.requiredBookings || 5);
      setDiscountPercentage(tier.discountPercentage || 10);
      setIncludedServiceIds(tier.includedServiceIds || []);
    } else {
      setEditingTierId(null);
      setTierName("");
      setRequiredBookings(5);
      setDiscountPercentage(10);
      setIncludedServiceIds([]);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!tierName || requiredBookings < 1 || discountPercentage < 1 || discountPercentage > 100) return;

    const tierData = {
      name: tierName,
      requiredBookings: Number(requiredBookings),
      discountPercentage: Number(discountPercentage),
      includedServiceIds
    };

    if (editingTierId) {
      await updateTier(businessUid, editingTierId, tierData);
    } else {
      await addTier(businessUid, tierData);
    }
    setIsModalOpen(false);
  };

  const handleDelete = (tierId) => {
    showConfirm({
      title: t('common.delete', 'Delete'),
      text: t('loyalty.deleteConfirmText', 'Are you sure you want to delete this tier?'),
      confirmButtonText: t('common.yes', 'Yes'),
      cancelButtonText: t('common.no', 'No'),
      onConfirm: async () => {
        await deleteTier(businessUid, tierId);
      }
    });
  };

  const toggleProgram = async () => {
    await toggleLoyaltyProgram(businessUid, !loyaltyConfig.enabled);
  };

  const handleSaveKidsDiscount = async () => {
    await updateKidsDiscount(businessUid, {
      enabled: kidsDiscountEnabled,
      percentage: Number(kidsDiscountPercentage),
      label: kidsDiscountLabel
    });
  };

  const handleToggleKidsDiscount = async () => {
    const newEnabled = !kidsDiscountEnabled;
    setKidsDiscountEnabled(newEnabled);
    await updateKidsDiscount(businessUid, {
      enabled: newEnabled,
      percentage: Number(kidsDiscountPercentage),
      label: kidsDiscountLabel
    });
  };

  const handleModeChange = async (mode) => {
    setDiscountApplyMode(mode);
    await updateDiscountApplyMode(businessUid, mode);
  };

  return (
    <div className="w-full h-full p-4 md:p-8 animate-fade-in overflow-y-auto" style={{ maxHeight: '100vh' }}>
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-slate-800 mb-2 flex items-center gap-3">
              <MdOutlineCardMembership className="text-amber-500" size={32} />
              {t('loyalty.title', 'Loyalty Program')}
            </h1>
            <p className="text-slate-500 font-medium">{t('loyalty.subtitle', 'Manage reward tiers and discounts')}</p>
          </div>
          
          <div className="flex items-center gap-4 bg-white p-2 md:p-3 rounded-2xl shadow-sm border border-slate-200">
            <span className="font-bold text-slate-700 text-sm">{loyaltyConfig.enabled ? t('common.on') : t('common.off')}</span>
            <button 
              onClick={toggleProgram}
              disabled={isLoading}
              className={`w-14 h-8 rounded-full relative transition-colors ${loyaltyConfig.enabled ? 'bg-amber-500' : 'bg-slate-300'}`}
            >
              <div className={`w-6 h-6 bg-white rounded-full absolute top-1 transition-all shadow-sm ${loyaltyConfig.enabled ? 'start-7' : 'start-1'}`}></div>
            </button>
          </div>
        </div>

        <div className={`transition-opacity duration-300 ${!loyaltyConfig.enabled ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
          {/* Discount Mode Selector */}
          <div className="bg-white rounded-3xl p-6 md:p-8 mb-8 border border-slate-200 shadow-sm">
            <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center">⚙️</span>
              {t('loyalty.discountMode', 'Discount Application Rule')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div 
                onClick={() => handleModeChange('all_after_threshold')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${discountApplyMode === 'all_after_threshold' ? 'border-amber-500 bg-amber-50' : 'border-slate-100 hover:border-slate-200 bg-white'}`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className={`w-5 h-5 rounded-full border-4 flex items-center justify-center ${discountApplyMode === 'all_after_threshold' ? 'border-amber-500 bg-white' : 'border-slate-300'}`}>
                    {discountApplyMode === 'all_after_threshold' && <div className="w-2 h-2 rounded-full bg-amber-500"></div>}
                  </div>
                  <span className={`font-bold ${discountApplyMode === 'all_after_threshold' ? 'text-slate-900' : 'text-slate-600'}`}>
                    {t('loyalty.modeAllAfter', 'All bookings after reaching target')}
                  </span>
                </div>
                <p className="text-sm text-slate-500 ms-8">
                  {t('loyalty.modeAllAfterDesc', 'Once the customer reaches the required number of bookings, all subsequent bookings will receive the discount.')}
                </p>
              </div>

              <div 
                onClick={() => handleModeChange('only_at_threshold')}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${discountApplyMode === 'only_at_threshold' ? 'border-amber-500 bg-amber-50' : 'border-slate-100 hover:border-slate-200 bg-white'}`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className={`w-5 h-5 rounded-full border-4 flex items-center justify-center ${discountApplyMode === 'only_at_threshold' ? 'border-amber-500 bg-white' : 'border-slate-300'}`}>
                    {discountApplyMode === 'only_at_threshold' && <div className="w-2 h-2 rounded-full bg-amber-500"></div>}
                  </div>
                  <span className={`font-bold ${discountApplyMode === 'only_at_threshold' ? 'text-slate-900' : 'text-slate-600'}`}>
                    {t('loyalty.modeOnlyAt', 'Only the target booking then reset')}
                  </span>
                </div>
                <p className="text-sm text-slate-500 ms-8">
                  {t('loyalty.modeOnlyAtDesc', 'The discount is applied ONLY to the booking that hits the target. After that, the count resets for the next cycle.')}
                </p>
              </div>
            </div>
          </div>

          {/* Category Discounts (Custom Discount) */}
          <div className="bg-white rounded-3xl p-6 md:p-8 mb-8 border border-slate-200 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-bl-full -z-10 opacity-70"></div>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-500 flex items-center justify-center">✨</span>
                  {t('loyalty.kidsDiscount', 'Custom Discount')}
                </h2>
                <p className="text-sm font-medium text-slate-500 mt-1">{t('loyalty.kidsDiscountDesc', 'Enable a custom discount during internal booking')}</p>
              </div>
              <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-2xl border border-slate-100">
                <span className="font-bold text-slate-600 text-sm">{kidsDiscountEnabled ? t('common.on') : t('common.off')}</span>
                <button 
                  onClick={handleToggleKidsDiscount}
                  disabled={isLoading}
                  className={`w-14 h-8 rounded-full relative transition-colors ${kidsDiscountEnabled ? 'bg-indigo-500' : 'bg-slate-300'}`}
                >
                  <div className={`w-6 h-6 bg-white rounded-full absolute top-1 transition-all shadow-sm ${kidsDiscountEnabled ? 'start-7' : 'start-1'}`}></div>
                </button>
              </div>
            </div>

            <div className={`grid grid-cols-1 md:grid-cols-2 gap-6 transition-all duration-300 ${!kidsDiscountEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">{t('loyalty.kidsDiscountPercentage', 'Discount %')}</label>
                <div className="relative">
                  <input 
                    type="number" 
                    min="1" max="100"
                    value={kidsDiscountPercentage}
                    onChange={(e) => setKidsDiscountPercentage(e.target.value)}
                    onBlur={handleSaveKidsDiscount}
                    className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-0 outline-none font-black text-slate-800 transition-colors"
                  />
                  <span className="absolute top-1/2 -translate-y-1/2 end-4 font-black text-slate-400">%</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">{t('loyalty.kidsDiscountLabel', 'Discount Label')}</label>
                <input 
                  type="text" 
                  value={kidsDiscountLabel}
                  onChange={(e) => setKidsDiscountLabel(e.target.value)}
                  onBlur={handleSaveKidsDiscount}
                  placeholder="e.g. VIP Discount"
                  className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-indigo-500 focus:ring-0 outline-none font-medium text-slate-800 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Loyalty Tiers */}
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-slate-800">{t('loyalty.title', 'Loyalty Tiers')}</h2>
            <button 
              onClick={() => openModal()}
              className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/20"
            >
              <FaPlus />
              {t('loyalty.addTier', 'Add Tier')}
            </button>
          </div>

          {!loyaltyConfig.tiers || loyaltyConfig.tiers.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
              <div className="w-20 h-20 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mb-4">
                <MdOutlineCardMembership size={40} />
              </div>
              <h3 className="text-lg font-bold text-slate-700 mb-2">{t('loyalty.noTiers', 'No loyalty tiers yet')}</h3>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {loyaltyConfig.tiers.sort((a, b) => a.requiredBookings - b.requiredBookings).map((tier) => (
                <div key={tier.id} className="bg-white rounded-3xl p-6 border-2 border-amber-100 shadow-lg shadow-amber-500/5 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-amber-100 to-amber-50 rounded-bl-full -z-10 opacity-50"></div>
                  
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-lg inline-block mb-2">
                        {tier.requiredBookings} {t('services.bookings', 'bookings')}
                      </div>
                      <h3 className="text-xl font-black text-slate-800">{tier.name}</h3>
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => openModal(tier)} className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors">
                        <FaEdit size={14} />
                      </button>
                      <button onClick={() => handleDelete(tier.id)} className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center hover:bg-rose-100 transition-colors">
                        <FaTrash size={14} />
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex items-end gap-1 mb-6">
                    <span className="text-4xl font-black text-slate-900">{tier.discountPercentage}%</span>
                    <span className="text-sm font-bold text-slate-400 mb-1">OFF</span>
                  </div>

                  <div className="border-t border-slate-100 pt-4">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                      {t('loyalty.includedServices', 'Included Services')} ({tier.includedServiceIds.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {tier.includedServiceIds.slice(0, 3).map(id => {
                        const srv = services.find(s => s.id === id);
                        return srv ? (
                          <span key={id} className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-1 rounded-md border border-slate-200 truncate max-w-[120px]">
                            {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                          </span>
                        ) : null;
                      })}
                      {tier.includedServiceIds.length > 3 && (
                        <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md border border-slate-200">
                          +{tier.includedServiceIds.length - 3}
                        </span>
                      )}
                      {tier.includedServiceIds.length === 0 && (
                        <span className="text-xs italic text-slate-400">{t('common.noData', 'None')}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
              <h3 className="text-xl font-bold text-slate-800">
                {editingTierId ? t('common.edit') : t('loyalty.addTier')}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 bg-slate-200 hover:bg-slate-300 w-8 h-8 rounded-full flex items-center justify-center transition-colors">
                ✕
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form id="tier-form" onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">{t('loyalty.tierName')}</label>
                  <input 
                    type="text" 
                    required
                    value={tierName}
                    onChange={(e) => setTierName(e.target.value)}
                    className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:ring-0 outline-none font-medium transition-colors"
                    placeholder="VIP, Gold, etc."
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">{t('loyalty.requiredBookings')}</label>
                    <input 
                      type="number" 
                      required min="1"
                      value={requiredBookings}
                      onChange={(e) => setRequiredBookings(e.target.value)}
                      className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:ring-0 outline-none font-black text-slate-800 transition-colors text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">{t('loyalty.discountPercentage')}</label>
                    <div className="relative">
                      <input 
                        type="number" 
                        required min="1" max="100"
                        value={discountPercentage}
                        onChange={(e) => setDiscountPercentage(e.target.value)}
                        className="w-full p-3 border-2 border-slate-200 rounded-xl focus:border-amber-500 focus:ring-0 outline-none font-black text-slate-800 transition-colors text-center"
                      />
                      <span className="absolute top-1/2 -translate-y-1/2 end-4 font-black text-slate-400">%</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <label className="block text-sm font-bold text-slate-700 mb-1">{t('loyalty.includedServices')}</label>
                  <p className="text-xs text-slate-400 mb-3">{t('loyalty.selectServicesHint')}</p>
                  
                  <div className="space-y-2">
                    {services.map(srv => {
                      const isSelected = includedServiceIds.includes(srv.id);
                      return (
                        <div 
                          key={srv.id}
                          onClick={() => handleToggleService(srv.id)}
                          className={`p-3 rounded-xl border-2 cursor-pointer transition-all flex items-center gap-3 ${isSelected ? 'border-amber-500 bg-amber-50/50' : 'border-slate-100 hover:border-slate-200 bg-white'}`}
                        >
                          <div className={`w-5 h-5 rounded flex items-center justify-center border transition-colors shrink-0 ${isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'bg-white border-slate-300'}`}>
                            {isSelected && <LuCheck size={14} />}
                          </div>
                          <span className={`text-sm font-bold ${isSelected ? 'text-slate-800' : 'text-slate-600'}`}>
                            {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                          </span>
                        </div>
                      );
                    })}
                    {services.length === 0 && (
                      <p className="text-sm text-slate-500 text-center py-4">{t('services.noServicesFound')}</p>
                    )}
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-white shrink-0">
              <button 
                type="submit" 
                form="tier-form"
                disabled={isLoading}
                className="w-full py-3.5 bg-amber-500 text-white rounded-xl font-black text-lg hover:bg-amber-600 active:scale-95 transition-all shadow-lg shadow-amber-500/20 disabled:opacity-70"
              >
                {isLoading ? <div className="spinner-small mx-auto border-white"></div> : t('loyalty.saveTier', 'Save Tier')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Loyalty;
