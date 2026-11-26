import { publicBookingApi } from "../api/publicBookingApi";
import { offersApi } from "../api/offersApi";

/**
 * Unified Offer Service
 * Handles all offer and discount logic for both internal and public bookings,
 * with backend-authoritative calculation via /price-preview and /calculate-discount APIs.
 */

/**
 * Calculate discount amount from an offer
 * @param {Object} offer - The offer object
 * @param {number} originalPrice - The original service price
 * @returns {number} The discount amount
 */
export const getOfferDiscountAmount = (offer, originalPrice) => {
  if (!offer) return 0;
  
  if (offer.discountType === 'percentage') {
    return (originalPrice * offer.discountValue) / 100;
  } else if (offer.discountType === 'fixed_price') {
    return Math.max(0, originalPrice - offer.discountValue);
  } else {
    return offer.discountValue;
  }
};

/**
 * Calculate price after applying offer discount
 * @param {number} originalPrice - The original service price
 * @param {Object} offer - The offer object
 * @returns {number} The discounted price
 */
export const getOfferPrice = (originalPrice, offer) => {
  if (!offer) return originalPrice;
  
  if (offer.discountType === 'percentage') {
    return originalPrice - (originalPrice * (offer.discountValue / 100));
  } else if (offer.discountType === 'fixed_price') {
    return Math.min(originalPrice, offer.discountValue);
  } else {
    return Math.max(0, originalPrice - offer.discountValue);
  }
};

/**
 * Find the applicable offer for a given service and date
 * Returns the offer with the best discount if multiple matches exist
 * @param {Array} offers - Array of offer objects
 * @param {string} selectedDate - The selected booking date (YYYY-MM-DD format)
 * @param {string} serviceId - The service ID
 * @param {number} originalPrice - The original service price (used for comparing best discount)
 * @returns {Object|null} The applicable offer or null
 */
export const getApplicableOffer = (offers, selectedDate, serviceId, originalPrice = null, enteredPromoCode = null) => {
  console.log("🎯 getApplicableOffer called with:", { 
    offersCount: offers?.length, 
    selectedDate, 
    serviceId, 
    originalPrice 
  });
  
  if (!offers || !selectedDate || !serviceId) {
    console.log("⚠️ Early return: missing params");
    return null;
  }

  // Parse date correctly without timezone issues
  const [year, month, day] = selectedDate.split('-');
  const selectedDateObj = new Date(year, month - 1, day);
  
  const dayOfWeek = selectedDateObj.toLocaleDateString('en-US', { weekday: 'long' });
  console.log("📅 Day of week for", selectedDate, "is:", dayOfWeek, "(" + selectedDateObj.toString() + ")");
  
  // Find matching offers
  const matchingOffers = offers.filter(offer => {
    console.log("🔍 Checking offer:", offer.name, "| enabled:", offer.enabled, "| dayType:", offer.dayType);
    
    if (!offer.enabled) {
      console.log("  ❌ Disabled");
      return false;
    }
    // Check included services (empty means all services)
    if (Array.isArray(offer.includedServices) && offer.includedServices.length > 0) {
      if (!offer.includedServices.includes(serviceId)) {
        console.log("  ❌ Service not in includedServices:", offer.includedServices);
        return false;
      }
    }
    
    if (offer.promoCode) {
      if (!enteredPromoCode) {
        console.log("  ❌ Promo code required but none entered");
        return false;
      }
      const match = offer.promoCode.trim().toUpperCase() === enteredPromoCode.trim().toUpperCase();
      console.log("  🎫 Promo code check:", offer.promoCode, "vs", enteredPromoCode, "->", match ? "✅ MATCH" : "❌");
      if (!match) return false;
      if (offer.dayType === "promoCode") return true;
    }

    if (!offer.dayType || offer.dayType === "all" || offer.dayType === "daily") {
      return true;
    } else if (offer.dayType === 'specific' && offer.specificDate) {
      // Check if date matches exactly
      const [offerYear, offerMonth, offerDay] = offer.specificDate.split('-');
      const offerDateObj = new Date(offerYear, offerMonth - 1, offerDay);
      const match = selectedDateObj.toDateString() === offerDateObj.toDateString();
      console.log("  📅 Specific date check:", offer.specificDate, "vs", selectedDate, "->", match ? "✅ MATCH" : "❌");
      return match;
    } else if (offer.dayType === 'dateRange' && offer.startDate && offer.endDate) {
      // Check if date falls within the range
      const [startYear, startMonth, startDay] = offer.startDate.split('-');
      const startDateObj = new Date(startYear, startMonth - 1, startDay);
      const [endYear, endMonth, endDay] = offer.endDate.split('-');
      const endDateObj = new Date(endYear, endMonth - 1, endDay);
      // Ensure all dates have time set to 00:00:00 for accurate comparison
      startDateObj.setHours(0, 0, 0, 0);
      endDateObj.setHours(0, 0, 0, 0);
      selectedDateObj.setHours(0, 0, 0, 0);
      const match = selectedDateObj >= startDateObj && selectedDateObj <= endDateObj;
      console.log("  📅 Date range check:", offer.startDate, "to", offer.endDate, "vs", selectedDate, "->", match ? "✅ MATCH" : "❌");
      return match;
    } else if (offer.dayType === 'weekly') {
      const days = Array.isArray(offer.weeklyDays) && offer.weeklyDays.length > 0
        ? offer.weeklyDays
        : Array.isArray(offer.specificDays)
          ? offer.specificDays
          : [];
      // Check if day of week matches
      const match = days.includes(dayOfWeek);
      console.log("  📅 Weekly check:", dayOfWeek, "in", days, "->", match ? "✅ MATCH" : "❌");
      return match;
    } else if (offer.dayType === 'promoCode' && offer.promoCode) {
      if (!enteredPromoCode) {
        console.log("  ❌ Promo code required but none entered");
        return false;
      }
      const match = offer.promoCode.trim().toUpperCase() === enteredPromoCode.trim().toUpperCase();
      console.log("  🎫 Promo code check:", offer.promoCode, "vs", enteredPromoCode, "->", match ? "✅ MATCH" : "❌");
      return match;
    }
    console.log("  ⚠️ Unknown dayType or missing data");
    return false;
  });
  
  console.log("📦 Matching offers found:", matchingOffers.length);
  
  if (!matchingOffers.length) {
    console.log("⚠️ No matching offers");
    return null;
  }
  
  // Return offer with best discount if multiple matches
  // Use originalPrice for comparison if available, otherwise use heuristic
  const bestOffer = matchingOffers.reduce((best, current) => {
    const computeScore = (offer) => {
      if (originalPrice && originalPrice > 0) {
        return getOfferDiscountAmount(offer, originalPrice);
      }
      // Heuristic: for percentage use the percentage value, for fixed use the fixed amount
      return offer.discountType === 'percentage' ? offer.discountValue : offer.discountValue;
    };

    const bestScore = computeScore(best);
    const currentScore = computeScore(current);
    console.log("🏆 Score comparison:", { bestOffer: best.name, bestScore, currentOffer: current.name, currentScore });
    return currentScore > bestScore ? current : best;
  });
  
  console.log("✅ Best offer selected:", bestOffer.name);
  return bestOffer;
};

/**
 * Authoritative price preview from Backend pricing engine
 * Calls POST /api/v1/public/:businessId/price-preview for public bookings
 * or GET /api/v1/offers/calculate-discount for dashboard bookings.
 */
export const fetchBackendPricePreview = async ({
  businessId,
  isPublic = false,
  date,
  serviceId,
  services,
  packageId,
  clientPhone,
  promoCode,
  applyKidsDiscount = false,
}) => {
  try {
    if (isPublic && businessId) {
      const payload = {
        date,
        serviceId,
        services,
        packageId,
        clientPhone,
        promoCode,
        applyKidsDiscount,
      };
      const res = await publicBookingApi.getPricePreview(businessId, payload);
      if (res && res.finalPrice !== undefined) {
        return {
          finalPrice: Number(res.finalPrice),
          originalTotal: Number(res.originalTotal ?? 0),
          discountAmount: Number(res.discountAmount ?? 0),
          appliedOffer: res.appliedOffer || null,
          appliedTier: res.appliedTier || null,
          breakdown: res.breakdown || [],
        };
      }
    } else {
      // Dashboard calculation
      const res = await offersApi.calculateDiscount({
        serviceId,
        date,
        promoCode,
      });
      if (res && res.finalPrice !== undefined) {
        return {
          finalPrice: Number(res.finalPrice),
          originalTotal: Number(res.originalPrice ?? 0),
          discountAmount: Number(res.discountAmount ?? 0),
          appliedOffer: res.appliedOffer || null,
          appliedTier: res.appliedTier || null,
          breakdown: [],
        };
      }
    }
  } catch (error) {
    console.warn("Backend price preview failed, falling back to local calculation:", error);
  }
  return null;
};

/**
 * Calculate final price after applying all applicable discounts
 * Checks both offers and loyalty discounts (if applicable)
 * Returns the best (lowest) price
 * @param {Object} options - Configuration object
 * @param {Array} options.offers - Array of offer objects
 * @param {string} options.selectedDate - The selected booking date
 * @param {string} options.serviceId - The service ID
 * @param {number} options.originalPrice - The original service price
 * @param {Object} options.loyaltyTier - The loyalty tier object (optional)
 * @returns {Object} { finalPrice, discountAmount, appliedOffer, appliedTier }
 */
export const calculateFinalPrice = ({
  offers = [],
  selectedDate = null,
  serviceId = null,
  originalPrice = 0,
  loyaltyTier = null,
  enteredPromoCode = null,
}) => {
  let finalPrice = originalPrice;
  let discountAmount = 0;
  let appliedOffer = null;
  let appliedTier = null;

  console.log("💰 CALCULATING FINAL PRICE:");
  console.log("  Original Price:", originalPrice);

  // Check offers first
  if (offers && Array.isArray(offers) && selectedDate && serviceId) {
    const applicableOffer = getApplicableOffer(offers, selectedDate, serviceId, originalPrice, enteredPromoCode);
    
    if (applicableOffer) {
      const offerPrice = getOfferPrice(originalPrice, applicableOffer);
      const offerDiscount = originalPrice - offerPrice;
      
      finalPrice = offerPrice;
      discountAmount = offerDiscount;
      appliedOffer = applicableOffer;
      
      console.log("✨ OFFER APPLIED!");
      console.log("  Offer:", applicableOffer.name);
      console.log("  Discount:", discountAmount);
      console.log("  Final Price:", finalPrice);
    } else {
      console.log("⚠️ No applicable offer");
    }
  }

  // Check loyalty discount (overrides offer if better)
  if (loyaltyTier) {
    const loyaltyPrice = originalPrice - (originalPrice * (loyaltyTier.discountPercentage / 100));
    const loyaltyDiscount = originalPrice - loyaltyPrice;
    
    // Use best (largest) discount
    if (loyaltyDiscount > discountAmount) {
      finalPrice = loyaltyPrice;
      discountAmount = loyaltyDiscount;
      appliedOffer = null; // Override applied offer
      appliedTier = loyaltyTier;
      
      console.log("✨ LOYALTY TIER APPLIED!");
      console.log("  Tier:", loyaltyTier.name);
      console.log("  Discount:", discountAmount);
      console.log("  Final Price:", finalPrice);
    }
  }

  console.log("🎯 FINAL PRICING RESULT:");
  console.log("  Original Price:", originalPrice);
  console.log("  Final Price:", finalPrice);
  console.log("  Total Discount:", discountAmount);
  console.log("  Applied Offer:", appliedOffer?.name || "None");
  console.log("  Applied Tier:", appliedTier?.name || "None");

  return {
    finalPrice,
    discountAmount,
    appliedOffer,
    appliedTier,
  };
};
