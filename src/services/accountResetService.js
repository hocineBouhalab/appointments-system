import { db } from "../firebase";
import { collection, getDocs, query, where, writeBatch } from "firebase/firestore";

const MAX_BATCH_OPERATIONS = 400;

const chunkOperations = (operations, size = MAX_BATCH_OPERATIONS) => {
  const chunks = [];
  for (let i = 0; i < operations.length; i += size) {
    chunks.push(operations.slice(i, i + size));
  }
  return chunks;
};

const commitOperations = async (operations) => {
  const chunks = chunkOperations(operations);

  for (const chunk of chunks) {
    const batch = writeBatch(db);

    chunk.forEach((operation) => {
      if (operation.type === "delete") {
        batch.delete(operation.ref);
        return;
      }

      if (operation.type === "update") {
        batch.update(operation.ref, operation.data);
      }
    });

    await batch.commit();
  }
};

export const accountResetService = {
  resetTrialAccount: async (uid) => {
    if (!uid) {
      throw new Error("UID is required to reset account data.");
    }

    const [
      appointmentsSnapshot,
      publicSlotsSnapshot,
      clientsSnapshot,
      servicesSnapshot,
    ] = await Promise.all([
      getDocs(query(collection(db, "appoinetments"), where("uid", "==", uid))),
      getDocs(query(collection(db, "publicBookedSlots"), where("uid", "==", uid))),
      getDocs(query(collection(db, "clients"), where("uid", "==", uid))),
      getDocs(query(collection(db, "services"), where("uid", "==", uid))),
    ]);

    const operations = [];

    appointmentsSnapshot.docs.forEach((docSnap) => {
      operations.push({ type: "delete", ref: docSnap.ref });
    });

    publicSlotsSnapshot.docs.forEach((docSnap) => {
      operations.push({ type: "delete", ref: docSnap.ref });
    });

    clientsSnapshot.docs.forEach((docSnap) => {
      operations.push({ type: "delete", ref: docSnap.ref });
    });

    servicesSnapshot.docs.forEach((docSnap) => {
      operations.push({
        type: "update",
        ref: docSnap.ref,
        data: {
          totalBookingCount: 0,
          totalBookingPrice: 0,
          lastUse: "",
        },
      });
    });

    if (operations.length > 0) {
      await commitOperations(operations);
    }

    return {
      deletedAppointments: appointmentsSnapshot.size,
      deletedPublicSlots: publicSlotsSnapshot.size,
      deletedClients: clientsSnapshot.size,
      resetServices: servicesSnapshot.size,
    };
  },
};
