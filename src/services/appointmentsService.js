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
  limit,
  orderBy,
} from "firebase/firestore";
import useNotificationsStore from "../store/notificationsStore";
import { validateName, validatePrice, validateDate, validateTime } from "./validationUtils";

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
    // Validation
    if (!validateName(info.name)) {
      throw new Error("Invalid appointment name (2-100 characters)");
    }
    if (!validatePrice(info.price)) {
      throw new Error("Invalid price (must be greater than 0)");
    }
    if (!validateDate(info.date)) {
      throw new Error("Invalid date (must be in future)");
    }
    if (!validateTime(info.time)) {
      throw new Error("Invalid time format (use HH:mm)");
    }

    const myCollection = collection(db, "appoinetments");
    await addDoc(myCollection, {
      ...info,
      addedBy: user.displayName,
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

  deleteAppointment: async (docId) => {
    try {
      const myCollection = collection(db, "appoinetments");
      const docRef = doc(myCollection, docId);
      await deleteDoc(docRef);
    } catch {
      // Delete error handled silently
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
  },

  fetchAllData: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    // Simplified query to avoid index requirements
    const q = query(
      myCollection,
      where("uid", "==", uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...d.data(),
        }))
        .filter(d => d.status !== "deleted"); // Client-side filter to avoid composite index
      onData(data);
    });
    return unsubscribe;
  }
};
