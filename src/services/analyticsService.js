import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  updateDoc,
} from "firebase/firestore";

export const analyticsService = {
  fetchTotalRevenue: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    // ✅ تم الإصلاح: إزالة فلترة status من الاستعلام لتجنب خطأ Index المفقود، والفلترة تتم برمجياً
    const q = query(
      myCollection,
      where("uid", "==", uid),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      // الفلترة هنا
      const confirmedData = data.filter(item => item.status === "confirmed");
      const total = confirmedData.reduce((sum, item) => sum + Number(item.price || 0), 0);
      onData(total);
    });
    return unsubscribe;
  },

  updateTotal: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس - يتم الحساب برمجياً في الواجهة
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyRevenu.${Monthkey}`]: Number(data),
      });
    } catch (err) {
      console.log("failed to update total", err);
    }
    */
  },

  updateCurrentAppointmens: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      const finalData = data || [];
      await updateDoc(docRef, {
        [`monthlyAppointments.${key}`]: finalData,
      });
    } catch (err) {
      console.log("failed to update current appointments");
    }
    */
  },

  updateCurrentClients: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      const finalData = data || [];
      await updateDoc(docRef, {
        [`monthlyClients.${key}`]: finalData,
      });
      console.log("succesful update montly Clients");
    } catch (err) {
      console.log("failed to update current Clients");
    }
    */
  },

  updateCurrentAvg: async () => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyAvg.${key}`]: Number(data),
      });
      console.log("succesful update montly Avg");
    } catch {
      console.log("failed to update current Avg");
    }
    */
  },

  fetchTotalUser: (uid, ondata) => {
    try {
      const docRef = doc(db, "users", uid);
      const unsub = onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = { id: docSnap.id, ...docSnap.data() };
          ondata([data]);
        } else {
          ondata([]);
        }
      });
      return unsub;
    } catch (err) {
      console.log("Error in fetchTotalUser service:", err);
    }
  },

  updateUserDataName: async (uid, newName) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        displayName: newName,
      });
    } catch {
      // Update name error handled
    }
  },

  updateUserDataPhone: async (uid, newPhone) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        phone: newPhone,
      });
    } catch {
      // Update phone error handled
    }
  },

  updateUserDataLanguage: async (uid, newLanguage) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        language: newLanguage,
      });
    } catch {
      // Update language error handled
    }
  },

  updateUserDataCurrency: async (uid, newCurrency) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        currency: newCurrency,
      });
    } catch {
      // Update currency error handled
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        notificationsEnabled: Boolean(notificationsEnabled),
      });
    } catch {
      // Update notifications error handled
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        workingHours: workingHours,
      });
    } catch {
      // Update working hours error handled
    }
  },

  updateHolidays: async (uid, holidays) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        holidays: holidays,
      });
    } catch {
      // Update holidays error handled
    }
  },

  updateSlotInterval: async (uid, interval) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        slotInterval: Number(interval),
      });
      console.log("Successful update slot interval");
    } catch (err) {
      console.log("Failed to update slot interval", err);
    }
  },

  updateCapacity: async (uid, capacity) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        capacity: Number(capacity),
      });
      console.log("Successful update capacity");
    } catch (err) {
      console.log("Failed to update capacity", err);
    }
  },

  updateUseFixedInterval: async (uid, useFixedInterval) => {
    try {
      const docRef = doc(db, "users", uid);
      await updateDoc(docRef, {
        useFixedInterval: Boolean(useFixedInterval),
      });
      console.log("Successful update useFixedInterval");
    } catch (err) {
      console.log("Failed to update useFixedInterval", err);
    }
  },

  updateUserDataPhoto: async (uid, photoURL) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        photoURL: photoURL,
      });
    } catch {
      // Update photo error handled
    }
  },
};
