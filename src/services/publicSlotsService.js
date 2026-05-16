import { db } from "../firebase";
import { deleteDoc, doc, setDoc, updateDoc } from "firebase/firestore";

const normalizeStatus = (status) => {
  if (status === "confirmed" || status === "cancelled") return status;
  return "pending";
};

export const buildPublicSlotData = (appointment = {}, overrides = {}) => {
  const merged = { ...appointment, ...overrides };

  return {
    uid: merged.uid || "",
    date: merged.date || "",
    time: merged.time || "",
    duration: Number(merged.duration || 30),
    serviceId: merged.serviceId || "",
    services: Array.isArray(merged.services) ? merged.services : [],
    workerIds: Array.isArray(merged.workerIds) ? merged.workerIds.filter(Boolean) : [],
    status: normalizeStatus(merged.status),
    source: merged.source || "dashboard",
    appointmentId: merged.appointmentId || merged.id || "",
  };
};

export const publicSlotsService = {
  getRef: (appointmentId) => doc(db, "publicBookedSlots", appointmentId),

  saveSlot: async (appointmentId, appointmentData, overrides = {}) => {
    const publicSlotRef = publicSlotsService.getRef(appointmentId);
    const publicSlotData = buildPublicSlotData(appointmentData, {
      ...overrides,
      appointmentId,
    });
    await setDoc(publicSlotRef, publicSlotData, { merge: true });
  },

  updateStatus: async (appointmentId, status) => {
    const publicSlotRef = publicSlotsService.getRef(appointmentId);
    await updateDoc(publicSlotRef, { status: normalizeStatus(status) });
  },

  deleteSlot: async (appointmentId) => {
    const publicSlotRef = publicSlotsService.getRef(appointmentId);
    await deleteDoc(publicSlotRef);
  },
};
