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
  setDoc,
} from "firebase/firestore";
import { validateName, validatePhone, validateEmail } from "./validationUtils";

const normalizePhoneNumber = (phoneNumber) => String(phoneNumber || "").replace(/\D/g, "");

// Extract the last 9 digits to handle variations (with/without country code, with/without leading zero)
const getPhoneCore = (phoneNumber) => {
  const normalized = normalizePhoneNumber(phoneNumber);
  return normalized.length >= 9 ? normalized.slice(-9) : normalized;
};

const hashValue = async (value) => {
  if (!value) return "";

  if (globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(value);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  return value;
};

const buildAppointmentHistoryEntry = (info, now) =>
  JSON.parse(
    JSON.stringify(
      {
        ...info,
        number: normalizePhoneNumber(info.number),
        createdAt: info.createdAt || now,
      },
      (key, value) => (value === undefined ? null : value),
    ),
  );

export const clientsService = {
  normalizePhoneNumber,

  buildPublicClientIndexId: async (uid, phoneNumber) => {
    const normalizedNumber = normalizePhoneNumber(phoneNumber);
    if (!uid || !normalizedNumber || normalizedNumber.length < 8) return null;
    const numberHash = await hashValue(normalizedNumber);
    return `${uid}_${numberHash}`;
  },

  findPublicClientLink: async (uid, phoneNumber) => {
    const normalizedNumber = normalizePhoneNumber(phoneNumber);
    const indexId = await clientsService.buildPublicClientIndexId(uid, normalizedNumber);

    if (!indexId) {
      return { clientId: null, indexId: null, normalizedNumber };
    }

    try {
      const indexRef = doc(db, "publicClientIndex", indexId);
      const snapshot = await getDoc(indexRef);
      if (!snapshot.exists()) {
        return { clientId: null, indexId, normalizedNumber };
      }

      return {
        clientId: snapshot.data()?.clientId || null,
        indexId,
        normalizedNumber,
      };
    } catch (err) {
      console.error("findPublicClientLink error:", err);
      return { clientId: null, indexId, normalizedNumber };
    }
  },

  syncClientFromPublicBooking: async (appointmentData, uid, now) => {
    const normalizedNumber = normalizePhoneNumber(appointmentData?.number);
    if (!uid || !normalizedNumber || normalizedNumber.length < 8) {
      throw new Error("Invalid public client sync payload");
    }

    // 1. Try to find existing client link
    const link = await clientsService.findPublicClientLink(uid, normalizedNumber);
    let clientId = link.clientId;

    // 2. Fallback: Check if client exists by phone in main collection (for old clients not yet indexed)
    if (!clientId) {
      clientId = await clientsService.findClientByPhone(uid, normalizedNumber);
    }

    // 3. If still no clientId, this is a truly new client (use indexId as document ID)
    const isNewClient = !clientId;
    if (isNewClient) {
      clientId = link.indexId;
    }

    if (!clientId) {
      throw new Error("Unable to build public client reference");
    }

    const clientRef = doc(db, "clients", clientId);
    const indexRef = doc(db, "publicClientIndex", link.indexId);

    const historyEntry = buildAppointmentHistoryEntry(
      {
        ...appointmentData,
        uid,
        number: normalizedNumber,
      },
      now,
    );

    // 4. Determine if we should perform an update or a creation
    // We check if the document actually exists in Firestore to be safe
    const clientDoc = await getDoc(clientRef);
    const exists = clientDoc.exists();

    if (exists) {
      // Use updateDoc to satisfy strict firestore.rules (isValidPublicClientUpdate)
      await updateDoc(clientRef, {
        appointments: arrayUnion(historyEntry),
        totalSpent: increment(Number(appointmentData.price || 0)),
        lastVisit: now,
      });
    } else {
      // Use setDoc for new client creation (isValidPublicClientCreate)
      await setDoc(clientRef, {
        name: appointmentData.name,
        number: normalizedNumber,
        uid,
        joinedAt: now,
        lastVisit: now,
        totalSpent: Number(appointmentData.price || 0),
        appointments: [historyEntry],
        addedBy: "Public Link",
        email: appointmentData.email || null,
      });
    }

    // 5. Always ensure the public index is updated/created
    await setDoc(
      indexRef,
      {
        uid,
        clientId,
        source: "public_booking",
        updatedAt: now,
      },
      { merge: true },
    );

    return {
      type: exists ? "updated" : "created",
      id: clientId,
    };
  },

  // Look up client by normalized phone number, return clientId or null
  findClientByPhone: async (uid, phoneNumber) => {
    try {
      const normalizedNumber = normalizePhoneNumber(phoneNumber);
      if (!normalizedNumber || normalizedNumber.length < 8) return null;
      
      const clientCollection = collection(db, "clients");
      
      // 1. Try exact match first (standard)
      const q = query(
        clientCollection,
        where("uid", "==", uid),
        where("number", "==", normalizedNumber)
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return snapshot.docs[0].id;
      }

      // 2. Smart Match: If not found, try searching by the "core" (last 9 digits)
      // This handles cases where one is 05... and the other is 9665...
      const core = getPhoneCore(normalizedNumber);
      if (core.length >= 8) {
        const allClientsQ = query(clientCollection, where("uid", "==", uid));
        const allSnapshot = await getDocs(allClientsQ);
        
        const smartMatch = allSnapshot.docs.find(doc => {
          const clientNum = normalizePhoneNumber(doc.data().number);
          return clientNum.endsWith(core);
        });

        if (smartMatch) return smartMatch.id;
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
    const normalizedNumber = normalizePhoneNumber(info.number);
    const publicIndexId = await clientsService.buildPublicClientIndexId(user.uid, normalizedNumber);
    
    const q = query(
      clientCollection,
      where("uid", "==", user.uid),
      where("number", "==", normalizedNumber)
    );
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      const clientDoc = querySnapshot.docs[0];
      const clientRef = doc(db, "clients", clientDoc.id);
      const cleanInfo = buildAppointmentHistoryEntry(info, now);
      await updateDoc(clientRef, {
        appointments: arrayUnion({
          ...cleanInfo,
        }),
        totalSpent: increment(Number(info.price)),
        lastVisit: now,
      });
      if (publicIndexId) {
        await setDoc(
          doc(db, "publicClientIndex", publicIndexId),
          {
            uid: user.uid,
            clientId: clientDoc.id,
            source: "public_booking",
            updatedAt: now,
          },
          { merge: true },
        );
      }
      return { type: "updated", id: clientDoc.id };
    } else {
      const clientsInfo = {
        name: info.name,
        number: normalizedNumber,
        uid: user.uid,
        joinedAt: now,
        lastVisit: now,
        totalSpent: Number(info.price || 0),
        appointments: [buildAppointmentHistoryEntry(info, now)],
        addedBy: user.displayName || "System",
        email: info.email || null,
      };
      const docRef = await addDoc(clientCollection, clientsInfo);
      if (publicIndexId) {
        await setDoc(
          doc(db, "publicClientIndex", publicIndexId),
          {
            uid: user.uid,
            clientId: docRef.id,
            source: "public_booking",
            updatedAt: now,
          },
          { merge: true },
        );
      }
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
