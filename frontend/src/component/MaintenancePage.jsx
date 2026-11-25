import React from "react";
import { LuSparkles, LuRotateCw, LuClock, LuShieldCheck } from "react-icons/lu";

const MaintenancePage = () => {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4 relative overflow-hidden font-sans selection:bg-emerald-500 selection:text-white"
    >
      {/* Dynamic Background Blur Orbs */}
      <div className="absolute top-1/4 -right-20 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none animate-pulse duration-1000"></div>
      <div className="absolute bottom-1/4 -left-20 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-slate-800/40 rounded-full blur-[100px] pointer-events-none"></div>

      {/* Main Glass Card */}
      <div className="w-full max-w-lg bg-slate-800/70 backdrop-blur-2xl border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl relative z-10 text-center space-y-6">
        
        {/* Animated Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold tracking-wide">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
          <span>أعمال ترقية وصيانة مجدولة</span>
        </div>

        {/* Icon & Title */}
        <div className="space-y-3">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 ring-4 ring-white/10">
            <LuSparkles size={38} className="animate-spin duration-3000" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            نعمل على تحسين تجربتكِ 🌸
          </h1>
          <p className="text-slate-400 text-sm sm:text-base leading-relaxed max-w-md mx-auto">
            نقوم حالياً بتحديثات شاملة للبنية التحتية لتسريع النظام وتطوير تجربة الحجز بأعلى كفاءة تليق بكِ.
          </p>
        </div>

        {/* Highlights / Reassurance */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-right">
          <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-4 flex items-start gap-3">
            <LuClock className="text-emerald-400 shrink-0 mt-0.5" size={20} />
            <div>
              <p className="text-xs font-bold text-slate-300">المدة المتوقعة</p>
              <p className="text-xs text-slate-400 mt-0.5">30 إلى 45 دقيقة فقط</p>
            </div>
          </div>
          <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-4 flex items-start gap-3">
            <LuShieldCheck className="text-emerald-400 shrink-0 mt-0.5" size={20} />
            <div>
              <p className="text-xs font-bold text-slate-300">مواعيدكِ السابقة</p>
              <p className="text-xs text-slate-400 mt-0.5">محفوظة ومؤكدة بأمان</p>
            </div>
          </div>
        </div>

        {/* Status Callout */}
        <div className="bg-emerald-950/40 border border-emerald-500/20 rounded-2xl p-4 text-xs text-emerald-200/90 leading-relaxed">
          ✨ الحجوزات ولوحة التحكم متوقفة مؤقتاً أثناء التحديث، وسنعود لاستقبالكم فور الانتهاء مباشرة. شكراً لتفهمكم وصبركم!
        </div>

        {/* Refresh Button */}
        <button
          onClick={() => window.location.reload()}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-sm shadow-lg shadow-emerald-500/25 hover:from-emerald-400 hover:to-teal-500 active:scale-[0.98] transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <LuRotateCw size={17} />
          <span>تحديث الصفحة للتحقق من انتهاء الصيانة</span>
        </button>

        <p className="text-[11px] text-slate-400 font-medium">
          Nexus Booking Platform • System Update v2.0
        </p>
      </div>
    </div>
  );
};

export default MaintenancePage;
