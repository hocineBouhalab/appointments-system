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
      const appCollection = collection(db, "appoinetments");
      
      const now = Date.now();
      const nowString = new Date(now).toISOString();

      // --- ATOMIC LOCK SIMULATION (Jitter Double-Check) ---
      const checkCapacity = async () => {
          try {
              // We use the already proven fetchBookedSlots to guarantee no query errors
              const slots = await publicBookingService.fetchBookedSlots(uid, appointmentData.date);
              let activeCount = 0;
              const targetStart = new Date(`1970/01/01 ${appointmentData.time}`);
              const targetEnd = new Date(targetStart.getTime() + (Number(appointmentData.duration || 30) * 60000));

              slots.forEach(data => {
                 if (data.serviceId === appointmentData.serviceId && data.time) {
                     const appStart = new Date(`1970/01/01 ${data.time}`);
                     const appEnd = new Date(appStart.getTime() + (Number(data.duration || 30) * 60000));
                     if (targetStart < appEnd && targetEnd > appStart) {
                         activeCount++;
                     }
                 }
              });
              return activeCount;
          } catch (capErr) {
              console.error("checkCapacity error:", capErr);
              throw new Error("CapacityCheckFailed");
          }
      };

      // Check 1: Initial check
      let active;
      try {
          active = await checkCapacity();
      } catch (e) {
          return { success: false, message: "فشل التحقق من السعة المتاحة، يرجى المحاولة مرة أخرى." };
      }
      if (active >= capacity) {
          return { success: false, message: "عذراً، هذا الوقت ممتلئ بالكامل. يرجى اختيار وقت آخر." };
      }

      // Add Random Jitter Delay (800ms to 5200ms)
      // Using 5 distinct time buckets reduces simultaneous collision probability to 20%
      const buckets = [800, 1800, 2800, 3800, 4800];
      const baseJitter = buckets[Math.floor(Math.random() * buckets.length)];
      const jitterMs = baseJitter + Math.floor(Math.random() * 400);
      await new Promise(r => setTimeout(r, jitterMs));

      // Check 2: Final check after jitter
      try {
          active = await checkCapacity();
      } catch (e) {
          return { success: false, message: "فشل التحقق النهائي من السعة، يرجى المحاولة مرة أخرى." };
      }
      
      if (active >= capacity) {
          console.warn("Collision detected and prevented!");
          return { success: false, message: "هناك شخص اخر يريد الحجز في نفس وقتك يرجى اعادة المحاولة." };
      }

      // Proceed with normal smooth addDoc
      try {
          await addDoc(appCollection, {
            ...appointmentData,
            uid: uid,
            createdAt: nowString,
            clientLocalTime: now,
            status: "pending"
          });
      } catch (addErr) {
          console.error("addDoc failed:", addErr);
          return { success: false, message: "فشل الحفظ في قاعدة البيانات (ربما مشكلة في الصلاحيات أو الاتصال)." };
      }

      // Link appointment to client
      try {
        const { updateDoc, doc, arrayUnion, increment } = await import("firebase/firestore");
        const clientCollection = collection(db, "clients");
        const qc = query(
          clientCollection,
          where("uid", "==", uid),
          where("number", "==", appointmentData.number),
          limit(1)
        );
        
        const querySnapshot = await getDocs(qc);

        if (!querySnapshot.empty) {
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
        console.warn("Client linking failed:", clientErr);
      }

      return { success: true };
    } catch (err) {
      console.error("Failed to create appointment:", err);
      return { success: false, message: "حدث خطأ أثناء تأكيد الحجز، يرجى المحاولة مرة أخرى." };
    }
  }
};
