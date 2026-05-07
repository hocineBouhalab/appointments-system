import { db } from "../firebase";
import { collection, query, where, getDocs, addDoc, limit } from "firebase/firestore";
import useUiStore from "../store/uiStore";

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
        slotInterval: userData.slotInterval || 30,
        capacity: userData.capacity || 1,
        useFixedInterval: userData.useFixedInterval ?? true,
        photoURL: userData.photoURL || "",
      };
    } catch (err) {
      console.error("Critical error in fetchProviderInfo:", err);
      useUiStore.getState().showToast("Failed to load provider information.", "error");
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
      useUiStore.getState().showToast("Failed to load services.", "error");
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
          if (data.time) bookedSlots.push({
            time: data.time,
            duration: data.duration || 30, // Fallback if old appointment has no duration
            serviceId: data.serviceId
          });
        }
      });

      return bookedSlots;
    } catch (err) {
      console.error("Failed to fetch booked slots:", err);
      useUiStore.getState().showToast("Failed to load available slots.", "error");
      return [];
    }
  },

  // Submit a new appointment
  createAppointment: async (appointmentData, uid, capacity = 1) => {
    try {
      // 1. Add appointment to provider's appointments collection
      const appCollection = collection(db, "appoinetments");
      const { doc } = await import("firebase/firestore");
      
      const now = Date.now();
      const nowString = new Date(now).toISOString();

      await addDoc(appCollection, {
        ...appointmentData,
        uid: uid,
        createdAt: nowString,
        clientLocalTime: now,
        status: "pending" // Insert directly as pending
      });

      // 2. Link appointment to client (Search by number + uid)
      // Wrap in try-catch so permission errors here don't block the appointment creation
      try {
        const { query, where, getDocs, updateDoc, arrayUnion, increment, limit } = await import("firebase/firestore");
        const clientCollection = collection(db, "clients");
        const q = query(
          clientCollection,
          where("uid", "==", uid),
          where("number", "==", appointmentData.number),
          limit(1)
        );
        
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          // Update existing client
          const clientDoc = querySnapshot.docs[0];
          const clientRef = doc(db, "clients", clientDoc.id);
          await updateDoc(clientRef, {
            appointments: arrayUnion({
              ...appointmentData,
              createdAt: nowString,
            }),
            totalSpent: increment(Number(appointmentData.price || 0)),
            lastVisit: nowString,
          });
        } else {
          // Create new client with full structure
          await addDoc(clientCollection, {
            name: appointmentData.name || "Unknown",
            number: appointmentData.number || "",
            email: appointmentData.email || "",
            uid: uid,
            joinedAt: nowString,
            lastVisit: nowString,
            totalSpent: Number(appointmentData.price || 0),
            appointments: [{ ...appointmentData, createdAt: nowString }],
            addedBy: "Public Link",
          });
        }
      } catch (clientErr) {
        console.warn("Client linking failed (likely permissions), but appointment was created:", clientErr);
      }

      return true;
    } catch (err) {
      console.error("Failed to create appointment:", err);
      useUiStore.getState().showToast("Failed to book appointment. Please try again.", "error");
      return false;
    }
  }
};
