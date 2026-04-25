import React from "react";
import { IoAlertCircleOutline, IoLogoWhatsapp, IoMailOutline, IoLockClosedOutline } from "react-icons/io5";
import { useTranslation } from "react-i18next";
import useAuthStore from "../store/useAuthStore";

const SuspendedAccount = () => {
  const { t, i18n } = useTranslation();
  const logout = useAuthStore((state) => state.logout);

  const handleContactSupport = () => {
    const message = i18n.language === 'ar' 
      ? "مرحباً Nexus Tech، حسابي معلق وأريد تجديد اشتراكي." 
      : "Hello Nexus Tech, my account is suspended and I want to renew my subscription.";
    window.open(`https://wa.me/213671704995?text=${encodeURIComponent(message)}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-[#050816] flex items-center justify-center p-4 font-sans" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-900/20 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-900/10 rounded-full blur-[120px]"></div>
      </div>

      <div className="relative w-full max-w-lg bg-slate-900/50 backdrop-blur-xl border border-white/10 rounded-[32px] p-8 md:p-12 text-center shadow-2xl animate-in fade-in zoom-in duration-500">
        <div className="mb-8 relative inline-block">
          <div className="w-24 h-24 bg-gradient-to-br from-rose-500 to-orange-500 rounded-3xl flex items-center justify-center text-white shadow-lg shadow-rose-500/20 animate-pulse">
            <IoLockClosedOutline size={48} />
          </div>
          <div className="absolute -top-2 -right-2 w-8 h-8 bg-white text-rose-600 rounded-full flex items-center justify-center shadow-lg">
            <IoAlertCircleOutline size={20} />
          </div>
        </div>

        <h1 className="text-3xl md:text-4xl font-black text-white mb-4 tracking-tight">
          {i18n.language === 'ar' ? "الحساب معلق" : "Account Suspended"}
        </h1>
        
        <p className="text-slate-400 text-lg mb-10 leading-relaxed">
          {i18n.language === 'ar' 
            ? "عذراً، يبدو أن اشتراكك قد انتهى أو أن حسابك معلق حالياً. يرجى التواصل مع الدعم الفني لتجديد اشتراكك واستعادة الوصول."
            : "Sorry, it looks like your subscription has expired or your account is currently suspended. Please contact technical support to renew and restore access."}
        </p>

        <div className="space-y-4">
          <button
            onClick={handleContactSupport}
            className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-2xl font-bold text-lg shadow-xl shadow-blue-500/25 transition-all active:scale-[0.98] flex items-center justify-center gap-3"
          >
            <IoLogoWhatsapp size={24} />
            {i18n.language === 'ar' ? "تواصل مع الدعم للتجديد" : "Contact Support to Renew"}
          </button>
          
          <button
            onClick={() => window.location.href = "mailto:hocinebouhalab@gmail.com"}
            className="w-full py-4 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-2xl font-bold transition-all flex items-center justify-center gap-3"
          >
            <IoMailOutline size={22} />
            {i18n.language === 'ar' ? "راسلنا عبر البريد" : "Email Support"}
          </button>
        </div>

        <div className="mt-12 pt-8 border-t border-white/5">
          <button 
            onClick={() => logout()}
            className="text-slate-500 hover:text-white text-sm font-medium transition-colors"
          >
            {i18n.language === 'ar' ? "تسجيل الخروج" : "Sign Out"}
          </button>
        </div>

        <div className="mt-6">
          <p className="text-slate-600 text-[10px] uppercase tracking-widest font-bold">
            Powered by Nexus Technology
          </p>
        </div>
      </div>
    </div>
  );
};

export default SuspendedAccount;
