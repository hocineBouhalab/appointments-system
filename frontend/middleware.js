export const config = {
  matcher: '/book/:path*',
};

export default async function middleware(request) {
  const url = new URL(request.url);
  url.pathname = '/index.html';

  const response = await fetch(url);
  let html = await response.text();

  // 1. تغيير عنوان الصفحة (Title)
  html = html.replace(
    '<title>Nexus | Intelligence in Scheduling</title>',
    '<title>حجز موعد</title>'
  );

  // 2. تغيير عنوان الـ Open Graph و Twitter بأمان تام (تجنب أخطاء Regex)
  html = html.split('content="Nexus | Intelligence in Scheduling"').join('content="حجز موعد"');

  // 3. تغيير الوصف (Description)
  html = html.split('content="نظام متكامل لإدارة المواعيد والعملاء والتقارير المالية باحترافية."').join('content="احجز موعدك الآن"');
  html = html.replace(
    /content="Nexus - نظام ذكي لإدارة المواعيد والخدمات للصالونات والعيادات والمراكز التجارية في الخليج."/g,
    'content="احجز موعدك الآن"'
  );

  // 4. إزالة جميع الروابط الخاصة بالأيقونات لمنع واتساب من التقاطها كصورة بديلة
  html = html.replace(/<link rel="apple-touch-icon"[\s\S]*?>/g, '');
  html = html.replace(/<link rel="icon"[\s\S]*?>/g, '');
  html = html.replace(/<link rel="manifest"[\s\S]*?>/g, '');

  // 5. خدعة ذكية: إضافة صورة وهمية (غير موجودة) لمنع واتساب من استخدام favicon الإفتراضي
  html = html.replace(
    '</head>',
    '  <meta property="og:image" content="https://bookingsystem.nexustec.xyz/dummy-no-image.png" />\n</head>'
  );

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
    },
  });
}
