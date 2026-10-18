/**
 * Phone number normalization and matching utilities
 * Matches the logic used in frontend clientsService.js
 */

export const normalizePhoneNumber = (
  phone: string | null | undefined,
): string => {
  return String(phone || "").replace(/\D/g, "");
};

export const extractPhoneCore = (
  phone: string | null | undefined,
  defaultPrefix = "966",
): string => {
  let normalized = normalizePhoneNumber(phone);
  if (!normalized) return "";

  // Remove leading zeros
  normalized = normalized.replace(/^0+/, "");

  // Remove common country prefix if present and string is longer than 9 digits
  if (
    defaultPrefix &&
    normalized.startsWith(defaultPrefix) &&
    normalized.length > 9
  ) {
    normalized = normalized.substring(defaultPrefix.length);
  }

  // Return last 9 digits as core mobile number identifier
  return normalized.length >= 9 ? normalized.slice(-9) : normalized;
};
