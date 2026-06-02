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
import { validateName, validatePhone, validateEmail } from "./validationUtils";

export const clientsService = {
  // Look up client by normalized phone number, return clientId or null
  findClientByPhone: async (uid, phoneNumber) => {
    try {
      const normalizedNumber = String(phoneNumber || "").replace(/\D/g, "");
      if (!normalizedNumber || normalizedNumber.length < 8) return null;
      const clientCollection = collection(db, "clients");
      const q = query(
        clientCollection,
        where("uid", "==", uid),
        where("number", "==", normalizedNumber)
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return snapshot.docs[0].id;
      }
      return null;
    } catch (err) {
      console.error("findClientByPhone error:", err);
      return null;
    }
  },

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
    // Validation
    if (!validateName(info.name)) {
      throw new Error("Invalid client name (2-100 characters)");
    }
    if (!validatePhone(String(info.number))) {
      throw new Error("Invalid phone number");
    }
    if (info.email && !validateEmail(info.email)) {
      throw new Error("Invalid email address");
    }

    const clientCollection = collection(db, "clients");
    const normalizedNumber = String(info.number || "").replace(/\D/g, "");
    
    const q = query(
      clientCollection,
      where("uid", "==", user.uid),
      where("number", "==", normalizedNumber)
    );
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const clientDoc = querySnapshot.docs[0];
      const clientRef = doc(db, "clients", clientDoc.id);
      const cleanInfo = JSON.parse(JSON.stringify(info, (key, value) => value === undefined ? null : value));
      await updateDoc(clientRef, {
        appointments: arrayUnion({
          ...cleanInfo,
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
        totalSpent: Number(info.price || 0),
        appointments: [JSON.parse(JSON.stringify({ ...info, createdAt: now }, (key, value) => value === undefined ? null : value))],
        addedBy: user.displayName || "System",
        email: info.email || null,
      };
      const docRef = await addDoc(clientCollection, clientsInfo);
      return { type: "created", id: docRef.id };
    }
  },

  deleteClient: async (clientId) => {
    try {
      const myCollection = collection(db, "clients");
      const docRef = doc(myCollection, clientId);
      await deleteDoc(docRef);
      console.info("succes delete", clientId);
    } catch (err) {
      console.error("failed to delete client", err);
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
