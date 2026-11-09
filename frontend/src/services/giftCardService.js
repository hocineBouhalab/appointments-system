import giftCardsApi from "../api/giftCardsApi";

export const giftCardService = {
  // Create a new gift card
  createGiftCard: async (uid, giftCardData) => {
    try {
      const payload = {
        ...giftCardData,
        businessId: uid || giftCardData.businessId || giftCardData.providerId,
        providerId: uid || giftCardData.providerId || giftCardData.businessId,
        amount: Number(giftCardData.amount ?? giftCardData.totalPrice ?? 0),
        totalPrice: Number(giftCardData.totalPrice ?? giftCardData.amount ?? 0),
      };
      const result = await giftCardsApi.create(payload);
      return result;
    } catch (error) {
      console.error("Error creating gift card: ", error);
      throw error;
    }
  },

  // Get all gift cards for a provider
  getProviderGiftCards: async (uid) => {
    try {
      const cards = await giftCardsApi.getAll();
      return cards;
    } catch (error) {
      console.error("Error getting gift cards: ", error);
      throw error;
    }
  },

  // Update gift card status (e.g. 'pending' -> 'confirmed' or 'cancelled')
  updateGiftCardStatus: async (uid, giftCardId, status) => {
    try {
      await giftCardsApi.updateStatus(giftCardId, { status });
      return true;
    } catch (error) {
      console.error("Error updating gift card status: ", error);
      throw error;
    }
  },

  // Find a gift card by recipient phone number (for redemption)
  findGiftCardByPhone: async (uid, phoneNumber) => {
    try {
      const response = await giftCardsApi.lookupByPhone(phoneNumber, uid);
      // Case 1: Standard API response wrapper { status: "success", data: card }
      if (response && response.data && typeof response.data === "object" && response.data.id) {
        return response.data;
      }
      // Case 2: Direct card object with id
      if (response && typeof response === "object" && response.id) {
        return response;
      }
      // Case 3: Server returned status "fail" with explanatory message
      if (response && (response.status === "fail" || response.message)) {
        throw new Error(response.message || "عذراً، لم نتمكن من العثور على بطاقة إهداء بهذا الرقم.");
      }
      return null;
    } catch (error) {
      console.error("Error finding gift card: ", error);
      throw error;
    }
  },

  // Mark a gift card as used (full redeem)
  markGiftCardAsUsed: async (uid, giftCardId) => {
    try {
      await giftCardsApi.redeem(giftCardId);
      return true;
    } catch (error) {
      console.error("Error marking gift card as used: ", error);
      throw error;
    }
  },

  // Partially redeem a gift card by marking specific service indexes as used
  redeemPartialGiftCard: async (uid, giftCardId, usedIndexes, totalServicesCount) => {
    try {
      await giftCardsApi.redeem(giftCardId, { usedIndexes, totalServicesCount });
      return true;
    } catch (error) {
      console.error("Error partially redeeming gift card: ", error);
      throw error;
    }
  },

  // Toggle usage of a specific service index
  toggleServiceUsage: async (uid, giftCardId, serviceIndex, totalServicesCount) => {
    try {
      await giftCardsApi.redeem(giftCardId, { serviceIndex, totalServicesCount });
      return true;
    } catch (error) {
      console.error("Error toggling service usage: ", error);
      throw error;
    }
  },
};
