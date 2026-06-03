import { arrayUnion, collection, doc, getDocs, increment, limit, query, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { clientsService } from "./clientsService";

const getAppointmentKey = (appointment) => {
  const number = clientsService.normalizePhoneNumber(appointment?.number);
  return [
    number,
    appointment?.date || "",
    appointment?.time || "",
    appointment?.serviceId || "",
    appointment?.createdAt || "",
    appointment?.createdAtNum || "",
  ].join("__");
};

const buildHistoryEntry = (appointment) =>
  JSON.parse(
    JSON.stringify(
      {
        ...appointment,
        number: clientsService.normalizePhoneNumber(appointment?.number),
        createdAt: appointment?.createdAt || new Date().toISOString(),
      },
      (key, value) => (value === undefined ? null : value),
    ),
  );

export const publicClientMigration = {
  migrateProviderClients: async (uid) => {
    if (!uid) {
      throw new Error("Provider UID is required for client migration.");
    }

    const now = new Date().toISOString();
    const clientsRef = collection(db, "clients");
    const appointmentsRef = collection(db, "appoinetments");

    const [clientsSnapshot, appointmentsSnapshot] = await Promise.all([
      getDocs(query(clientsRef, where("uid", "==", uid), limit(500))),
      getDocs(query(appointmentsRef, where("uid", "==", uid), limit(500))),
    ]);

    const clientsByNumber = new Map();
    let linkedCount = 0;
    let createdCount = 0;
    let updatedCount = 0;

    for (const clientDoc of clientsSnapshot.docs) {
      const clientData = clientDoc.data();
      const normalizedNumber = clientsService.normalizePhoneNumber(clientData.number);
      if (!normalizedNumber) continue;

      clientsByNumber.set(normalizedNumber, {
        id: clientDoc.id,
        data: clientData,
      });

      const indexId = await clientsService.buildPublicClientIndexId(uid, normalizedNumber);
      if (indexId) {
        await setDoc(
          doc(db, "publicClientIndex", indexId),
          {
            uid,
            clientId: clientDoc.id,
            source: "public_booking",
            updatedAt: now,
          },
          { merge: true },
        );
        linkedCount += 1;
      }
    }

    const appointmentsByNumber = new Map();
    for (const appointmentDoc of appointmentsSnapshot.docs) {
      const appointment = { id: appointmentDoc.id, ...appointmentDoc.data() };
      const normalizedNumber = clientsService.normalizePhoneNumber(appointment.number);
      if (!normalizedNumber) continue;

      if (!appointmentsByNumber.has(normalizedNumber)) {
        appointmentsByNumber.set(normalizedNumber, []);
      }

      appointmentsByNumber.get(normalizedNumber).push(appointment);
    }

    for (const [normalizedNumber, appointments] of appointmentsByNumber.entries()) {
      const sortedAppointments = [...appointments].sort((a, b) => {
        const first = a.createdAtNum || Date.parse(a.createdAt || 0) || 0;
        const second = b.createdAtNum || Date.parse(b.createdAt || 0) || 0;
        return first - second;
      });

      const latestAppointment = sortedAppointments[sortedAppointments.length - 1];
      const firstAppointment = sortedAppointments[0];
      const totalSpent = sortedAppointments.reduce((sum, appointment) => sum + Number(appointment.price || 0), 0);
      const indexId = await clientsService.buildPublicClientIndexId(uid, normalizedNumber);
      const existingClient = clientsByNumber.get(normalizedNumber);

      if (!existingClient) {
        const clientId = indexId;
        await setDoc(doc(db, "clients", clientId), {
          name: latestAppointment.name || firstAppointment.name || "Client",
          number: normalizedNumber,
          uid,
          joinedAt: firstAppointment.createdAt || now,
          lastVisit: latestAppointment.createdAt || now,
          totalSpent,
          appointments: sortedAppointments.map((appointment) => buildHistoryEntry(appointment)),
          addedBy: "Public Link",
          email: latestAppointment.email || firstAppointment.email || null,
        });

        await setDoc(
          doc(db, "publicClientIndex", indexId),
          {
            uid,
            clientId,
            source: "public_booking",
            updatedAt: now,
          },
          { merge: true },
        );

        createdCount += 1;
        continue;
      }

      const existingHistory = Array.isArray(existingClient.data?.appointments)
        ? existingClient.data.appointments
        : [];
      const existingKeys = new Set(existingHistory.map((appointment) => getAppointmentKey(appointment)));
      const missingAppointments = sortedAppointments.filter(
        (appointment) => !existingKeys.has(getAppointmentKey(appointment)),
      );

      if (missingAppointments.length > 0) {
        await updateDoc(doc(db, "clients", existingClient.id), {
          appointments: arrayUnion(...missingAppointments.map((appointment) => buildHistoryEntry(appointment))),
          totalSpent: increment(
            missingAppointments.reduce((sum, appointment) => sum + Number(appointment.price || 0), 0),
          ),
          lastVisit:
            (existingClient.data?.lastVisit || "") > (latestAppointment.createdAt || "")
              ? existingClient.data.lastVisit
              : (latestAppointment.createdAt || now),
        });
        updatedCount += 1;
      }

      await setDoc(
        doc(db, "publicClientIndex", indexId),
        {
          uid,
          clientId: existingClient.id,
          source: "public_booking",
          updatedAt: now,
        },
        { merge: true },
      );
    }

    return {
      linkedCount,
      createdCount,
      updatedCount,
      hasMorePossible: clientsSnapshot.size === 500 || appointmentsSnapshot.size === 500,
    };
  },
};
