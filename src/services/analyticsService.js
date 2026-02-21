import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
  doc,
  updateDoc,
  arrayUnion,
} from "firebase/firestore";

export const analyticsService = {
  fetchTotalRevenue: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    const q = query(
      myCollection,
      where("uid", "==", uid),
      where("status", "==", "confirmed"),
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      const total = data.reduce((sum, item) => sum + Number(item.price), 0);
      onData(total);
    });
    return unsubscribe;
  },

  updateTotal: async (Monthkey, data, id) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyRevenu.${Monthkey}`]: Number(data),
      });
    } catch (err) {
      console.log("failed to update total", err);
    }
  },

  updateCurrentAppointmens: async (id, data, key) => {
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
  },

  updateCurrentClients: async (id, data, key) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      const finalData = data || [];
      await updateDoc(docRef, {
        [`monthlyClients.${key}`]:finalData ,
      });
      console.log("succesful update montly Clients");
    } catch (err) {
      console.log("failed to update current Clients");
    }
  },

  updateCurrentAvg: async (id, data, key) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, id);
      await updateDoc(docRef, {
        [`monthlyAvg.${key}`]:Number(data),
      });
      console.log("succesful update montly Avg");
    } catch (err) {
      console.log("failed to update current Avg");
    }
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
};
