export const config = {
  matcher: '/book/:path*',
};

export default async function middleware(request) {
  // نقوم بجلب الرابط الأساسي للموقع
  const url = new URL(request.url);
  
  // بدلاً من الصفحة المطلوبة، نقرأ ملف index.html الأساسي
  url.pathname = '/index.html';

  const response = await fetch(url);
  const text = await response.text();

  // نقوم بتبديل النصوص التسويقية لنظام Nexus بنصوص محايدة للحجز
  const modified = text
    .replace(/<title>.*?<\/title>/, '<title>حجز موعد</title>')
    .replace(/content="Nexus \\| Intelligence in Scheduling"/g, 'content="حجز موعد"')
    .replace(/content="Nexus - نظام ذكي لإدارة المواعيد والخدمات للصالونات والعيادات والمراكز التجارية في الخليج."/g, 'content="احجز موعدك الآن"')
    .replace(/content="نظام متكامل لإدارة المواعيد والعملاء والتقارير المالية باحترافية."/g, 'content="احجز موعدك الآن"')
    .replace(/<link rel="apple-touch-icon".*?>/g, '')
    .replace(/<link rel="icon".*?>/g, '')
    .replace(/<link rel="manifest".*?>/g, '');

  // نرسل الصفحة المعدلة إلى الزائر (أو واتساب)
  return new Response(modified, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}
