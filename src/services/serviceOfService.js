import React from "react";
import { db } from "../firebase";
import {
  addDoc,
  collection,
  doc,
  increment,
  onSnapshot,
  query,
  updateDoc,
  where,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import useNotificationsStore from "../store/notificationsStore";
import useAuthStore from "../store/useAuthStore";

export const serviceOfService = {
  addService: async (service, notification, date) => {
    try {
      const user = useAuthStore.getState().user;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

      const myCollection = collection(db, "services");
      await addDoc(myCollection, {
        ...service,
        createdAt: date,
        uid: businessUid,
        totalBookingCount: 0,
        totalBookingPrice: 0,
      });
      await useNotificationsStore.getState().addNotification(notification);
      console.info("add service succsesful");
    } catch (err) {
      console.error("failed to add service", err);
    }
  },

  fetchService: (Data) => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

      const myCollection = collection(db, "services");
      const q = query(myCollection, where("uid", "==", businessUid));
      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((app) => ({
          id: app.id,
          ...app.data(),
        }));
        data.sort((a, b) => (a.order || 0) - (b.order || 0));
        Data(data);
      }, (error) => {
        console.error("Firestore error in fetchService:", error);
      });
      console.info("fetch service succsesful");

      return unsub;
    } catch (err) {
      console.error("failed to load Services", err);
    }
  },

  activeService: async (id, active) => {
    try {
      const myCollection = collection(db, "services");
      const docref = doc(myCollection, id);
      await updateDoc(docref, {
        isActive: active,
      });
      console.info("succes to active ", id);
    } catch (err) {
      console.error("failed to active", err, id);
    }
  },

  addCategory: async (category, date) => {
    try {
      const user = useAuthStore.getState().user;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
      const myCollection = collection(db, "category");

      await addDoc(myCollection, {
        ...category,
        createdAt: date,
        uid: businessUid,
      });
      console.info("add category done");
    } catch {
      console.error("failed to add category");
    }
  },

  fetchCategory: (onData) => {
    try {
      const myCollection = collection(db, "category");
      const user = useAuthStore.getState().user;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
      const q = query(myCollection, where("uid", "==", businessUid));

      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((app) => ({
          id: app.id,
          ...app.data(),
        }));
        onData(data);
      }, (error) => {
        console.error("Firestore error in fetchCategory:", error);
      });
      return unsub;
    } catch (err) {
      console.error("failed to fetch category", err);
    }
  },

  deleteCategory: async (id) => {
    try {
      const docRef = doc(db, "category", id);
      await deleteDoc(docRef);
      console.info("Category deleted successfully");
    } catch (err) {
      console.error("Failed to delete category:", err);
      throw err;
    }
  },

  totalServicesActive: (onData) => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;
      const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;

      const myCollection = collection(db, "services");
      const q = query(
        myCollection,
        where("uid", "==", businessUid)
      );

      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((sr) => ({
          id: sr.id,
          ...sr.data(),
        }));

        const totalSum = data.reduce((sum, item) => {
          return sum + Number(item.price || 0);
        }, 0);

        onData(totalSum);
      }, (error) => {
        console.error("Firestore error in totalServicesActive:", error);
      });
      return unsub;
    } catch (err) {
      console.error("failed to calc total services price", err);
    }
  },

  editeBookingServiceConfirme: async (serviceId, price) => {
    try {
      const myCollection = collection(db, "services");
      const docRef = doc(myCollection, serviceId);
      await updateDoc(docRef, {
        totalBookingCount: increment(1),
        totalBookingPrice: increment(Number(price)),
      });
      console.info("successful update", serviceId);
    } catch (err) {
      console.error("failed to edit booking service count", err);
    }
  },
  editeBookingServiceCancel: async (serviceId, price) => {
    try {
      const myCollection = collection(db, "services");
      const docRef = doc(myCollection, serviceId);
      await updateDoc(docRef, {
        totalBookingCount: increment(-1),
        totalBookingPrice: increment(-Number(price)),
      });
      console.info("successful decrement", serviceId);
    } catch (err) {
      console.error("failed to decrement booking service count", err);
    }
  },

  updateService: async (id, updatedData) => {
    try {
      const docRef = doc(db, "services", id);
      await updateDoc(docRef, updatedData);
      console.info("Service updated successfully");
    } catch (err) {
      console.error("Failed to update service:", err);
      throw err;
    }
  },

  deleteService: async (id) => {
    try {
      const docRef = doc(db, "services", id);
      await deleteDoc(docRef);
      console.info("Service deleted successfully");
    } catch (err) {
      console.error("Failed to delete service:", err);
      throw err;
    }
  },

  updateServicesOrder: async (orderedServices) => {
    try {
      const batch = writeBatch(db);
      orderedServices.forEach((service, index) => {
        const docRef = doc(db, "services", service.id);
        batch.update(docRef, { order: index });
      });
      await batch.commit();
      console.info("Services order updated successfully");
    } catch (err) {
      console.error("Failed to update services order:", err);
      throw err;
    }
  },
};
