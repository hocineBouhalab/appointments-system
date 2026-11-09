import { prisma } from "../lib/prisma";
import { getDayOfWeek } from "../utils/timeUtils";
import {
  getBusinessLoyaltyConfig,
  findClientByPhoneOrId,
  getClientActualVisits,
  evaluateQualifyingLoyaltyTier,
} from "./loyaltyService";
import appError from "../utils/appError";

export { getDayOfWeek };

export interface PriceCalculationParams {
  businessId: string;
  serviceId?: string;
  packageId?: string;
  date: string; // "YYYY-MM-DD"
  originalPrice?: number;
  promoCode?: string | null;
  clientId?: string | null;
  phone?: string | null;
  clientVisitCount?: number;
  itemName?: string;
  applyKidsDiscount?: boolean;
}

export interface PriceCalculationResult {
  itemName: string;
  itemType: "service" | "package";
  itemId: string;
  date: string;
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  discountSource: "offer" | "loyalty" | "kids" | "none";
  appliedOffer: any | null;
  appliedTier: any | null;
  appliedKidsDiscount: any | null;
}

// Helper to calculate offer discount amount
export const calculateOfferDiscountAmount = (
  offer: any,
  originalPrice: number,
): number => {
  if (!offer || originalPrice <= 0) return 0;
  const discountVal = Number(offer.discountValue);
  if (offer.discountType === "percentage") {
    return (originalPrice * discountVal) / 100;
  }
  if (offer.discountType === "fixed_price") {
    return Math.max(0, originalPrice - discountVal);
  }
  return Math.min(originalPrice, discountVal);
};

// Find matching offer for service, date, and promo code
export const findBestApplicableOffer = (
  offers: any[],
  serviceId: string,
  date: string,
  originalPrice: number,
  enteredPromoCode?: string | null,
): any | null => {
  if (!offers || offers.length === 0 || !serviceId || !date) return null;

  const dayOfWeek = getDayOfWeek(date);

  const matchingOffers = offers.filter((offer) => {
    if (!offer.enabled) return false;

    // Check included services (empty array means all services)
    const services = Array.isArray(offer.includedServices)
      ? offer.includedServices
      : [];
    if (services.length > 0 && !services.includes(serviceId)) return false;

    // Check promo code if required on this offer
    if (offer.promoCode && offer.promoCode.trim() !== "") {
      if (!enteredPromoCode) return false;
      const match =
        offer.promoCode.trim().toUpperCase() ===
        enteredPromoCode.trim().toUpperCase();
      if (!match) return false;
      if (offer.dayType === "promoCode") return true;
    }

    // Check day/schedule condition
    const dayType = offer.dayType;
    if (!dayType || dayType === "all" || dayType === "daily") {
      return true;
    } else if (dayType === "specific") {
      return offer.specificDate === date;
    } else if (dayType === "dateRange") {
      if (!offer.startDate || !offer.endDate) return false;
      return date >= offer.startDate && date <= offer.endDate;
    } else if (dayType === "weekly") {
      const days = Array.isArray(offer.weeklyDays)
        ? offer.weeklyDays
        : Array.isArray(offer.specificDays)
          ? offer.specificDays
          : [];
      return days.includes(dayOfWeek);
    } else if (dayType === "promoCode") {
      if (!enteredPromoCode || !offer.promoCode) return false;
      return (
        offer.promoCode.trim().toUpperCase() ===
        enteredPromoCode.trim().toUpperCase()
      );
    }

    return false;
  });

  if (matchingOffers.length === 0) return null;

  return matchingOffers.reduce((best, curr) => {
    const bestDiscount = calculateOfferDiscountAmount(best, originalPrice);
    const currDiscount = calculateOfferDiscountAmount(curr, originalPrice);
    return currDiscount > bestDiscount ? curr : best;
  });
};

/**
 * Central Pricing Engine:
 * Evaluates Service/Package price, checks active Offers, evaluates Loyalty Tiers,
 * checks Kids/Custom discount, and returns optimal pricing.
 */
export const calculateBookingPrice = async (
  params: PriceCalculationParams,
): Promise<PriceCalculationResult> => {
  const {
    businessId,
    serviceId,
    packageId,
    date,
    originalPrice: priceParam,
    promoCode,
    clientId,
    phone,
    clientVisitCount,
    itemName: preItemName,
    applyKidsDiscount = false,
  } = params;

  if (!serviceId && !packageId) {
    throw new appError("Either serviceId or packageId must be provided", 400);
  }

  let itemName = preItemName || "";
  let itemType: "service" | "package" = packageId ? "package" : "service";
  let itemId = packageId || serviceId || "";
  let basePrice = priceParam !== undefined ? Number(priceParam) : 0;

  // 1. Determine Item and Base Price (only query if not provided)
  if (basePrice <= 0 || !itemName) {
    if (packageId) {
      const pkg = await prisma.package.findFirst({
        where: { id: packageId, businessId },
        select: { id: true, name: true, price: true },
      });
      if (!pkg) {
        throw new appError("Package not found", 404);
      }
      itemName = pkg.name;
      itemType = "package";
      itemId = pkg.id;
      basePrice = Number(pkg.price);
    } else if (serviceId) {
      const service = await prisma.service.findFirst({
        where: { id: serviceId, businessId },
        select: { id: true, name: true, price: true },
      });
      if (!service) {
        throw new appError("Service not found", 404);
      }
      itemName = service.name;
      itemType = "service";
      itemId = service.id;
      basePrice = Number(service.price);
    }
  }

  // 2. Check Offers
  let bestOffer: any = null;
  let offerDiscountAmount = 0;

  if (itemType === "service" && serviceId) {
    const offers = await prisma.offer.findMany({
      where: { businessId, enabled: true },
    });

    bestOffer = findBestApplicableOffer(
      offers,
      serviceId,
      date,
      basePrice,
      promoCode,
    );

    if (bestOffer) {
      offerDiscountAmount = calculateOfferDiscountAmount(bestOffer, basePrice);
    }
  }

  // 3. Check Loyalty Program via unified loyaltyService
  let appliedTier: any = null;
  let loyaltyDiscountAmount = 0;
  const loyaltyConfig = await getBusinessLoyaltyConfig(businessId);

  if (
    loyaltyConfig?.enabled &&
    (clientId || phone || clientVisitCount !== undefined)
  ) {
    let visits = clientVisitCount ?? 0;

    // Check DB for visits if not explicitly passed or if passed as 0
    if (clientVisitCount === undefined || clientVisitCount === 0) {
      const client = await findClientByPhoneOrId(businessId, {
        clientId,
        phone,
      });
      if (client) {
        visits = await getClientActualVisits(businessId, client);
      }
    }

    // Evaluate tier using unified logic
    appliedTier = evaluateQualifyingLoyaltyTier(
      loyaltyConfig,
      visits,
      serviceId,
      itemType,
    );

    if (appliedTier) {
      loyaltyDiscountAmount =
        (basePrice * Number(appliedTier.discountPercentage)) / 100;
    }
  }

  // 4. Check Kids / Custom Discount
  let kidsDiscountAmount = 0;
  let appliedKidsDiscount: any = null;
  if (applyKidsDiscount && loyaltyConfig?.kidsDiscount?.enabled) {
    const pct = Number(loyaltyConfig.kidsDiscount.percentage || 0);
    if (pct > 0) {
      kidsDiscountAmount = (basePrice * pct) / 100;
      appliedKidsDiscount = loyaltyConfig.kidsDiscount;
    }
  }

  // 5. Pick Best Discount
  let totalDiscount = 0;
  let discountSource: "offer" | "loyalty" | "kids" | "none" = "none";

  if (
    loyaltyDiscountAmount >= offerDiscountAmount &&
    loyaltyDiscountAmount >= kidsDiscountAmount &&
    loyaltyDiscountAmount > 0
  ) {
    totalDiscount = loyaltyDiscountAmount;
    discountSource = "loyalty";
  } else if (
    offerDiscountAmount >= loyaltyDiscountAmount &&
    offerDiscountAmount >= kidsDiscountAmount &&
    offerDiscountAmount > 0
  ) {
    totalDiscount = offerDiscountAmount;
    discountSource = "offer";
  } else if (kidsDiscountAmount > 0) {
    totalDiscount = kidsDiscountAmount;
    discountSource = "kids";
  }

  const finalPrice = Math.max(0, basePrice - totalDiscount);

  return {
    itemName,
    itemType,
    itemId,
    date,
    originalPrice: basePrice,
    finalPrice: Math.round(finalPrice * 100) / 100,
    discountAmount: Math.round(totalDiscount * 100) / 100,
    discountSource,
    appliedOffer: discountSource === "offer" ? bestOffer : null,
    appliedTier: discountSource === "loyalty" ? appliedTier : null,
    appliedKidsDiscount: discountSource === "kids" ? appliedKidsDiscount : null,
  };
};
