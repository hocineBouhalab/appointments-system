const toNumber = (value, fallback = 0) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
};

export const isQuantityBasedService = (service = {}) =>
  Boolean(service?.useQuantitySelector);

export const getServiceMinQuantity = (service = {}) => {
  const min = Math.max(1, toNumber(service?.minQuantity, 1));
  return min;
};

export const getServiceMaxQuantity = (service = {}) => {
  const min = getServiceMinQuantity(service);
  const max = Math.max(min, toNumber(service?.maxQuantity, min));
  return max;
};

export const getServiceSelectedQuantity = (service = {}) => {
  if (!isQuantityBasedService(service)) return 1;
  const min = getServiceMinQuantity(service);
  const max = getServiceMaxQuantity(service);
  const quantity = Math.round(toNumber(service?.selectedQuantity, min));
  return Math.min(max, Math.max(min, quantity));
};

export const getServiceUnitPrice = (service = {}) =>
  toNumber(service?.unitPrice ?? service?.basePrice ?? service?.price, 0);

export const getServiceUnitDuration = (service = {}) =>
  Math.max(1, toNumber(service?.unitDuration ?? service?.baseDuration ?? service?.duration, 0));

export const applyQuantityToService = (service = {}, quantity = 1) => {
  if (!service) return service;
  if (!isQuantityBasedService(service)) return { ...service };

  const min = getServiceMinQuantity(service);
  const max = getServiceMaxQuantity(service);
  const safeQuantity = Math.min(max, Math.max(min, Math.round(toNumber(quantity, min))));
  const unitPrice = getServiceUnitPrice(service);
  const unitDuration = getServiceUnitDuration(service);

  return {
    ...service,
    selectedQuantity: safeQuantity,
    unitPrice,
    unitDuration,
    basePrice: unitPrice,
    baseDuration: unitDuration,
    price: unitPrice * safeQuantity,
    duration: unitDuration * safeQuantity,
  };
};

export const getServiceQuantityText = (service = {}, isArabic = false) => {
  if (!isQuantityBasedService(service)) return "";
  const quantity = getServiceSelectedQuantity(service);
  const label = isArabic
    ? (service?.quantityLabel_ar || service?.quantityLabel || "")
    : (service?.quantityLabel || service?.quantityLabel_ar || "");

  if (label) {
    return `${quantity} ${label}`;
  }

  return `x${quantity}`;
};

export const getServiceDisplayName = (service = {}, isArabic = false) => {
  if (!service) return "";
  return isArabic
    ? (service?.name_ar ||
        service?.nameAr ||
        service?.service?.nameAr ||
        service?.serviceNameAr ||
        service?.serviceName ||
        service?.name ||
        service?.service?.name ||
        "")
    : (service?.name ||
        service?.service?.name ||
        service?.serviceName ||
        service?.name_ar ||
        service?.nameAr ||
        service?.serviceNameAr ||
        service?.service?.nameAr ||
        "");
};

export const getServiceDisplayLabel = (service = {}, isArabic = false) => {
  const baseName = getServiceDisplayName(service, isArabic);
  const quantityText = getServiceQuantityText(service, isArabic);
  if (!quantityText) return baseName;
  return `${baseName} (${quantityText})`;
};
