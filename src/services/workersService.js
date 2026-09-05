import { db } from "../firebase";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  deleteDoc,
  getDocs,
} from "firebase/firestore";
import useAuthStore from "../store/useAuthStore";

export const workersService = {
  addWorker: async (worker, date) => {
    try {
      const user = useAuthStore.getState().user;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
      const myCollection = collection(db, "workers");
      await addDoc(myCollection, {
        ...worker,
        createdAt: date,
        uid: businessUid,
      });
      console.info("Worker added successfully");
    } catch (err) {
      console.error("Failed to add worker:", err);
      throw err;
    }
  },

  fetchWorkers: (onData) => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

      const myCollection = collection(db, "workers");
      const q = query(myCollection, where("uid", "==", businessUid));
      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        onData(data);
      }, (error) => {
        console.error("Firestore error in fetchWorkers:", error);
      });

      return unsub;
    } catch (err) {
      console.error("Failed to fetch workers:", err);
    }
  },

  updateWorker: async (id, updatedData) => {
    try {
      const docRef = doc(db, "workers", id);
      await updateDoc(docRef, updatedData);
      console.info("Worker updated successfully");
    } catch (err) {
      console.error("Failed to update worker:", err);
      throw err;
    }
  },

  deleteWorker: async (id) => {
    try {
      const docRef = doc(db, "workers", id);
      await deleteDoc(docRef);
      console.info("Worker deleted successfully");
    } catch (err) {
      console.error("Failed to delete worker:", err);
      throw err;
    }
  },

  activeWorker: async (id, active) => {
    try {
      const docRef = doc(db, "workers", id);
      await updateDoc(docRef, { isActive: active });
      console.info("Worker status updated:", id);
    } catch (err) {
      console.error("Failed to update worker status:", err);
    }
  },

  // Public: fetch active workers for a specific provider (used in booking page)
  fetchPublicWorkers: async (uid) => {
    try {
      const myCollection = collection(db, "workers");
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
      console.error("Failed to fetch public workers:", err);
      return [];
    }
  },
};
