/**
 * Phone number normalization and matching utilities
 * Matches the logic used in frontend clientsService.js
 */

export const normalizePhoneNumber = (
  phone: string | null | undefined,
): string => {
  if (!phone) return "";
  // Convert Arabic-Indic numerals
  const arabicDigits = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  let str = String(phone);
  for (let i = 0; i < 10; i++) {
    str = str.replace(new RegExp(arabicDigits[i], "g"), String(i));
  }
  return str.replace(/\D/g, "");
};

export const extractPhoneCore = (
  phone: string | null | undefined,
  defaultPrefix = "966",
): string => {
  let normalized = normalizePhoneNumber(phone);
  if (!normalized) return "";

  // Strip international prefixes if present (e.g. 00966, 00213, 966, 213, etc.)
  const knownPrefixes = [
    "00966",
    "00213",
    "00971",
    "00965",
    "00974",
    "966",
    "213",
    "971",
    "965",
    "974",
    "212",
  ];
  for (const prefix of knownPrefixes) {
    if (
      normalized.startsWith(prefix) &&
      normalized.length > prefix.length + 6
    ) {
      normalized = normalized.substring(prefix.length);
      break;
    }
  }

  // Remove leading zeros
  normalized = normalized.replace(/^0+/, "");

  // Return last 9 digits as core mobile number identifier
  return normalized.length >= 9 ? normalized.slice(-9) : normalized;
};
