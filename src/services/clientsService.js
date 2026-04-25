import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  addDoc,
  arrayUnion,
  increment,
  deleteDoc,
  getDoc,
} from "firebase/firestore";

export const clientsService = {
  fetchClients: (uid, onData) => {
    const myCollection = collection(db, "clients");
    const q = query(myCollection, where("uid", "==", uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(data);
    });
    return unsubscribe;
  },

  updateClientWithAppointment: async (info, user, now) => {
    const clientCollection = collection(db, "clients");
    const normalizedNumber = String(info.number || "").trim();
    
    const q = query(
      clientCollection,
      where("uid", "==", user.uid),
      where("number", "==", normalizedNumber)
    );
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const clientDoc = querySnapshot.docs[0];
      const clientRef = doc(db, "clients", clientDoc.id);
      await updateDoc(clientRef, {
        appointments: arrayUnion({
          ...info,
          createdAt: now,
        }),
        totalSpent: increment(Number(info.price)),
        lastVisit: now,
      });
      return { type: "updated", id: clientDoc.id };
    } else {
      const clientsInfo = {
        name: info.name,
        number: normalizedNumber,
        uid: user.uid,
        joinedAt: now,
        lastVisit: now,
        totalSpent: Number(info.price),
        appointments: [{ ...info, createdAt: now }],
        adedBy: user.displayName,
        email: info.email,
      };
      const docRef = await addDoc(clientCollection, clientsInfo);
      // return { type: "created", id: docRef.id, data: clientsInfo };
    }
  },

  deleteClient: async (clientId) => {
    try {
      const myCollection = collection(db, "clients");
      const docRef = doc(myCollection, clientId);
      await deleteDoc(docRef);
      console.log("succes delete", clientId);
    } catch (err) {
      console.log("failed to delete client", err);
    }
  },

  fetchClientInfo: async (clientId, onData) => {
    try {
      const docRef = doc(db, "clients", clientId);
      const snapshot = await getDoc(docRef);

      if (snapshot.exists()) {
        const data = { id: snapshot.id, ...snapshot.data() };
        onData(data);
      }
    } catch (err) {
      console.error("failed to load data", err.message);
    }
  },
};
