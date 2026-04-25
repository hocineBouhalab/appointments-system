import { db } from "../firebase";
import {
  addDoc,
  collection,
  onSnapshot,
  updateDoc,
  doc,
  where,
  query,
  getCountFromServer,
  deleteDoc,
  limit, // ✅ تم الإصلاح: إضافة limit
  orderBy, // ✅ تم الإصلاح: إضافة orderBy
} from "firebase/firestore";
import useNotificationsStore from "../store/notificationsStore";

export const appointmentsService = {
  fetchAppointments: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    // ✅ تم الإصلاح: إزالة orderBy مؤقتاً لتجنب خطأ Index المفقود، مع الحفاظ على limit(50)
    const q = query(
      myCollection, 
      where("uid", "==", uid), 
      orderBy("createdAt", "desc"), // ✅ تفعيل الترتيب لضمان عمل الـ Pagination بشكل صحيح
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(data, snapshot);
    }, (error) => {
      console.error("Firestore error in fetchAppointments:", error);
    });
    return unsubscribe;
  },

  getAppointmentsCount: async (uid) => {
    const myCollection = collection(db, "appoinetments");
    const q = query(myCollection, where("uid", "==", uid));
    const snapshot = await getCountFromServer(q);
    return snapshot.data().count;
  },

  addAppointment: async (info, user, now, item) => {
    const myCollection = collection(db, "appoinetments");
    const docRef = await addDoc(myCollection, {
      ...info,
      adedBy: user.displayName,
      createdAt: now,
    });
    useNotificationsStore.getState().addNotification(item);
  },

  confirmAppointment: async (itemId, item) => {
    const docref = doc(db, "appoinetments", itemId);
    await updateDoc(docref, { status: "confirmed" });
    useNotificationsStore.getState().addNotification(item);
  },

  cancelAppointment: async (itemId, item) => {
    const docref = doc(db, "appoinetments", itemId);
    await updateDoc(docref, { status: "cancelled" });
    useNotificationsStore.getState().addNotification(item);
  },

  deletAppointment: async (docId) => {
    try {
      const myCollection = collection(db, "appoinetments");
      const docRef = doc(myCollection, docId);
      await deleteDoc(docRef);
      console.log("succesful delete appointment", docId);
    } catch (err) {
      console.log("failed to delete appointment", err);
    }
  },

  fetchMoreAppointments: async (uid, lastDoc) => {
    const { getDocs, startAfter } = await import("firebase/firestore");
    const myCollection = collection(db, "appoinetments");
    const q = query(
      myCollection,
      where("uid", "==", uid),
      orderBy("createdAt", "desc"),
      startAfter(lastDoc),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot;
  }
};
