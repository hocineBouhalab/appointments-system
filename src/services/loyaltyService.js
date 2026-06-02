import { db } from "../firebase";
import { collection, doc, updateDoc, onSnapshot } from "firebase/firestore";

export const loyaltyService = {
  fetchLoyaltyConfig: (uid, onData) => {
    try {
      const docRef = doc(db, "users", uid);
      const unsub = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          onData(data.loyaltyProgram || { enabled: false, tiers: [] });
        } else {
          onData({ enabled: false, tiers: [] });
        }
      });
      return unsub;
    } catch (err) {
      console.error("Error in fetchLoyaltyConfig service:", err);
    }
  },

  updateLoyaltyConfig: async (uid, loyaltyProgramData) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        loyaltyProgram: loyaltyProgramData
      });
      return true;
    } catch (err) {
      console.error("Failed to update loyalty config", err);
      throw err;
    }
  }
};
