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
  writeBatch,
} from "firebase/firestore";
import useAuthStore from "../store/useAuthStore";

export const packageService = {
  addPackage: async (packageData, date) => {
    try {
      const user = useAuthStore.getState().user;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

      const myCollection = collection(db, "packages");
      await addDoc(myCollection, {
        ...packageData,
        createdAt: date,
        uid: businessUid,
        totalBookingCount: 0,
      });
      console.info("add package successful");
    } catch (err) {
      console.error("failed to add package", err);
      throw err;
    }
  },

  fetchPackages: (onData) => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

      const myCollection = collection(db, "packages");
      const q = query(myCollection, where("uid", "==", businessUid));
      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const data = snapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
          }));
          data.sort((a, b) => (a.order || 0) - (b.order || 0));
          onData(data);
        },
        (error) => {
          console.error("Firestore error in fetchPackages:", error);
        }
      );
      console.info("fetch packages successful");

      return unsub;
    } catch (err) {
      console.error("failed to load packages", err);
    }
  },

  activePackage: async (id, active) => {
    try {
      const docRef = doc(db, "packages", id);
      await updateDoc(docRef, {
        isActive: active,
      });
      console.info("success to active package", id);
    } catch (err) {
      console.error("failed to active package", err, id);
      throw err;
    }
  },

  updatePackage: async (id, updatedData) => {
    try {
      const docRef = doc(db, "packages", id);
      await updateDoc(docRef, updatedData);
      console.info("Package updated successfully");
    } catch (err) {
      console.error("Failed to update package:", err);
      throw err;
    }
  },

  deletePackage: async (id) => {
    try {
      const docRef = doc(db, "packages", id);
      await deleteDoc(docRef);
      console.info("Package deleted successfully");
    } catch (err) {
      console.error("Failed to delete package:", err);
      throw err;
    }
  },

  updatePackagesOrder: async (orderedPackages) => {
    try {
      const batch = writeBatch(db);
      orderedPackages.forEach((pkg, index) => {
        const docRef = doc(db, "packages", pkg.id);
        batch.update(docRef, { order: index });
      });
      await batch.commit();
      console.info("Packages order updated successfully");
    } catch (err) {
      console.error("Failed to update packages order:", err);
      throw err;
    }
  },

  // Used by public booking page to get active packages
  fetchPublicPackages: async (uid) => {
    try {
      const { getDocs } = await import("firebase/firestore");
      const myCollection = collection(db, "packages");
      const q = query(
        myCollection,
        where("uid", "==", uid),
        where("isActive", "==", true)
      );

      const snapshot = await getDocs(q);
      const packages = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      packages.sort((a, b) => (a.order || 0) - (b.order || 0));
      return packages;
    } catch (err) {
      console.error("Failed to fetch public packages:", err);
      return [];
    }
  },
};
