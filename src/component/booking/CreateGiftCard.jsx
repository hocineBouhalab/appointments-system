import React, { useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { giftCardService } from "../../services/giftCardService";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { LuCheck, LuUser, LuPhone, LuArrowRight, LuArrowLeft } from "react-icons/lu";
import { IoLogoWhatsapp } from "react-icons/io5";

const CreateGiftCard = ({ onBack }) => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const { providerInfo, services } = usePublicBookingStore();

  const [step, setStep] = useState(1);
  const [selectedServices, setSelectedServices] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  
  // Form state
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const toggleService = (srv) => {
    setSelectedServices(prev => {
      const exists = prev.find(s => s.id === srv.id);
      if (exists) {
        return prev.filter(s => s.id !== srv.id);
      }
      return [...prev, srv];
    });
  };

  const groupedServices = useMemo(() => {
    if (!services || services.length === 0) return {};
    return services.reduce((acc, srv) => {
      const cat = srv.category || (i18n.language?.startsWith('ar') ? 'أخرى' : 'Other');
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(srv);
      return acc;
    }, {});
  }, [services, i18n.language]);

  const categoryOptions = useMemo(() => {
    const categories = Object.keys(groupedServices);
    return [
      { key: "all", label: t('services.allServices', 'All Services') },
      ...categories.map((category) => ({ key: category, label: category })),
    ];
  }, [groupedServices, t]);

  const filteredGroupedServices = useMemo(() => {
    const effectiveCategory =
      selectedCategory === "all" || groupedServices[selectedCategory]
        ? selectedCategory
        : "all";

    if (effectiveCategory === "all") return groupedServices;
    return { [effectiveCategory]: groupedServices[effectiveCategory] };
  }, [groupedServices, selectedCategory]);

  const formatPrice = (price) => formatMoney(price, providerInfo?.currency, i18n.language);
  const totalPrice = selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const senderClean = senderPhone.replace(/\D/g, "");
    const recipientClean = recipientPhone.replace(/\D/g, "");
    if (!senderName || senderClean.length < 9 || !recipientName || recipientClean.length < 9 || selectedServices.length === 0) return;
    
    setSubmitError("");
    setIsSubmitting(true);
    
    try {
      const giftCardData = {
        senderName,
        senderPhone,
        recipientName,
        recipientPhone,
        services: selectedServices.map(s => ({
          id: s.id || "",
          name: s.name || "",
          name_ar: s.name_ar || s.name || "",
          price: s.price || 0,
          duration: s.duration || 30,
          restDuration: Number(s.restDuration || 0),
          hasRest: !!s.hasRest,
          allowParallel: !!s.allowParallel
        })),
        totalPrice,
        status: "pending",
        isUsed: false,
        providerId: uid
      };

      await giftCardService.createGiftCard(uid, giftCardData);
      setIsSuccess(true);
    } catch (error) {
      console.error(error);
      setSubmitError(i18n.language?.startsWith('ar') ? 'حدث خطأ أثناء إنشاء البطاقة. يرجى المحاولة مرة أخرى.' : 'An error occurred while creating the gift card. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppPayment = () => {
    // Get phone number from provider settings or social media
    let whatsappNumber = providerInfo?.phone || providerInfo?.socialMedia?.whatsapp?.value;
    
    let url = "https://wa.me/";
    if (whatsappNumber) {
        whatsappNumber = whatsappNumber.replace(/\D/g, ''); // Extract only digits
        url = `https://wa.me/${whatsappNumber}`;
    }

    const isArabic = i18n.language?.startsWith('ar');
    let message = "";
    
    if (isArabic) {
      message = `مرحباً، أود الدفع لبطاقة إهداء قمت بإنشائها للتو.%0a%0a` +
                `*معلومات المهدي:*%0a` +
                `الاسم: ${senderName}%0a` +
                `الرقم: ${senderPhone}%0a%0a` +
                `*معلومات المهدى إليه:*%0a` +
                `الاسم: ${recipientName}%0a` +
                `الرقم: ${recipientPhone}%0a%0a` +
                `*المبلغ الإجمالي:* ${totalPrice} ${providerInfo?.currency}`;
    } else {
      message = `Hello, I would like to pay for a gift card I just created.%0a%0a` +
                `*Sender Info:*%0a` +
                `Name: ${senderName}%0a` +
                `Phone: ${senderPhone}%0a%0a` +
                `*Recipient Info:*%0a` +
                `Name: ${recipientName}%0a` +
                `Phone: ${recipientPhone}%0a%0a` +
                `*Total Amount:* ${totalPrice} ${providerInfo?.currency}`;
    }

    window.open(`${url}?text=${message}`, "_blank");
  };

  if (isSuccess) {
    return (
      <div className="booking-page success-state p-6">
        <div className="bg-white rounded-3xl shadow-xl p-8 max-w-lg mx-auto text-center border border-slate-100">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <LuCheck size={40} />
          </div>
          <h2 className="text-2xl font-black text-slate-800 mb-2">
            {i18n.language?.startsWith('ar') ? 'تم إنشاء البطاقة بنجاح!' : 'Gift Card Created Successfully!'}
          </h2>
          <p className="text-slate-500 font-medium mb-8">
            {i18n.language?.startsWith('ar') 
              ? 'يرجى تحويل قيمة الخدمات لتأكيد البطاقة، ليتمكن المهدى إليه من استخدامها.' 
              : 'Please transfer the value of the services to confirm the card, so the recipient can use it.'}
          </p>

          <button
            onClick={handleWhatsAppPayment}
            className="w-full flex items-center justify-center gap-3 bg-[#25D366] text-white py-4 px-6 rounded-xl font-bold hover:bg-[#1ebd57] transition-colors mb-4 shadow-lg shadow-[#25D366]/30"
          >
            <IoLogoWhatsapp size={24} />
            {i18n.language?.startsWith('ar') ? 'تواصل عبر واتساب للدفع' : 'Contact via WhatsApp to Pay'}
          </button>
          
          <button
            onClick={onBack}
            className="text-slate-500 hover:text-slate-800 font-bold transition-colors"
          >
            {i18n.language?.startsWith('ar') ? 'العودة للرئيسية' : 'Back to Home'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-page">
      <div className="booking-container shadow-2xl rounded-2xl bg-white flex flex-col">
        {/* Progress Steps */}
        <div className="bg-slate-900 p-4 rounded-t-2xl flex items-center gap-4">
          <button onClick={onBack} className="text-white/70 hover:text-white transition-colors p-2">
             {i18n.language?.startsWith('ar') ? <LuArrowRight size={24}/> : <LuArrowLeft size={24}/>}
          </button>
          <div className="flex-1">
             <div className="flex gap-2 justify-center">
                <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 1 ? 'bg-amber-500' : 'bg-white/20'}`}></div>
                <div className={`h-2 rounded-full flex-1 max-w-[100px] transition-colors ${step >= 2 ? 'bg-amber-500' : 'bg-white/20'}`}></div>
             </div>
          </div>
          <div className="w-10"></div> {/* Spacer for balance */}
        </div>

        <div className="p-6 flex-1 relative pb-6">
          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-black text-slate-800 mb-6 text-center">
                {i18n.language?.startsWith('ar') ? 'اختر الخدمات المهداة' : 'Select Gifted Services'}
              </h2>

              <div className="flex flex-wrap gap-2 mb-6">
                {categoryOptions.map((category) => {
                  const effectiveSelectedCategory = selectedCategory === "all" || groupedServices[selectedCategory] ? selectedCategory : "all";
                  const isActive = effectiveSelectedCategory === category.key;
                  return (
                    <button
                      key={category.key}
                      onClick={() => setSelectedCategory(category.key)}
                      className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${isActive ? 'bg-amber-500 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    >
                      {category.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-6">
                {Object.entries(filteredGroupedServices).map(([category, categoryServices]) => (
                  <div key={category}>
                    <h3 className="text-sm font-bold text-slate-400 mb-3 capitalize flex items-center gap-2">
                      {category}
                    </h3>
                    <div className="grid grid-cols-1 gap-3">
                      {categoryServices.map((srv) => {
                        const isSelected = selectedServices.some(s => s.id === srv.id);
                        return (
                          <div
                            key={srv.id}
                            onClick={() => toggleService(srv)}
                            className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex justify-between items-center ${isSelected ? 'border-amber-500 bg-amber-50 shadow-md' : 'border-slate-100 hover:border-amber-200 hover:shadow-sm'}`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors ${isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-200 bg-white'}`}>
                                {isSelected && <LuCheck size={14} />}
                              </div>
                              <div>
                                <h3 className="font-bold text-slate-800">{i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}</h3>
                              </div>
                            </div>
                            <div className="font-bold text-amber-600">
                              {formatPrice(srv.price)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in max-w-md mx-auto">
              <h2 className="text-xl font-black text-slate-800 mb-6 text-center">
                {i18n.language?.startsWith('ar') ? 'بيانات الإهداء' : 'Gift Details'}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Sender Info */}
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
                  <h3 className="font-bold text-slate-700 border-b border-slate-200 pb-2">
                    {i18n.language?.startsWith('ar') ? 'بياناتك (المُهدي)' : 'Your Details (Sender)'}
                  </h3>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('clients.infoName', 'Full Name')}</label>
                    <div className="relative">
                      <LuUser className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
                      <input
                        type="text" required
                        className="w-full p-3 ps-10 border border-slate-200 rounded-xl focus:border-amber-500 outline-none"
                        value={senderName} onChange={(e) => setSenderName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">{t('modal.phone')}</label>
                    <div className="relative">
                      <LuPhone className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" size={18} />
                      <input
                        type="tel" required
                        className="w-full p-3 ps-10 border border-slate-200 rounded-xl focus:border-amber-500 outline-none"
                        placeholder="966xxxxxxxxx"
                        value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Recipient Info */}
                <div className="bg-amber-50 p-5 rounded-2xl border border-amber-200 space-y-4">
                  <h3 className="font-bold text-amber-800 border-b border-amber-200 pb-2">
                    {i18n.language?.startsWith('ar') ? 'بيانات المهدى إليه (المستفيد)' : 'Recipient Details'}
                  </h3>
                  <div>
                    <label className="block text-sm font-medium text-amber-800 mb-1">{t('clients.infoName', 'Full Name')}</label>
                    <div className="relative">
                      <LuUser className="absolute top-1/2 -translate-y-1/2 start-3 text-amber-500" size={18} />
                      <input
                        type="text" required
                        className="w-full p-3 ps-10 border border-amber-200 bg-white rounded-xl focus:border-amber-500 outline-none"
                        value={recipientName} onChange={(e) => setRecipientName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-amber-800 mb-1">{t('modal.phone')}</label>
                    <div className="relative">
                      <LuPhone className="absolute top-1/2 -translate-y-1/2 start-3 text-amber-500" size={18} />
                      <input
                        type="tel" required
                        className="w-full p-3 ps-10 border border-amber-200 bg-white rounded-xl focus:border-amber-500 outline-none"
                        placeholder="966xxxxxxxxx"
                        value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </form>

              {submitError && (
                <div className="mt-4 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 text-sm font-medium flex items-center gap-2 animate-fade-in">
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  {submitError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        {selectedServices.length > 0 && (
          <div className="sticky bottom-0 left-0 right-0 p-4 bg-white border-t border-slate-100 shadow-[0_-10px_30px_rgba(0,0,0,0.08)] rounded-b-2xl z-20 mt-auto">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400 font-bold uppercase mb-1">
                  {selectedServices.length} {i18n.language?.startsWith('ar') ? 'خدمات مختارة' : 'Services Selected'}
                </div>
                <div className="text-xl font-black text-slate-900">
                  {formatPrice(totalPrice)}
                </div>
              </div>
              
              {step === 1 ? (
                <button
                  onClick={() => setStep(2)}
                  className="px-8 py-3 bg-amber-500 text-white rounded-xl font-bold hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/30 cursor-pointer"
                >
                  {t('common.continue', 'Continue')}
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !senderName || senderPhone.replace(/\D/g, "").length < 9 || !recipientName || recipientPhone.replace(/\D/g, "").length < 9}
                  className="px-8 py-3 bg-amber-500 text-white rounded-xl font-bold hover:bg-amber-600 transition-all shadow-lg shadow-amber-500/30 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSubmitting ? <div className="spinner-small border-white"></div> : (i18n.language?.startsWith('ar') ? 'تأكيد البطاقة' : 'Confirm Card')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CreateGiftCard;
