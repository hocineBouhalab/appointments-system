import { db } from "../firebase";
import { collection, addDoc, doc, updateDoc, getDocs, query, where, Timestamp, getDoc } from "firebase/firestore";
import { clientsService } from "./clientsService";

export const giftCardService = {
  // Create a new gift card
  createGiftCard: async (uid, giftCardData) => {
    try {
      const qRef = collection(db, "users", uid, "giftCards");
      const docRef = await addDoc(qRef, {
        ...giftCardData,
        createdAt: Timestamp.now(),
      });
      return { id: docRef.id, ...giftCardData };
    } catch (error) {
      console.error("Error creating gift card: ", error);
      throw error;
    }
  },

  // Get all gift cards for a provider
  getProviderGiftCards: async (uid) => {
    try {
      const qRef = collection(db, "users", uid, "giftCards");
      const snapshot = await getDocs(qRef);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
      console.error("Error getting gift cards: ", error);
      throw error;
    }
  },

  // Update gift card status (e.g. 'pending' -> 'confirmed' or 'cancelled')
  updateGiftCardStatus: async (uid, giftCardId, status) => {
    try {
      const docRef = doc(db, "users", uid, "giftCards", giftCardId);
      await updateDoc(docRef, { status });
      return true;
    } catch (error) {
      console.error("Error updating gift card status: ", error);
      throw error;
    }
  },

  // Find a gift card by recipient phone number (for redemption)
  findGiftCardByPhone: async (uid, phoneNumber) => {
    try {
      const normalizedNumber = clientsService.normalizePhoneNumber(phoneNumber);
      if (!normalizedNumber || normalizedNumber.length < 8) return null;
      
      const searchCore = clientsService.getPhoneCore(normalizedNumber);
      const qRef = collection(db, "users", uid, "giftCards");
      
      // 1. Try exact match first
      const exactQ = query(
        qRef, 
        where("recipientPhone", "==", phoneNumber),
        where("status", "==", "confirmed"),
        where("isUsed", "==", false)
      );
      const exactSnapshot = await getDocs(exactQ);
      if (!exactSnapshot.empty) {
        const docSnap = exactSnapshot.docs[0];
        return { id: docSnap.id, ...docSnap.data() };
      }
      
      // 2. Smart match by phone core
      const allQ = query(
        qRef,
        where("status", "==", "confirmed"),
        where("isUsed", "==", false)
      );
      
      const allSnapshot = await getDocs(allQ);
      if (allSnapshot.empty) return null;
      
      const smartMatch = allSnapshot.docs.find(docSnap => {
        const data = docSnap.data();
        const clientNum = clientsService.normalizePhoneNumber(data.recipientPhone);
        const clientCore = clientsService.getPhoneCore(clientNum);
        
        if (!clientCore || clientCore.length < 8) return false;
        
        return clientNum.endsWith(searchCore) || searchCore.endsWith(clientCore) || clientCore === searchCore;
      });
      
      if (!smartMatch) return null;
      return { id: smartMatch.id, ...smartMatch.data() };
    } catch (error) {
      console.error("Error finding gift card: ", error);
      throw error;
    }
  },

  // Mark a gift card as used
  markGiftCardAsUsed: async (uid, giftCardId) => {
    try {
      const docRef = doc(db, "users", uid, "giftCards", giftCardId);
      await updateDoc(docRef, { isUsed: true, usedAt: Timestamp.now() });
      return true;
    } catch (error) {
      console.error("Error marking gift card as used: ", error);
      throw error;
    }
  },

  // Partially redeem a gift card by marking specific service indexes as used
  redeemPartialGiftCard: async (uid, giftCardId, usedIndexes, totalServicesCount) => {
    try {
      const docRef = doc(db, "users", uid, "giftCards", giftCardId);
      // We need to fetch it first to safely append and check length, 
      // or we can use arrayUnion but we need the current state to know if it's fully used.
      const docSnap = await getDoc(docRef);
      
      if (!docSnap.exists()) return false;
      const data = docSnap.data();
      
      const currentUsedIndexes = data.usedServiceIndexes || [];
      const newUsedIndexes = [...new Set([...currentUsedIndexes, ...usedIndexes])];
      
      const isFullyUsed = newUsedIndexes.length >= (totalServicesCount || data.services?.length || 0);
      
      await updateDoc(docRef, { 
        usedServiceIndexes: newUsedIndexes,
        isUsed: isFullyUsed,
        ...(isFullyUsed ? { usedAt: Timestamp.now() } : { lastUsedAt: Timestamp.now() })
      });
      return true;
    } catch (error) {
      console.error("Error partially redeeming gift card: ", error);
      throw error;
    }
  },

  // Toggle usage of a specific service index (useful for undoing usage when appointments are cancelled)
  toggleServiceUsage: async (uid, giftCardId, serviceIndex, totalServicesCount) => {
    try {
      const docRef = doc(db, "users", uid, "giftCards", giftCardId);
      const docSnap = await getDoc(docRef);
      if (!docSnap.exists()) return false;
      
      const data = docSnap.data();
      let currentUsedIndexes = data.usedServiceIndexes || [];
      
      if (currentUsedIndexes.includes(serviceIndex)) {
        currentUsedIndexes = currentUsedIndexes.filter(i => i !== serviceIndex);
      } else {
        currentUsedIndexes.push(serviceIndex);
      }
      
      const isFullyUsed = currentUsedIndexes.length >= (totalServicesCount || data.services?.length || 0);
      
      await updateDoc(docRef, {
        usedServiceIndexes: currentUsedIndexes,
        isUsed: isFullyUsed
      });
      return true;
    } catch (error) {
      console.error("Error toggling service usage: ", error);
      throw error;
    }
  }
};
