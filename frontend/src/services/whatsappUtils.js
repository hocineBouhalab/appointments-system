import { formatMoney, getCurrencySymbol } from "./currencyUtils";
import { formatTimeTo12Hour, padTime } from "./timeUtils";
import useAnalyticsStore from "../store/analyticsStore";
import { clientsService } from "./clientsService";

export const normalizeWhatsAppNumber = (rawInput) => {
  if (!rawInput) return "";
  const digitsOnly = String(rawInput).replace(/\D/g, "");
  const last9 = digitsOnly.slice(-9);
  if (last9.length < 7) return "";
  // Use clientsService helper to get default prefix mapping
  const prefix = clientsService && typeof clientsService.getPhoneCore === 'function' ? (useAnalyticsStore.getState().userData?.[0]?.phoneCountry === 'MA' ? '212' : '966') : '966';
  return prefix + last9;
};

export const getWhatsAppPaymentEnabled = (providerInfo) => {
  if (!providerInfo) return false;
  const socialMedia = providerInfo.socialMedia || {};
  const whatsappConfig = socialMedia.whatsapp || {};
  return !!whatsappConfig.paymentAfterBooking;
};

export const getWhatsAppNumberFromProvider = (providerInfo) => {
  if (!providerInfo) return "";
  const socialMedia = providerInfo.socialMedia || {};
  const whatsappConfig = socialMedia.whatsapp || {};
  const rawValue = whatsappConfig.value || "";
  return normalizeWhatsAppNumber(rawValue);
};

const buildArabicMessage = ({
  providerName,
  clientName,
  appointment,
  currencyCode,
}) => {
  const currencySym = getCurrencySymbol(currencyCode || "sar");
  const date = appointment.date || "";
  const time = appointment.time || "00:00";
  const servicesArr = appointment.services || [];
  const total = Number(appointment.price || 0);
  const subtotal = Number(appointment.subtotal || total);
  const discount = Number(appointment.discount || 0);

  const [y, m, d] = date ? date.split("-").map(Number) : [0, 0, 0];
  const dateObj = y ? new Date(y, m - 1, d) : null;
  const dateFormatted = dateObj
    ? new Intl.DateTimeFormat("ar-SA", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(dateObj)
    : date;

  const timeFormatted = formatTimeTo12Hour(time, "ar");

  const lines = [];
  lines.push(`🛎️ *طلب حجز جديد - ${providerName || "مزود الخدمة"}*`);
  lines.push("");
  lines.push(`👤 اسم العميل: *${clientName || appointment.name || "-"}*`);
  lines.push(`📞 رقم الهاتف: ${appointment.number || "-"}`);
  lines.push("");
  lines.push(`📅 *تاريخ الموعد:*`);
  lines.push(`   ${dateFormatted}`);
  lines.push(`⏰ *وقت الموعد:* ${timeFormatted}`);
  lines.push("");
  lines.push(`🧾 *الخدمات المختارة (${servicesArr.length}):*`);
  servicesArr.forEach((s, idx) => {
    const qty = Number(s.selectedQuantity || 1);
    const name = s.name_ar || s.name || "خدمة";
    const worker = s.workerName ? `\n   👷 ${s.workerName}` : "";
    const price = formatMoney(Number(s.price || 0), currencyCode || "sar");
    const qtyStr = qty > 1 ? ` × ${qty}` : "";
    lines.push(`   ${idx + 1}. ${name}${qtyStr} — ${price}${worker}`);
  });
  lines.push("");
  lines.push(`💸 *تفاصيل السعر:*`);
  lines.push(
    `   قبل الخصم: ${formatMoney(subtotal, currencyCode || "sar")} ` +
      (String(currencySym) !== String(currencyCode || "SAR") ? `(${currencySym})` : "")
  );
  if (discount > 0) {
    lines.push(`   🎁 قيمة الخصم: ${formatMoney(discount, currencyCode || "sar")}`);
  }
  if (appointment.loyaltyTier) {
    lines.push(`   ⭐ مستوى الولاء: ${appointment.loyaltyTier}`);
  }
  lines.push(
    `   💰 *المبلغ المطلوب: ${formatMoney(total, currencyCode || "sar")}*`
  );
  lines.push("");
  lines.push(
    `⏱️ *المدة الإجمالية:* ${Number(appointment.duration || 0)} دقيقة`
  );
  if (appointment.customerNote && appointment.customerNote.trim()) {
    lines.push(`\n📝 ملاحظة العميل: "${appointment.customerNote.trim()}"`);
  }
  lines.push("");
  lines.push("*--- اكمل الدفع لتأكيد الحجز ---*");
  lines.push(
    "يرجى تحويل المبلغ عبر خدمة الدفع المتاحة ثم إرسال إيصال الدفع في هذه المحادثة لتأكيد موعدك ✅"
  );
  lines.push("");
  lines.push("شاكرين اختياركم لنا، ونتطلع لخدمتكم 🙏");
  return lines.join("\n");
};

const buildEnglishMessage = ({
  providerName,
  clientName,
  appointment,
  currencyCode,
}) => {
  const currencySym = getCurrencySymbol(currencyCode || "sar");
  const date = appointment.date || "";
  const time = appointment.time || "00:00";
  const servicesArr = appointment.services || [];
  const total = Number(appointment.price || 0);
  const subtotal = Number(appointment.subtotal || total);
  const discount = Number(appointment.discount || 0);

  const [y, m, d] = date ? date.split("-").map(Number) : [0, 0, 0];
  const dateObj = y ? new Date(y, m - 1, d) : null;
  const dateFormatted = dateObj
    ? new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(dateObj)
    : date;

  const timeFormatted = formatTimeTo12Hour(time, "en");

  const lines = [];
  lines.push(`🛎️ *New Booking Request - ${providerName || "Service Provider"}*`);
  lines.push("");
  lines.push(`👤 Client Name: *${clientName || appointment.name || "-"}*`);
  lines.push(`📞 Phone: ${appointment.number || "-"}`);
  lines.push("");
  lines.push(`📅 *Appointment Date:*`);
  lines.push(`   ${dateFormatted}`);
  lines.push(`⏰ *Appointment Time:* ${timeFormatted}`);
  lines.push("");
  lines.push(`🧾 *Selected Services (${servicesArr.length}):*`);
  servicesArr.forEach((s, idx) => {
    const qty = Number(s.selectedQuantity || 1);
    const name = s.name || s.name_ar || "Service";
    const worker = s.workerName ? `\n   👷 ${s.workerName}` : "";
    const price = formatMoney(Number(s.price || 0), currencyCode || "sar");
    const qtyStr = qty > 1 ? ` × ${qty}` : "";
    lines.push(`   ${idx + 1}. ${name}${qtyStr} — ${price}${worker}`);
  });
  lines.push("");
  lines.push(`💸 *Pricing:*`);
  lines.push(
    `   Subtotal: ${formatMoney(subtotal, currencyCode || "sar")} ` +
      (String(currencySym) !== String(currencyCode || "SAR") ? `(${currencySym})` : "")
  );
  if (discount > 0) {
    lines.push(`   🎁 Discount: ${formatMoney(discount, currencyCode || "sar")}`);
  }
  if (appointment.loyaltyTier) {
    lines.push(`   ⭐ Loyalty Tier: ${appointment.loyaltyTier}`);
  }
  lines.push(
    `   💰 *TOTAL DUE: ${formatMoney(total, currencyCode || "sar")}*`
  );
  lines.push("");
  lines.push(`⏱️ *Total Duration:* ${Number(appointment.duration || 0)} minutes`);
  if (appointment.customerNote && appointment.customerNote.trim()) {
    lines.push(`\n📝 Client note: "${appointment.customerNote.trim()}"`);
  }
  lines.push("");
  lines.push("*--- Complete payment to confirm ---*");
  lines.push(
    "Please transfer the amount via your available payment method, then send the payment receipt in this chat to confirm your appointment ✅"
  );
  lines.push("");
  lines.push("Thank you for choosing us, we look forward to serving you 🙏");
  return lines.join("\n");
};

export const buildWhatsAppPaymentMessage = (params) => {
  const { isArabic } = params || {};
  if (isArabic) return buildArabicMessage(params || {});
  return buildEnglishMessage(params || {});
};

export const buildWhatsAppPaymentURL = ({
  providerInfo,
  clientName,
  appointment,
  isArabic,
}) => {
  const number = getWhatsAppNumberFromProvider(providerInfo);
  if (!number) return "";
  const currencyCode = providerInfo?.currency || "sar";
  const providerName =
    providerInfo?.displayName || providerInfo?.brandName || "";
  const message = buildWhatsAppPaymentMessage({
    providerName,
    clientName,
    appointment,
    currencyCode,
    isArabic,
  });
  return (
    "https://wa.me/" +
    number +
    "?text=" +
    encodeURIComponent(message)
  );
};
