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
  // Always use 'en-US' for the numeric part to keep standard digits (1, 2, 3...)
  const numeric = Number(value || 0).toLocaleString('en-US');
  
  if (lang?.startsWith('ar')) {
    // In Arabic, user requested currency on the left: "$ 100"
    return `${symbol} ${numeric}`;
  } else {
    // In English, user requested currency on the right: "100 $"
    return `${numeric} ${symbol}`;
  }
};
