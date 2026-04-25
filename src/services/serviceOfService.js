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
} from "firebase/firestore";
import useNotificationsStore from "../store/notificationsStore";
import useAuthStore from "../store/useAuthStore";

export const serviceOfService = {
  addService: async (service, notification, date) => {
    try {
      const user = useAuthStore.getState().user;

      const myCollection = collection(db, "services");
      await addDoc(myCollection, {
        ...service,
        createdAt: date,
        uid: user.uid,
        totalBookingCount: 0,
        totalBookingPrice: 0,
      });
      await useNotificationsStore.getState().addNotification(notification);
      console.log("add service succsesful");
    } catch (err) {
      console.log("failed to add service", err);
    }
  },

  fetchService: (Data) => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;

      const myCollection = collection(db, "services");
      const q = query(myCollection, where("uid", "==", user.uid));
      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((app) => ({
          id: app.id,
          ...app.data(),
        }));
        Data(data);
      }, (error) => {
        console.error("Firestore error in fetchService:", error);
      });
      console.log("fetch service succsesful");

      return unsub;
    } catch (err) {
      console.log("failed to load Services", err);
    }
  },

  activeService: async (id, active) => {
    try {
      const myCollection = collection(db, "services");
      const docref = doc(myCollection, id);
      await updateDoc(docref, {
        isActive: active,
      });
      console.log("succes to active ", id);
    } catch (err) {
      console.log("failed to active", err, id);
    }
  },

  addCategory: async (category, date) => {
    try {
      const user = useAuthStore.getState().user;
      const myCollection = collection(db, "category");

      await addDoc(myCollection, {
        ...category,
        createdAt: date,
        uid: user.uid,
      });
      console.log("add category done");
    } catch (err) {
      console.log("failed to add category");
    }
  },

  fetchCategory: (onData) => {
    try {
      const myCollection = collection(db, "category");
      const user = useAuthStore.getState().user;
      const q = query(myCollection, where("uid", "==", user.uid));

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
      console.log("failed to fetch category", err);
    }
  },

  totalServicesActive: (onData) => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;

      const myCollection = collection(db, "services");
      const q = query(
        myCollection,
        where("uid", "==", user.uid),
        where("isActive", "==", true),
      );

      const unsub = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map((sr) => ({
          id: sr.id,
          ...sr.data(),
        }));

        const total = data.reduce((sum, item) => {
          return sum + Number(item.price);
        }, 0);

        onData(total);
        console.log(total);
      }, (error) => {
        console.error("Firestore error in totalServicesActive:", error);
      });
      console.log("succes fetch data revenu");
      return unsub;
    } catch (err) {
      console.log("failed to calc revenu", err);
    }
  },

  editeBookingServiceConfirme: async (serviceId, price) => {
    try {
      const myCollection = collection(db, "services");
      const docRef = doc(myCollection, serviceId);
      await updateDoc(docRef, {
        totalBookingCount: increment(Number(1)),
        totalBookingPrice: increment(Number(price)),
      });
      console.log("succesful update", serviceId);
    } catch (err) {
      console.log("failed to edite booking service count", err);
    }
  },
  editeBookingServiceCancel: async (serviceId, price) => {
    try {
      const myCollection = collection(db, "services");
      const docRef = doc(myCollection, serviceId);
      await updateDoc(docRef, {
        totalBookingCount: increment(Number(-1)),
        totalBookingPrice: increment(Number(-price)),
      });
      console.log("succesful update", serviceId);
    } catch (err) {
      console.log("failed to edite booking service count", err);
    }
  },

  updateService: async (id, updatedData) => {
    try {
      const docRef = doc(db, "services", id);
      await updateDoc(docRef, updatedData);
      console.log("Service updated successfully");
    } catch (err) {
      console.error("Failed to update service:", err);
      throw err;
    }
  },

  deleteService: async (id) => {
    try {
      const docRef = doc(db, "services", id);
      await deleteDoc(docRef);
      console.log("Service deleted successfully");
    } catch (err) {
      console.error("Failed to delete service:", err);
      throw err;
    }
  },
};
