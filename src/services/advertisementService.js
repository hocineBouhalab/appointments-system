import { db } from "../firebase";
import { doc, setDoc, getDoc } from "firebase/firestore";

const DEFAULT_AD = {
  isEnabled: false,
  text: "",
  backgroundColor: "#FF6B6B",
  textColor: "#FFFFFF",
  speed: "medium",
  fontSize: 18,
};

export const advertisementService = {
  saveAdvertisement: async (uid, advertisementData) => {
    try {
      const docRef = doc(db, "users", uid, "settings", "advertisements");
      await setDoc(docRef, {
        ...advertisementData,
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      // local backup
      try { localStorage.setItem(`ad_${uid}`, JSON.stringify(advertisementData)); } catch (e) {}
      return { ...advertisementData };
    } catch (err) {
      // fallback to localStorage
      try {
        localStorage.setItem(`ad_${uid}`, JSON.stringify(advertisementData));
        return { ...advertisementData };
      } catch (e) {
        throw err;
      }
    }
  },

  getAdvertisement: async (uid) => {
    try {
      const docRef = doc(db, "users", uid, "settings", "advertisements");
      const snap = await getDoc(docRef);
      if (snap.exists()) return snap.data();
    } catch (err) {
      // ignore
    }

    // localStorage fallback
    try {
      const local = localStorage.getItem(`ad_${uid}`);
      if (local) return JSON.parse(local);
    } catch (e) {}

    return DEFAULT_AD;
  },
};

export default advertisementService;
