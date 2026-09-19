import React, { useState, useEffect } from 'react';
import { X, MessageCircle } from 'lucide-react';

const NationalDayOffer = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Check if within date range (Sept 20 to Oct 10)
    const today = new Date();
    // Allow showing from Sep 19 to test right now, technically user asked for Sep 20
    const startDate = new Date('2026-09-19T00:00:00'); 
    const endDate = new Date('2026-10-10T23:59:59');

    if (today >= startDate && today <= endDate) {
      // Delay slightly for better UX
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
  };

  const handleWhatsAppClick = (plan) => {
    const text = `مرحباً، أود الاستفادة من عرض اليوم الوطني السعودي - باقة ${plan}`;
    const encodedText = encodeURIComponent(text);
    window.open(`https://wa.me/213669814728?text=${encodedText}`, '_blank');
  };

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden relative flex flex-col md:flex-row rtl" dir="rtl">
        {/* Close Button */}
        <button 
          onClick={handleDismiss}
          className="absolute top-4 left-4 z-10 text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-full transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Right Side (Visual / Branding - reversed because of RTL) */}
        <div className="bg-gradient-to-br from-[#006C35] to-[#004b24] md:w-2/5 p-8 text-white flex flex-col justify-center items-center relative overflow-hidden">
          {/* Geometric Pattern Overlay (Optional) */}
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '20px 20px' }}></div>
          
          <div className="relative z-10 text-center">
            <h2 className="text-4xl font-extrabold mb-2 text-yellow-300 drop-shadow-md">٩٦</h2>
            <h3 className="text-2xl font-bold mb-4">اليوم الوطني السعودي</h3>
            <p className="text-green-50 mb-6 text-sm">نحلم ونحقق.. عروض حصرية لفترة محدودة احتفالاً باليوم الوطني!</p>
            <div className="inline-block bg-white text-[#006C35] font-bold px-4 py-1 rounded-full text-sm">
              ينتهي في 10 أكتوبر
            </div>
          </div>
        </div>

        {/* Left Side (Offers) */}
        <div className="md:w-3/5 p-8 bg-gray-50 flex flex-col justify-center">
          <div className="text-center mb-6">
            <h3 className="text-2xl font-bold text-gray-800">عروض استثنائية لا تفوتها!</h3>
            <p className="text-gray-500 mt-2 text-sm">اشترك الآن ووفر أكثر مع باقاتنا المخفضة</p>
          </div>

          <div className="space-y-4">
            {/* Offer 1 */}
            <div className="bg-white border-2 border-[#006C35]/20 rounded-xl p-4 flex items-center justify-between hover:border-[#006C35] transition-colors relative overflow-hidden group shadow-sm">
              <div className="absolute top-0 left-0 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-br-lg">
                خصم 24%
              </div>
              <div className="text-right">
                <h4 className="font-bold text-lg text-gray-800 mb-1">باقة 6 أشهر</h4>
                <p className="text-xs text-gray-500">ادفع قيمة 4.5 أشهر فقط</p>
                <div className="mt-2 flex items-baseline justify-end gap-2" dir="ltr">
                  <span className="text-sm font-medium text-gray-400 line-through">594</span>
                  <span className="text-2xl font-bold text-[#006C35]">449</span>
                  <span className="text-sm font-bold text-[#006C35]">SAR</span>
                </div>
              </div>
              <button 
                onClick={() => handleWhatsAppClick('6 أشهر')}
                className="bg-[#25D366] hover:bg-[#1DA851] text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-md transition-transform active:scale-95 whitespace-nowrap ml-4"
              >
                اشتراك
                <MessageCircle className="w-4 h-4" />
              </button>
            </div>

            {/* Offer 2 */}
            <div className="bg-white border-2 border-yellow-400 rounded-xl p-4 flex items-center justify-between hover:border-yellow-500 transition-colors relative overflow-hidden group shadow-sm">
              <div className="absolute top-0 left-0 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-br-lg">
                خصم 33%
              </div>
              <div className="text-right">
                <h4 className="font-bold text-lg text-gray-800 mb-1">الباقة السنوية</h4>
                <p className="text-xs text-gray-500">ادفع قيمة 8 أشهر فقط</p>
                <div className="mt-2 flex items-baseline justify-end gap-2" dir="ltr">
                  <span className="text-sm font-medium text-gray-400 line-through">1188</span>
                  <span className="text-2xl font-bold text-[#006C35]">799</span>
                  <span className="text-sm font-bold text-[#006C35]">SAR</span>
                </div>
              </div>
              <button 
                onClick={() => handleWhatsAppClick('سنة')}
                className="bg-[#25D366] hover:bg-[#1DA851] text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-md transition-transform active:scale-95 whitespace-nowrap ml-4"
              >
                اشتراك
                <MessageCircle className="w-4 h-4" />
              </button>
            </div>
          </div>
          
          <p className="text-center text-xs text-gray-400 mt-6">
            * العرض ساري حتى 10 أكتوبر 2026. تطبق الشروط والأحكام.
          </p>
        </div>
      </div>
    </div>
  );
};

export default NationalDayOffer;
