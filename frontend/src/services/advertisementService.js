import businessApi from "../api/businessApi";
import publicBookingApi from "../api/publicBookingApi";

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
      const result = await businessApi.updateAdvertisement(advertisementData);

      // local backup
      try { localStorage.setItem(`ad_${uid}`, JSON.stringify(advertisementData)); } catch (e) {}
      return result || { ...advertisementData };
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
      const ad = await publicBookingApi.getAdvertisement(uid);
      if (ad) return ad;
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
