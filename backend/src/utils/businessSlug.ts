export const createBusinessSlug = (
  name: string | null | undefined,
  businessId: string,
): string => {
  const normalizedName = (name || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

  if (normalizedName) {
    return normalizedName;
  }

  const idSuffix = businessId.replace(/[^a-z0-9]/gi, "").toLowerCase();
  return `salon-${idSuffix || "business"}`;
};
