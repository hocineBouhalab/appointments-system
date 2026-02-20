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

  updateTotal: async (Monthkey, data, uid) => {
    try {
      const myCollection = collection(db, "users");
      const docRef = doc(myCollection, uid);
      await updateDoc(docRef, {
        [`monthlyRevenu.${Monthkey}`]: data,
      });
      console.log("succes updating total");
    } catch (err) {
      console.log("failed to update total", err);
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
      console.log("succes fetching users data");

      return unsub;
    } catch (err) {
      console.log("failed to fetch users data");
    }
  },
};
