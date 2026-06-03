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

// Extract the core part of the phone number to handle variations (05..., 9665..., 5...)
const getPhoneCore = (phoneNumber) => {
  let normalized = String(phoneNumber || "").replace(/\D/g, "");
  // Remove leading zeros and country code prefixes if they exist
  // We remove common prefixes like 0, 00, or a leading 966 (Saudi) if it's followed by a mobile start (5)
  normalized = normalized.replace(/^0+/, "");
  
  // If it's a typical Saudi/Gulf number (starts with 9665 or similar)
  if (normalized.startsWith("966") && normalized.length > 9) {
    normalized = normalized.substring(3);
  }
  
  // Return the last 9 digits as the ultimate "core" for mobile numbers
  return normalized.length >= 9 ? normalized.slice(-9) : normalized;
};

// Fallback for WhatsApp links:
// take the last 9 mobile digits and prepend Saudi country code 966.
const formatWhatsAppSaudiFallback = (phoneNumber) => {
  const normalized = normalizePhoneNumber(phoneNumber);
  if (!normalized) return "";

  const core = getPhoneCore(normalized);
  if (core.length === 9) {
    return `966${core}`;
  }

  return normalized;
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
  getPhoneCore,
  formatWhatsAppSaudiFallback,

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
    try {
      console.log("=== START PUBLIC CLIENT SYNC ===");
      console.log("1. Syncing client for uid:", uid, "Phone:", appointmentData.number);
      const normalizedNumber = normalizePhoneNumber(appointmentData.number);
      if (!normalizedNumber || normalizedNumber.length < 8) {
        console.warn("Invalid phone number during sync");
        return null;
      }

      // 1. Try to find existing link
      const link = await clientsService.findPublicClientLink(uid, normalizedNumber);
      console.log("2. Public Client Link found:", link);
      
      let clientId = link.clientId;

      // 2. Fallback to smart search if link exists but clientId is null
      if (!clientId) {
        console.log("3. No linked clientId. Falling back to smart search...");
        clientId = await clientsService.findClientByPhone(uid, normalizedNumber);
        console.log("4. Smart search result:", clientId);
      }

      // 3. If still no clientId, this is a truly new client (use indexId as document ID)
      const isNewClient = !clientId;
      if (isNewClient) {
        clientId = link.indexId;
        console.log("5. No existing client found. Preparing to create new client with ID:", clientId);
      } else {
        console.log("5. Found existing client. Preparing to update ID:", clientId);
      }

      if (!clientId) {
        throw new Error("Unable to build public client reference");
      }

      const clientRef = doc(db, "clients", clientId);

      // Verify existence to be safe before overwriting
      const clientSnap = await getDoc(clientRef);
      const exists = clientSnap.exists();
      console.log("6. Does client document exist in DB?", exists);
      
      const historyEntry = buildAppointmentHistoryEntry(appointmentData, now);

      if (exists) {
        console.log("7. Updating existing client in DB...");
        await updateDoc(clientRef, {
          appointments: arrayUnion(historyEntry),
          totalSpent: increment(Number(appointmentData.price || 0)),
          lastVisit: now,
        });
      } else {
        console.log("7. Creating NEW client in DB...");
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
        console.log("8. Client document successfully created!");
      }

      // 4. Always ensure the index is up to date
      if (link.indexId) {
        await setDoc(
          doc(db, "publicClientIndex", link.indexId),
          {
            uid,
            clientId: clientId,
            source: "public_booking",
            updatedAt: now,
          },
          { merge: true },
        );
        console.log("9. Public client index updated.");
      }

      console.log("=== END PUBLIC CLIENT SYNC ===");
      return { type: exists ? "updated" : "created", id: clientId };
    } catch (err) {
      console.error("=== FAILED PUBLIC CLIENT SYNC ===", err);
      throw err;
    }
  },

  // Look up client by normalized phone number, return clientId or null
  findClientByPhone: async (uid, phoneNumber) => {
    try {
      const normalizedNumber = normalizePhoneNumber(phoneNumber);
      if (!normalizedNumber || normalizedNumber.length < 8) return null;
      
      const clientCollection = collection(db, "clients");
      
      // 1. Try exact match first (fastest)
      const q = query(
        clientCollection,
        where("uid", "==", uid),
        where("number", "==", normalizedNumber)
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return snapshot.docs[0].id;
      }

      // 2. Smart Match: Try searching by the "core" (last 9 digits)
      const core = getPhoneCore(normalizedNumber);
      if (core.length >= 8) {
        // We fetch all clients for this user to perform the smart check
        const allClientsQ = query(clientCollection, where("uid", "==", uid));
        const allSnapshot = await getDocs(allClientsQ);
        
        // Find a client whose stored number ends with our core, OR whose core matches ours
        const smartMatch = allSnapshot.docs.find(doc => {
          const clientNum = normalizePhoneNumber(doc.data().number);
          const clientCore = getPhoneCore(clientNum);
          
          if (!clientCore || clientCore.length < 8) return false;
          
          return clientNum.endsWith(core) || core.endsWith(clientCore) || clientCore === core;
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

    const clientCollection = collection(db, "clients");
    const normalizedNumber = normalizePhoneNumber(info.number);
    
    // Use the smart findClientByPhone instead of simple query to prevent duplicates
    let clientId = await clientsService.findClientByPhone(user.uid, normalizedNumber);
    let resultType = "updated";

    const historyEntry = buildAppointmentHistoryEntry(info, now);

    if (clientId) {
      console.log("=== CLIENT MERGED ===");
      console.log(`System found existing client with ID: ${clientId} for phone: ${normalizedNumber}. Skipping creation.`);
      const clientRef = doc(db, "clients", clientId);
      console.log("Updating existing client:", clientId);
      await updateDoc(clientRef, {
        appointments: arrayUnion(historyEntry),
        totalSpent: increment(Number(info.price || 0)),
        lastVisit: now,
        ...(info.name && { name: info.name }),
        ...(info.email && { email: info.email }),
      });
    } else {
      console.log("=== CREATING NEW CLIENT ===");
      console.log("Phone number didn't match any existing client. Creating new client for uid:", user.uid, "Phone:", normalizedNumber);
      const clientsInfo = {
        name: info.name,
        number: normalizedNumber,
        uid: user.uid,
        joinedAt: now,
        lastVisit: now,
        totalSpent: Number(info.price || 0),
        appointments: [historyEntry],
        addedBy: user.displayName || "System",
        email: info.email || null,
      };
      const docRef = await addDoc(clientCollection, clientsInfo);
      clientId = docRef.id;
      resultType = "created";
      console.log("New client created with ID:", clientId);
    }

    // Ensure public index is updated
    const publicIndexId = await clientsService.buildPublicClientIndexId(user.uid, normalizedNumber);
    if (publicIndexId && clientId) {
      await setDoc(
        doc(db, "publicClientIndex", publicIndexId),
        {
          uid: user.uid,
          clientId: clientId,
          source: "internal_booking",
          updatedAt: now,
        },
        { merge: true },
      );
    }

    return { type: resultType, id: clientId };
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
