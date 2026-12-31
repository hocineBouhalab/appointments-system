import React, { useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import usePublicBookingStore from "../../store/publicBookingStore";
import { giftCardService } from "../../services/giftCardService";
import { useTranslation } from "react-i18next";
import { formatMoney, getCurrencySymbol } from "../../services/currencyUtils";
import { LuCheck, LuUser, LuPhone, LuArrowRight, LuArrowLeft, LuPackage, LuSparkles } from "react-icons/lu";
import { IoLogoWhatsapp } from "react-icons/io5";
import SocialMediaLinks from "./SocialMediaLinks";
import useAnalyticsStore from "../../store/analyticsStore";

const CreateGiftCard = ({ onBack }) => {
  const { uid } = useParams();
  const { t, i18n } = useTranslation();
  const { providerInfo, services, packages } = usePublicBookingStore();

  const [step, setStep] = useState(1);
  const [giftType, setGiftType] = useState("services");
  const [selectedServices, setSelectedServices] = useState([]);
  const [selectedPackage, setSelectedPackage] = useState(null);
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
  const totalPrice = giftType === "package" && selectedPackage 
    ? (parseFloat(selectedPackage.packagePrice) || 0) 
    : selectedServices.reduce((sum, s) => sum + (parseFloat(s.price) || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const senderClean = senderPhone.replace(/\D/g, "");
    const recipientClean = recipientPhone.replace(/\D/g, "");
    if (!senderName || senderClean.length < 9 || !recipientName || recipientClean.length < 9) return;
    if (giftType === "services" && selectedServices.length === 0) return;
    if (giftType === "package" && !selectedPackage) return;
    
    setSubmitError("");
    setIsSubmitting(true);
    
    try {
      const giftCardData = {
        senderName,
        senderPhone,
        recipientName,
        recipientPhone,
        services: giftType === "package" ? selectedPackage.services.map(s => ({
          id: s.id || "",
          name: s.name || "",
          name_ar: s.name_ar || s.name || "",
          price: 0,
          duration: s.duration || 30,
          restDuration: Number(s.restDuration || 0),
          hasRest: !!s.hasRest,
          allowParallel: !!s.allowParallel
        })) : selectedServices.map(s => ({
          id: s.id || "",
          name: s.name || "",
          name_ar: s.name_ar || s.name || "",
          price: s.price || 0,
          duration: s.duration || 30,
          restDuration: Number(s.restDuration || 0),
          hasRest: !!s.hasRest,
          allowParallel: !!s.allowParallel
        })),
        amount: totalPrice,
        totalPrice,
        isPackage: giftType === "package",
        packageId: giftType === "package" ? selectedPackage.id : null,
        packageName: giftType === "package" ? selectedPackage.name : null,
        packageName_ar: giftType === "package" ? selectedPackage.name_ar : null,
        status: "pending",
        isUsed: false,
        providerId: uid,
        businessId: uid
      };

      await giftCardService.createGiftCard(uid, giftCardData);
      setIsSuccess(true);
    } catch (error) {
      console.error(error);
      const msg =
        error.userMessage ||
        error.response?.data?.message ||
        (i18n.language?.startsWith('ar')
          ? 'حدث خطأ أثناء إنشاء البطاقة. يرجى المحاولة مرة أخرى.'
          : 'An error occurred while creating the gift card. Please try again.');
      setSubmitError(msg);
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
        const last9 = whatsappNumber.slice(-9);
        const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
        const prefix = country === 'MA' ? '212' : '966';
        url = `https://wa.me/${prefix}${last9}`;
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
                `*المبلغ الإجمالي:* ${totalPrice} ${getCurrencySymbol(providerInfo?.currency)}`;
    } else {
      message = `Hello, I would like to pay for a gift card I just created.%0a%0a` +
                `*Sender Info:*%0a` +
                `Name: ${senderName}%0a` +
                `Phone: ${senderPhone}%0a%0a` +
                `*Recipient Info:*%0a` +
                `Name: ${recipientName}%0a` +
                `Phone: ${recipientPhone}%0a%0a` +
                `*Total Amount:* ${totalPrice} ${getCurrencySymbol(providerInfo?.currency)}`;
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
      <div className="booking-container flex flex-col">
        {/* Progress Steps */}
        <div className="flex h-16 items-center gap-4 border-b border-mahj-line bg-white px-4">
          <button onClick={onBack} className="text-mahj-ink-soft hover:text-mahj-violet transition-colors p-2">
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

        <div className="p-4 sm:p-6 flex-1 relative pb-28 lg:pb-6">
          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-black text-slate-800 mb-6 text-center">
                {i18n.language?.startsWith('ar') ? 'اختر الخدمات المهداة' : 'Select Gifted Services'}
              </h2>

              <div className="flex bg-slate-100 p-1 rounded-xl mb-6">
                <button
                  onClick={() => setGiftType("services")}
                  className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${giftType === "services" ? "bg-white text-amber-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  <LuSparkles size={16} />
                  {i18n.language?.startsWith('ar') ? 'خدمات' : 'Services'}
                </button>
                <button
                  onClick={() => setGiftType("package")}
                  className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${giftType === "package" ? "bg-white text-amber-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                >
                  <LuPackage size={16} />
                  {i18n.language?.startsWith('ar') ? 'باقات' : 'Packages'}
                </button>
              </div>

              {giftType === "services" ? (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="min-w-0">
                  <div className="flex flex-wrap gap-2 mb-6">
                    {categoryOptions.map((category) => {
                      const effectiveSelectedCategory = selectedCategory === "all" || groupedServices[selectedCategory] ? selectedCategory : "all";
                      const isActive = effectiveSelectedCategory === category.key;
                      return (
                        <button
                          key={category.key}
                          onClick={() => setSelectedCategory(category.key)}
                          className={`px-3 py-2 rounded-full border text-sm font-bold transition-all ${isActive ? 'bg-slate-900 text-white border-slate-900 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}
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
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {categoryServices.map((srv) => {
                            const isSelected = selectedServices.some(s => s.id === srv.id);
                            return (
                              <div
                                key={srv.id}
                                onClick={() => toggleService(srv)}
                                className={`service-card w-full p-4 rounded-mahj-lg border text-start cursor-pointer transition-all flex justify-between items-center ${isSelected ? 'border-mahj-violet bg-mahj-violet-tint shadow-sm' : 'border-mahj-line hover:border-mahj-violet/40 bg-white'}`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors ${isSelected ? 'bg-mahj-violet border-mahj-violet text-white' : 'border-mahj-line bg-white'}`}>
                                    {isSelected && <LuCheck size={14} />}
                                  </div>
                                  <div>
                                    <h3 className="font-bold text-slate-800">{i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}</h3>
                                    <p className="mt-0.5 text-xs text-mahj-muted">
                                      {srv.duration || 30} {i18n.language?.startsWith('ar') ? 'دقيقة' : 'min'}
                                    </p>
                                    {(i18n.language?.startsWith('ar') ? srv.description_ar : srv.description) && (
                                      <p className="mt-1 line-clamp-1 text-xs text-mahj-muted">
                                        {i18n.language?.startsWith('ar') ? srv.description_ar : srv.description}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5 font-bold text-mahj-violet-dark">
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
                  <aside className="hidden lg:block">
                    <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                      <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص بطاقة الإهداء' : 'Gift card summary'}</h3>
                      <div className="mt-3 border-b border-mahj-line pb-3 text-sm font-bold text-mahj-ink">
                        {selectedServices.length} {i18n.language?.startsWith('ar') ? 'خدمات مختارة' : 'services selected'}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'الإجمالي' : 'Total'}</span>
                        <span className="text-xl font-extrabold text-mahj-ink">{formatPrice(totalPrice)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        disabled={selectedServices.length === 0}
                        className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                      >
                        {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
                      </button>
                    </div>
                  </aside>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(!packages || packages.length === 0) ? (
                    <div className="p-4 bg-slate-50 text-slate-500 rounded-lg text-center border border-slate-200">
                      {i18n.language?.startsWith('ar') ? 'لا توجد باقات متاحة حالياً.' : 'No packages available.'}
                    </div>
                  ) : (
                    packages.map((pkg) => {
                      const isSelected = selectedPackage?.id === pkg.id;
                      return (
                         <div
                          key={pkg.id}
                          onClick={() => setSelectedPackage(pkg)}
                          className={`p-4 rounded-mahj-lg border cursor-pointer transition-all flex flex-col ${isSelected ? 'border-mahj-violet bg-mahj-violet-tint shadow-sm' : 'border-mahj-line bg-white hover:border-mahj-violet/40'}`}
                        >
                           <div className="flex justify-between items-start mb-3">
                             <div className="flex items-start gap-3">
                               <div className={`w-6 h-6 shrink-0 rounded-md border-2 flex items-center justify-center transition-colors ${isSelected ? 'bg-amber-500 border-amber-500 text-white' : 'border-slate-200 bg-white text-slate-400'}`}>
                                 {isSelected ? <LuCheck size={14} /> : <LuPackage size={14} />}
                               </div>
                               <div>
                                 <h3 className="font-bold text-slate-800">{i18n.language?.startsWith('ar') && pkg.name_ar ? pkg.name_ar : pkg.name}</h3>
                                 {pkg.totalDuration && (
                                   <div className="text-xs text-slate-500 font-medium mt-1">{pkg.totalDuration} {i18n.language?.startsWith('ar') ? 'دقيقة' : 'min'}</div>
                                 )}
                               </div>
                             </div>
                             <div className="font-bold text-amber-600">
                               {formatPrice(pkg.packagePrice)}
                             </div>
                           </div>
                           <div className={`mt-2 pt-3 border-t ${isSelected ? 'border-amber-200' : 'border-slate-100'}`}>
                             <div className="text-[10px] font-bold text-slate-400 uppercase mb-2 text-start">
                               {i18n.language?.startsWith('ar') ? 'الخدمات المشمولة' : 'Services Included'}
                             </div>
                             <div className="flex flex-wrap gap-1.5">
                               {(pkg.services || []).map((srv, idx) => (
                                 <span key={idx} className={`text-[11px] px-2 py-1 rounded-md font-medium border ${isSelected ? 'bg-amber-100 border-amber-200 text-amber-700' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
                                   {i18n.language?.startsWith('ar') && srv.name_ar ? srv.name_ar : srv.name}
                                 </span>
                               ))}
                             </div>
                           </div>
                        </div>
                      );
                    })
                  )}
                </div>
                  <aside className="hidden lg:block">
                    <div className="sticky top-6 rounded-mahj-lg border border-mahj-line bg-mahj-paper p-5">
                      <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص بطاقة الإهداء' : 'Gift card summary'}</h3>
                      <div className="mt-3 border-b border-mahj-line pb-3 text-sm font-bold text-mahj-ink">
                        {selectedPackage ? (selectedPackage.name_ar || selectedPackage.name) : (i18n.language?.startsWith('ar') ? 'لم تختاري باقة' : 'No package selected')}
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-sm font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'الإجمالي' : 'Total'}</span>
                        <span className="text-xl font-extrabold text-mahj-ink">{formatPrice(totalPrice)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        disabled={!selectedPackage}
                        className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                      >
                        {i18n.language?.startsWith('ar') ? 'متابعة' : 'Continue'}
                      </button>
                    </div>
                  </aside>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in mx-auto w-full max-w-5xl">
              <h2 className="text-xl font-black text-slate-800 mb-6 text-center">
                {i18n.language?.startsWith('ar') ? 'بيانات الإهداء' : 'Gift Details'}
              </h2>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
              <form onSubmit={handleSubmit} className="grid min-w-0 gap-4 md:grid-cols-2">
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
                        placeholder={(() => {
                          const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
                          const prefix = country === 'MA' ? '212' : '966';
                          return `${prefix}xxxxxxxxx`;
                        })()}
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
                        placeholder={(() => {
                          const country = useAnalyticsStore.getState().userData?.[0]?.phoneCountry;
                          const prefix = country === 'MA' ? '212' : '966';
                          return `${prefix}xxxxxxxxx`;
                        })()}
                        value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </form>
              <aside className="hidden lg:block">
                <div className="sticky top-6 rounded-xl border border-mahj-line bg-mahj-paper p-5">
                  <h3 className="text-sm font-extrabold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'ملخص البطاقة' : 'Gift card summary'}</h3>
                  <div className="mt-3 border-b border-mahj-line pb-3 text-sm font-bold text-mahj-ink">
                    {giftType === 'package' ? (selectedPackage?.name_ar || selectedPackage?.name) : `${selectedServices.length} ${i18n.language?.startsWith('ar') ? 'خدمات' : 'services'}`}
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-sm font-bold text-mahj-muted">{i18n.language?.startsWith('ar') ? 'الإجمالي' : 'Total'}</span>
                    <span className="text-xl font-extrabold text-mahj-ink">{formatPrice(totalPrice)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={isSubmitting || !senderName || senderPhone.replace(/\D/g, "").length < 9 || !recipientName || recipientPhone.replace(/\D/g, "").length < 9}
                    className="mt-5 min-h-11 w-full rounded-mahj-md bg-mahj-violet px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50"
                  >
                    {isSubmitting ? (i18n.language?.startsWith('ar') ? 'جاري الإنشاء...' : 'Creating...') : (i18n.language?.startsWith('ar') ? 'تأكيد البطاقة' : 'Confirm Card')}
                  </button>
                </div>
              </aside>
              </div>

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
        {((giftType === "services" && selectedServices.length > 0) || (giftType === "package" && selectedPackage)) && (
          <div className="fixed inset-x-0 bottom-0 z-[100] border-t border-mahj-line bg-white p-3 shadow-[0_-15px_30px_rgba(23,26,43,0.08)] lg:hidden">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400 font-bold uppercase mb-1">
                  {giftType === "package" 
                    ? (i18n.language?.startsWith('ar') ? 'باقة مختارة' : 'Selected Package')
                    : `${selectedServices.length} ${i18n.language?.startsWith('ar') ? 'خدمات مختارة' : 'Services Selected'}`}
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

      <SocialMediaLinks socialMedia={providerInfo?.socialMedia} />
    </div>
  );
};

export default CreateGiftCard;
