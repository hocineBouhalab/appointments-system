import { db } from "../firebase";
import { collection, query, where, getDocs, addDoc, limit } from "firebase/firestore";
import useUiStore from "../store/uiStore";

export const publicBookingService = {
  // Fetch the business owner's profile info (name, etc.)
  fetchProviderInfo: async (uid) => {
    try {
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
        limit(100)
      );
      
      const snapshot = await getDocs(q);
      const bookedSlots = [];
      
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.status === "pending" || data.status === "confirmed") {
          if (data.time) bookedSlots.push({
            id: doc.id,
            time: data.time,
            duration: data.duration || 30,
            serviceId: data.serviceId,
            services: data.services || [] // IMPORTANT: Include services array for multi-service logic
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
  createAppointment: async (appointmentData, uid, dayCapacities = {}) => {
    try {
      const appCollection = collection(db, "appoinetments");
      
      const now = Date.now();
      const nowString = new Date(now).toISOString();

      // --- ATOMIC LOCK SIMULATION ---
      const checkCapacity = async () => {
          try {
              const slots = await publicBookingService.fetchBookedSlots(uid, appointmentData.date);
              const { getServiceTimeline, calculateTotalDuration, padTime } = await import("./timeUtils");
              const baseDateStr = "1970-01-01";
              
              // 1. Pre-calculate busy windows for ALL existing appointments
              const serviceBusyWindows = {}; // serviceId -> Array of {start, end}
              slots.forEach(booked => {
                  if (booked.status === 'cancelled') return;

                  const appStart = new Date(`${baseDateStr}T${padTime(booked.time)}:00`);
                  let timelines = [];
                  if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
                      timelines = getServiceTimeline(appStart, booked.services);
                  } else {
                      const duration = Number(booked.duration || 30);
                      timelines = [{ 
                          id: booked.serviceId, 
                          start: new Date(appStart), 
                          end: new Date(appStart.getTime() + (duration * 60000)) 
                      }];
                  }

                  timelines.forEach(slot => {
                      if (!slot.id) return;
                      if (!serviceBusyWindows[slot.id]) serviceBusyWindows[slot.id] = [];
                      serviceBusyWindows[slot.id].push({ start: slot.start, end: slot.end });
                  });
              });

              // 2. Validate the NEW appointment
              if (appointmentData.services && appointmentData.services.length > 0) {
                  const sequenceStart = new Date(`${baseDateStr}T${padTime(appointmentData.time)}:00`);
                  const serviceTimeline = getServiceTimeline(sequenceStart, appointmentData.services);
                  const totalDuration = calculateTotalDuration(appointmentData.services);
                  const totalEnd = new Date(sequenceStart.getTime() + (totalDuration * 60000));

                  for (let t = new Date(sequenceStart); t < totalEnd; t.setMinutes(t.getMinutes() + 5)) {
                      const currentTime = new Date(t);
                      const activeInNew = serviceTimeline.filter(s => currentTime >= s.start && currentTime < s.end);

                      for (const srv of activeInNew) {
                          const busy = serviceBusyWindows[srv.id] || [];
                          const activeCount = busy.filter(b => currentTime >= b.start && currentTime < b.end).length;
                          const capacity = dayCapacities[srv.id] || 1;
                          if (activeCount >= capacity) return true; // Blocked
                      }
                  }
              } else {
                  // Legacy single-service NEW appointment
                  const targetStart = new Date(`${baseDateStr}T${appointmentData.time}:00`);
                  const duration = Number(appointmentData.duration || 30);
                  const targetEnd = new Date(targetStart.getTime() + (duration * 60000));
                  
                  const busy = serviceBusyWindows[appointmentData.serviceId] || [];
                  const activeCount = busy.filter(b => targetStart < b.end && targetEnd > b.start).length;
                  const capacity = dayCapacities[appointmentData.serviceId] || 1;
                  if (activeCount >= capacity) return true; // Blocked
              }

              return false; // Not blocked
          } catch (capErr) {
              console.error("checkCapacity error:", capErr);
              throw new Error("CapacityCheckFailed");
          }
      };

      // Check 1: Initial check
      let isAtCapacity;
      try {
          isAtCapacity = await checkCapacity();
      } catch {
          return { success: false, message: "فشل التحقق من السعة المتاحة، يرجى المحاولة مرة أخرى." };
      }
      if (isAtCapacity) {
          return { success: false, message: "عذراً، هذا الوقت ممتلئ بالكامل. يرجى اختيار وقت آخر." };
      }

      // Add Random Jitter Delay
      const buckets = [800, 1800, 2800, 3800, 4800];
      const jitterMs = buckets[Math.floor(Math.random() * buckets.length)] + Math.floor(Math.random() * 400);
      await new Promise(r => setTimeout(r, jitterMs));

      // Check 2: Final check after jitter
      try {
          isAtCapacity = await checkCapacity();
      } catch {
          return { success: false, message: "فشل التحقق النهائي من السعة، يرجى المحاولة مرة أخرى." };
      }
      
      if (isAtCapacity) {
          console.warn("Collision detected and prevented!");
          return { success: false, message: "هناك شخص اخر يريد الحجز في نفس وقتك يرجى اعادة المحاولة." };
      }
      
      // --- SANITIZE DATA ---
      // Firestore does not allow undefined values. We strip them out.
      const sanitizedData = JSON.parse(JSON.stringify({
        ...appointmentData,
        uid: uid,
        createdAt: nowString,
        clientLocalTime: now,
        status: "pending"
      }, (key, value) => value === undefined ? null : value));

      // Proceed with normal smooth addDoc
      try {
          await addDoc(appCollection, sanitizedData);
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
