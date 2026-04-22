export const getCurrencySymbol = (currencyCode) => {
  const normalized = String(currencyCode || "")
    .trim()
    .toLowerCase();

  const map = {
    usd: "$",
    "$": "$",
    eur: "€",
    "€": "€",
    gbp: "£",
    "£": "£",
    jpy: "¥",
    cny: "¥",
    inr: "₹",
    rub: "₽",
    try: "₺",
    krw: "₩",
    dzd: "DZD",
    da: "DZD",
    "د.ج": "DZD",
    sar: "﷼",
    "ر.س": "SAR",
    aed: "AED",
    "د.إ": "AED",
  };

  if (map[normalized]) return map[normalized];
  if (!normalized) return "$";
  return normalized.toUpperCase();
};

export const formatMoney = (value, currencyCode, lang = 'en') => {
  const symbol = getCurrencySymbol(currencyCode);
  const numeric = Number(value || 0).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US');
  
  if (lang === 'ar') {
    // In Arabic, user requested currency on the left
    return `${symbol} ${numeric}`;
  } else {
    // In English, user requested currency on the right
    return `${numeric} ${symbol}`;
  }
};
