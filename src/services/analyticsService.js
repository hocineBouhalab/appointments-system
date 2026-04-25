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

  updateTotal: async (Monthkey, data, id) => {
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

  updateCurrentAppointmens: async (id, data, key) => {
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

  updateCurrentClients: async (id, data, key) => {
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

  updateCurrentAvg: async (id, data, key) => {
    // تم الإيقاف لتقليل تكلفة الفايربيس
    /*
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyAvg.${key}`]: Number(data),
      });
      console.log("succesful update montly Avg");
    } catch (err) {
      console.log("failed to update current Avg");
    }
    */
  },

  fetchTotalUser: (uid, ondata) => {
    try {
      const myCollection = collection(db, "users");
      const q = query(myCollection, where("uid", "==", uid));

      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((app) => ({
          id: app.id,
          ...app.data(),
        }));
        ondata(data);
      });
      return unsub;
    } catch (err) {
      console.log("failed to fetch users data");
    }
  },

  updateUserDataName: async (uid, newName) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        displayName: newName,
      });
      console.log("succesful update name");
    } catch (err) {
      console.log("failed to update name");
    }
  },

  updateUserDataPhone: async (uid, newPhone) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        phone: newPhone,
      });
      console.log("succesful update phone");
    } catch (err) {
      console.log("failed to update phone");
    }
  },

  updateUserDataLanguage: async (uid, newLanguage) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        language: newLanguage,
      });
      console.log("succesful update language");
    } catch (err) {
      console.log("failed to update language");
    }
  },

  updateUserDataCurrency: async (uid, newCurrency) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        currency: newCurrency,
      });
      console.log("succesful update currency");
    } catch (err) {
      console.log("failed to update currency");
    }
  },

  updateUserDataNotifications: async (uid, notificationsEnabled) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        notificationsEnabled: Boolean(notificationsEnabled),
      });
      console.log("succesful update notifications setting");
    } catch {
      console.log("failed to update notifications setting");
    }
  },

  updateWorkingHours: async (uid, workingHours) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        workingHours: workingHours,
      });
      console.log("succesful update working hours");
    } catch (err) {
      console.log("failed to update working hours", err);
    }
  },

  updateHolidays: async (uid, holidays) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        holidays: holidays,
      });
      console.log("succesful update holidays");
    } catch (err) {
      console.log("failed to update holidays", err);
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
};
