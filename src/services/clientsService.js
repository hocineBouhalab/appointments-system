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
import { validateName, validatePhone } from "./validationUtils";
import useAnalyticsStore from "../store/analyticsStore";

const normalizePhoneNumber = (phoneNumber) => String(phoneNumber || "").replace(/\D/g, "");

// Extract the core part of the phone number to handle variations (05..., 9665..., 5...)
const getDefaultPhonePrefix = () => {
  try {
    const user = useAnalyticsStore.getState().userData?.[0] || {};
    const country = (user.phoneCountry || user.country || "SA").toString().toUpperCase();
    return country === "MA" ? "212" : "966";
  } catch (err) {
    return "966";
  }
};

const getPhoneCore = (phoneNumber) => {
  let normalized = String(phoneNumber || "").replace(/\D/g, "");
  // Remove leading zeros and common zero prefixes
  normalized = normalized.replace(/^0+/, "");

  // Remove configured country prefix if present
  const defaultPrefix = getDefaultPhonePrefix();
  if (defaultPrefix && normalized.startsWith(defaultPrefix) && normalized.length > 9) {
    normalized = normalized.substring(defaultPrefix.length);
  }

  // Return the last 9 digits as the ultimate "core" for mobile numbers
  return normalized.length >= 9 ? normalized.slice(-9) : normalized;
};

// Fallback for WhatsApp links:
// take the last 9 mobile digits and prepend Saudi country code 966.
const formatWhatsAppWithDefaultPrefix = (phoneNumber) => {
  const normalized = normalizePhoneNumber(phoneNumber);
  if (!normalized) return "";

  const core = getPhoneCore(normalized);
  const prefix = getDefaultPhonePrefix();
  if (core.length === 9) {
    return `${prefix}${core}`;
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

const isSameAppointmentHistoryEntry = (entry, appointment) => {
  if (!entry || !appointment) return false;
  if (entry.id && appointment.id && entry.id === appointment.id) return true;
  if (entry.createdAt && appointment.createdAt && entry.createdAt === appointment.createdAt) return true;
  return false;
};

const upsertAppointmentHistory = (appointments = [], appointment, nextEntry) => {
  let replaced = false;
  const nextAppointments = appointments.map((entry) => {
    if (isSameAppointmentHistoryEntry(entry, appointment)) {
      replaced = true;
      return nextEntry;
    }
    return entry;
  });

  if (!replaced) {
    nextAppointments.push(nextEntry);
  }

  return nextAppointments;
};

const removeAppointmentHistory = (appointments = [], appointment) =>
  appointments.filter((entry) => !isSameAppointmentHistoryEntry(entry, appointment));

const calculateClientTotalSpent = (appointments = []) =>
  appointments
    .filter((entry) => entry?.status === "confirmed" || entry?.status === "completed")
    .reduce((sum, entry) => sum + Number(entry?.price || 0), 0);

const calculateClientLastVisit = (appointments = [], fallback = null) => {
  const timestamps = appointments
    .map((entry) => new Date(entry?.createdAt || entry?.date || 0).getTime())
    .filter((value) => Number.isFinite(value) && value > 0);

  if (timestamps.length === 0) return fallback;
  return new Date(Math.max(...timestamps)).toISOString();
};

export const clientsService = {
  normalizePhoneNumber,
  getPhoneCore,
  formatWhatsAppWithDefaultPrefix,

  buildPublicClientIndexId: async (uid, phoneNumber) => {
    const normalizedNumber = normalizePhoneNumber(phoneNumber);
    if (!uid || !normalizedNumber || normalizedNumber.length < 8) return null;
    const numberHash = await hashValue(normalizedNumber);
    return `${uid}_${numberHash}`;
  },

  countConfirmedVisitsFromAppointments: (appointments = []) => {
    const uniqueKeys = new Set();
    appointments.forEach((app) => {
      if (app?.status !== "confirmed" && app?.status !== "completed") return;
      const key = app.date || (app.createdAt ? new Date(app.createdAt).toISOString().split('T')[0] : null);
      if (key) uniqueKeys.add(key);
    });
    return uniqueKeys.size;
  },

  getPublicLoyaltyVisitCount: async (uid, phoneNumber) => {
    try {
      const normalizedNumber = normalizePhoneNumber(phoneNumber);
      if (!uid || !normalizedNumber || normalizedNumber.length < 8) return { visitDates: [], totalConfirmed: 0 };

      const targetCore = getPhoneCore(normalizedNumber);
      const uniqueKeys = new Set();
      let totalConfirmed = 0;

      // ✅ Count visits by status:
      // - Count only "confirmed" and "completed" consistently across all sources
      const addVisitsFromAppointments = (appointments = []) => {
        appointments.forEach((app) => {
          if (app?.status !== "confirmed" && app?.status !== "completed") return;
          totalConfirmed++;
          const key = app.date || (app.createdAt ? new Date(app.createdAt).toISOString().split('T')[0] : null);
          if (key) uniqueKeys.add(key);
        });
      };

      const link = await clientsService.findPublicClientLink(uid, normalizedNumber);
      let clientId = link?.clientId || await clientsService.findClientByPhone(uid, normalizedNumber);

      const seenClientIds = new Set();

      if (clientId) {
        const clientDoc = await getDoc(doc(db, "clients", clientId));
        if (clientDoc.exists()) {
          seenClientIds.add(clientId);
          const clientData = clientDoc.data();
          // Determine if this is from public source by checking the source field
          addVisitsFromAppointments(clientData.appointments);
        }
      }

      const allClientsQ = query(collection(db, "clients"), where("uid", "==", uid));
      const allSnapshot = await getDocs(allClientsQ);

      allSnapshot.docs.forEach((docSnap) => {
        if (seenClientIds.has(docSnap.id)) return; // Skip already counted client
        const clientData = docSnap.data();
        const clientCore = getPhoneCore(clientData.number);
        if (!clientCore || !targetCore || clientCore !== targetCore) return;
        seenClientIds.add(docSnap.id);
        addVisitsFromAppointments(clientData.appointments);
      });

      return {
        visitDates: Array.from(uniqueKeys),
        totalConfirmed: totalConfirmed
      };
    } catch (err) {
      console.error("getPublicLoyaltyVisitCount error:", err);
      return { visitDates: [], totalConfirmed: 0 };
    }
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
        // Ensure addedBy is set for source tracking (for loyalty counting)
        await updateDoc(clientRef, {
          appointments: arrayUnion(historyEntry),
          totalSpent: increment(Number(appointmentData.price || 0)),
          lastVisit: now,
          ...(clientSnap.data().addedBy ? {} : { addedBy: "Public Link" }), // Set only if missing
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

    const businessUid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
    if (!businessUid) {
      throw new Error("Invalid business context");
    }

    const clientCollection = collection(db, "clients");
    const normalizedNumber = normalizePhoneNumber(info.number);
    
    // Use the smart findClientByPhone instead of simple query to prevent duplicates
    let clientId = await clientsService.findClientByPhone(businessUid, normalizedNumber);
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
      console.log("Phone number didn't match any existing client. Creating new client for uid:", businessUid, "Phone:", normalizedNumber);
      const clientsInfo = {
        name: info.name,
        number: normalizedNumber,
        uid: businessUid,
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
    const publicIndexId = await clientsService.buildPublicClientIndexId(businessUid, normalizedNumber);
    if (publicIndexId && clientId) {
      await setDoc(
        doc(db, "publicClientIndex", publicIndexId),
        {
          uid: businessUid,
          clientId: clientId,
          source: "internal_booking",
          updatedAt: now,
        },
        { merge: true },
      );
    }

    return { type: resultType, id: clientId };
  },

  syncClientAfterAppointmentEdit: async (previousAppointment, updatedAppointment, user, now) => {
    const uid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid || updatedAppointment?.uid || previousAppointment?.uid;
    if (!uid || !updatedAppointment) {
      return { clientId: updatedAppointment?.clientId || previousAppointment?.clientId || null };
    }

    const normalizedOldNumber = normalizePhoneNumber(previousAppointment?.number);
    const normalizedNewNumber = normalizePhoneNumber(updatedAppointment?.number);

    const previousClientId =
      previousAppointment?.clientId ||
      (normalizedOldNumber ? await clientsService.findClientByPhone(uid, normalizedOldNumber) : null);

    let targetClientId =
      updatedAppointment?.clientId ||
      (normalizedNewNumber ? await clientsService.findClientByPhone(uid, normalizedNewNumber) : null);

    if (!targetClientId && previousClientId) {
      targetClientId = previousClientId;
    }

    let targetClientRef = targetClientId ? doc(db, "clients", targetClientId) : null;
    let targetClientSnap = targetClientRef ? await getDoc(targetClientRef) : null;

    if (!targetClientRef || !targetClientSnap?.exists()) {
      if (!targetClientRef) {
        targetClientRef = doc(collection(db, "clients"));
        targetClientId = targetClientRef.id;
      }

      await setDoc(targetClientRef, {
        name: updatedAppointment.name || previousAppointment?.name || "",
        number: normalizedNewNumber,
        uid,
        joinedAt: previousAppointment?.createdAt || now,
        lastVisit: previousAppointment?.createdAt || now,
        totalSpent: 0,
        appointments: [],
        addedBy: user?.displayName || "System",
        email: updatedAppointment.email || null,
      }, { merge: true });
      targetClientSnap = await getDoc(targetClientRef);
    }

    const nextHistoryEntry = buildAppointmentHistoryEntry({
      ...updatedAppointment,
      id: previousAppointment?.id || updatedAppointment?.id || null,
      createdAt: previousAppointment?.createdAt || updatedAppointment?.createdAt || now,
    }, now);

    const targetData = targetClientSnap.exists() ? targetClientSnap.data() : {};
    const targetAppointments = upsertAppointmentHistory(
      targetData.appointments || [],
      previousAppointment,
      nextHistoryEntry
    );

    await setDoc(targetClientRef, {
      uid,
      name: updatedAppointment.name || targetData.name || "",
      number: normalizedNewNumber,
      email: updatedAppointment.email || null,
      joinedAt: targetData.joinedAt || previousAppointment?.createdAt || now,
      lastVisit: calculateClientLastVisit(targetAppointments, targetData.lastVisit || now),
      totalSpent: calculateClientTotalSpent(targetAppointments),
      appointments: targetAppointments,
      addedBy: targetData.addedBy || user?.displayName || "System",
    }, { merge: true });

    if (previousClientId && previousClientId !== targetClientId) {
      const previousClientRef = doc(db, "clients", previousClientId);
      const previousClientSnap = await getDoc(previousClientRef);
      if (previousClientSnap.exists()) {
        const previousData = previousClientSnap.data();
        const previousAppointments = removeAppointmentHistory(previousData.appointments || [], previousAppointment);
        await setDoc(previousClientRef, {
          appointments: previousAppointments,
          lastVisit: calculateClientLastVisit(previousAppointments, previousData.joinedAt || null),
          totalSpent: calculateClientTotalSpent(previousAppointments),
        }, { merge: true });
      }
    }

    const newIndexId = await clientsService.buildPublicClientIndexId(uid, normalizedNewNumber);
    if (newIndexId && targetClientId) {
      await setDoc(
        doc(db, "publicClientIndex", newIndexId),
        {
          uid,
          clientId: targetClientId,
          source: "internal_booking",
          updatedAt: now,
        },
        { merge: true },
      );
    }

    if (normalizedOldNumber && normalizedOldNumber !== normalizedNewNumber) {
      const oldIndexId = await clientsService.buildPublicClientIndexId(uid, normalizedOldNumber);
      if (oldIndexId && oldIndexId !== newIndexId) {
        try {
          await deleteDoc(doc(db, "publicClientIndex", oldIndexId));
        } catch (err) {
          console.warn("Failed to delete old public client index:", err);
        }
      }
    }

    return { clientId: targetClientId };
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
