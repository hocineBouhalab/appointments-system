import { collection, doc, getDocs, limit, query, setDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { buildPublicSlotData } from "./publicSlotsService";

export const publicSlotsMigration = {
  migrateProviderAppointments: async (uid) => {
    if (!uid) {
      throw new Error("Provider UID is required for migration.");
    }

    const appointmentsRef = collection(db, "appoinetments");
    const publicSlotsRef = collection(db, "publicBookedSlots");
    const appointmentsQuery = query(
      appointmentsRef,
      where("uid", "==", uid),
      limit(500)
    );

    const snapshot = await getDocs(appointmentsQuery);
    let migratedCount = 0;

    for (const appointmentDoc of snapshot.docs) {
      const appointmentData = appointmentDoc.data();
      const publicSlotRef = doc(publicSlotsRef, appointmentDoc.id);
      await setDoc(
        publicSlotRef,
        buildPublicSlotData(appointmentData, {
          appointmentId: appointmentDoc.id,
        }),
        { merge: true }
      );
      migratedCount += 1;
    }

    return {
      migratedCount,
      hasMorePossible: snapshot.size === 500,
    };
  },
};
