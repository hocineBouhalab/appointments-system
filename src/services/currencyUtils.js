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
    dzd: "DA",
    da: "DA",
    "د.ج": "DA",
    sar: "﷼",
    "ر.س": "﷼",
    aed: "د.إ",
    "د.إ": "د.إ",
    mad: "درهم",
    "د.م": "درهم",
    "د.م.": "درهم",
    dh: "درهم",
    درهم: "درهم",
  };

  if (map[normalized]) return map[normalized];
  if (!normalized) return "$";
  return normalized.toUpperCase();
};

export const formatMoney = (value, currencyCode) => {
  const symbol = getCurrencySymbol(currencyCode);
  // Always use 'en-US' for the numeric part to keep standard digits (1, 2, 3...)
  const numeric = Number(value || 0).toLocaleString('en-US');
  
  // Returning `${numeric} ${symbol}` results in:
  // - English (LTR): "100 $" -> Symbol on the right
  // - Arabic (RTL): "$ 100" -> Symbol on the left
  return `${numeric} ${symbol}`;
};
