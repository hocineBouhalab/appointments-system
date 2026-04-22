import { db } from "../firebase";
import { collection, query, where, getDocs, addDoc, limit } from "firebase/firestore";

export const publicBookingService = {
  // Fetch the business owner's profile info (name, etc.)
  fetchProviderInfo: async (uid) => {
    try {
      console.log("Fetching provider info for UID:", uid);
      if (!uid) throw new Error("No UID provided in URL");

      // 1. Try direct document fetch (preferred)
      const { doc, getDoc } = await import("firebase/firestore");
      const userDocRef = doc(db, "users", uid);
      const userDoc = await getDoc(userDocRef);
      
      let userData = null;
      
      if (userDoc.exists()) {
        userData = userDoc.data();
      } else {
        // 2. Fallback to query if doc ID is not UID
        console.log("Doc not found by ID, trying query...");
        const q = query(collection(db, "users"), where("uid", "==", uid));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          userData = snapshot.docs[0].data();
        }
      }

      if (!userData) {
        console.error("Provider not found in Firestore for UID:", uid);
        return null;
      }
      
      return {
        displayName: userData.displayName || "Business Name",
        currency: userData.currency || "USD",
        workingHours: userData.workingHours || {},
        holidays: userData.holidays || [],
        slotDuration: userData.slotDuration || 30,
      };
    } catch (err) {
      console.error("Critical error in fetchProviderInfo:", err);
      throw err; // Throwing so the store can catch the specific message
    }
  },

  // Fetch only active services for this provider
  fetchProviderServices: async (uid) => {
    try {
      const myCollection = collection(db, "services");
      const q = query(
        myCollection,
        where("uid", "==", uid),
        where("isActive", "==", true)
      );
      
      const snapshot = await getDocs(q);
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (err) {
      console.error("Failed to fetch public services:", err);
      return [];
    }
  },

  fetchBookedSlots: async (uid, date) => {
    try {
      const appCollection = collection(db, "appoinetments");
      // Use query limiting to avoid large reads and enforce our security rule
      const q = query(
        appCollection,
        where("uid", "==", uid),
        where("date", "==", date),
        limit(50)
      );
      
      const snapshot = await getDocs(q);
      const bookedSlots = [];
      
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.status === "pending" || data.status === "confirmed") {
          if (data.time) bookedSlots.push(data.time);
        }
      });
      
      return bookedSlots;
    } catch (err) {
      console.error("Failed to fetch booked slots:", err);
      return [];
    }
  },

  // Submit a new appointment
  createAppointment: async (appointmentData, uid) => {
    try {
      // 1. Add appointment to provider's appointments collection
      const appCollection = collection(db, "appoinetments");
      await addDoc(appCollection, {
        ...appointmentData,
        uid: uid,
        createdAt: new Date().toISOString()
      });

      // 2. We can optionally add the client to the "clients" collection right here 
      // if we want them registered.
      const clientCollection = collection(db, "clients");
      await addDoc(clientCollection, {
        name: appointmentData.name || "",
        number: appointmentData.number || "",
        email: "",
        address: "Booked via Link",
        points: "0",
        joinedAt: new Date().toISOString(),
        uid: uid
      });

      return true;
    } catch (err) {
      console.error("Failed to create appointment:", err);
      return false;
    }
  }
};
