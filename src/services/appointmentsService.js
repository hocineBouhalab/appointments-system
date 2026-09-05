import { db } from "../firebase";
import {
  collection,
  onSnapshot,
  updateDoc,
  doc,
  where,
  query,
  getCountFromServer,
  deleteDoc,
  limit,
  orderBy,
  getDocs,
  getDoc,
  runTransaction,
  increment,
} from "firebase/firestore";
import useNotificationsStore from "../store/notificationsStore";
import { buildPublicSlotData, publicSlotsService } from "./publicSlotsService";

const buildFriendlyAppointmentError = (err) => {
  if (err.message === "CAPACITY_CONFLICT") {
    return "عذراً، هذا الوقت تم حجزه للتو. يرجى اختيار وقت آخر.";
  }
  if (err.message === "WORKER_CONFLICT") {
    return "عذراً، الموظفة المختارة مشغولة في هذا الوقت بموعد آخر أو بخدمة متوازية في نفس الحجز.";
  }
  if (err.message === "WORKER_REQUIRED") {
    return "يرجى اختيار عاملة لكل خدمة عند تفعيل فلتر الموظفات.";
  }
  if (
    err.message === "NO_AVAILABLE_WORKER" ||
    err.message === "WORKER_NOT_SPECIALIZED" ||
    err.message === "WORKER_NOT_AVAILABLE_TODAY"
  ) {
    return "لا توجد عاملة متاحة لهذه الخدمة في الوقت المحدد.";
  }
  if (err.message === "BREAK_TIME_CONFLICT") {
    return "الوقت المختار يتعارض مع وقت الاستراحة المحدد لهذا اليوم.";
  }
  if (err.message === "SERVICE_HOURS_CONFLICT") {
    return "إحدى الخدمات المحددة لا يمكن تنفيذها في هذا الوقت بسبب أوقاتها الثابتة.";
  }
  if (err.message === "APPOINTMENT_NOT_FOUND") {
    return "هذا الموعد لم يعد موجوداً أو تم حذفه.";
  }
  return null;
};

export const appointmentsService = {
  fetchAppointments: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    // ✅ تم الإصلاح: إزالة orderBy مؤقتاً لتجنب خطأ Index المفقود، مع الحفاظ على limit(50)
    const q = query(
      myCollection,
      where("uid", "==", uid),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      onData(data, snapshot);
    });
    return unsubscribe;
  },

  getAppointmentsCount: async (uid) => {
    const myCollection = collection(db, "appoinetments");
    const q = query(myCollection, where("uid", "==", uid));
    const snapshot = await getCountFromServer(q);
    return snapshot.data().count;
  },

  addAppointment: async (appointmentData, user, now, item, allServices = []) => {
    try {
      const uid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
      if (!uid) {
        throw new Error("APPOINTMENT_NOT_FOUND");
      }
      const appCollection = collection(db, "appoinetments");
      const publicSlotsCollection = collection(db, "publicBookedSlots");
      const nowString = now;

      const { getServiceTimeline, calculateOccupiedDuration, getEffectiveEnd, padTime } = await import("./timeUtils");
      const appointmentTime = padTime(appointmentData.time);
      const appointmentDate = appointmentData.date;
      const sequenceStart = new Date(`1970-01-01T${appointmentTime}:00`);

      const finalData = JSON.parse(JSON.stringify({
        ...appointmentData,
        uid,
        time: appointmentTime,
        createdAt: nowString,
        createdAtNum: Date.now(),
      }, (key, value) => value === undefined ? null : value));

      const appointmentQuery = query(
        publicSlotsCollection,
        where("uid", "==", uid),
        where("date", "==", appointmentDate)
      );

      const lockId = `${uid}_${appointmentDate}`;
      const lockRef = doc(db, "locks", lockId);

      const providerPreSnap = await getDoc(doc(db, "users", uid));
      const useWorkerFilter = providerPreSnap.data()?.useWorkerFilter ?? false;
      let providerWorkers = [];
      if (useWorkerFilter) {
        const workersSnap = await getDocs(query(collection(db, "workers"), where("uid", "==", uid)));
        providerWorkers = workersSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((w) => w.isActive);
      }

      const result = await runTransaction(db, async (transaction) => {
        // ✅ CRITICAL: Lock this provider and date to serialize bookings
        await transaction.get(lockRef);

        // ✅ READ FRESH DATA INSIDE TRANSACTION
        const appointmentSnapshot = await getDocs(appointmentQuery);
        const latestSlots = appointmentSnapshot.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() }));

        const serviceBusyWindows = {};
        const workerBusyWindows = {};
        const allServicesMap = Object.fromEntries(allServices.map(s => [s.id, s]));

        latestSlots.forEach((booked) => {
          if (booked.status === "cancelled") return;
          const appStart = new Date(`1970-01-01T${padTime(booked.time)}:00`);
          let timelines = [];

          if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
            timelines = getServiceTimeline(appStart, booked.services.map(s => {
              if (!workerBusyWindows[s.workerId]) workerBusyWindows[s.workerId] = [];
              const currentService = allServicesMap?.[s.id];
              const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
              return {
                ...s,
                restDuration: rest
              };
            }));
          } else {
            const currentService = allServicesMap?.[booked.serviceId];
            const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
            timelines = [{
              id: booked.serviceId,
              start: new Date(appStart),
              end: new Date(appStart.getTime() + (Number(booked.duration || 30) * 60000)),
              restDuration: rest
            }];
          }

          timelines.forEach((slot) => {
            if (!slot.id) return;
            if (!serviceBusyWindows[slot.id]) serviceBusyWindows[slot.id] = [];
            const rest = Number(slot.restDuration || 0);
            const effectiveEnd = new Date(slot.end.getTime() + rest * 60000);
            serviceBusyWindows[slot.id].push({ start: slot.start, end: effectiveEnd });
          });

          // Track worker busy windows
          if (booked.services && Array.isArray(booked.services)) {
            timelines.forEach((slot) => {
              if (!workerBusyWindows[slot.workerId]) workerBusyWindows[slot.workerId] = [];
              const rest = Number(slot.restDuration || 0);
              workerBusyWindows[slot.workerId].push({
                start: slot.start,
                end: new Date(slot.end.getTime() + rest * 60000),
                serviceId: slot.id,
              });
            });
          } else if (booked.workerId) {
            const workerId = booked.workerId;
            if (!workerBusyWindows[workerId]) workerBusyWindows[workerId] = [];
            const rest = Number(booked.restDuration || 0);
            const bookedStart = new Date(timelines[0].start);
            const appointmentEnd = new Date(timelines[0].end);
            workerBusyWindows[workerId].push({
              start: bookedStart,
              end: new Date(appointmentEnd.getTime() + rest * 60000),
              serviceId: booked.serviceId || null,
            });
          }
        });

        const providerRef = doc(db, "users", uid);
        const providerSnap = await transaction.get(providerRef);
        const workingHours = providerSnap.data()?.workingHours || {};
        const dayName = new Date(appointmentDate).toLocaleDateString('en-US', { weekday: 'long' });
        const dayConfig = workingHours[dayName];

        const normalizedAppointmentServices = (appointmentData.services || []).map((service) => {
          const currentService = allServicesMap?.[service.id];
          const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
          return {
            ...service,
            restDuration: rest,
          };
        });

        const sequenceTimeline = normalizedAppointmentServices.length > 0
          ? getServiceTimeline(sequenceStart, normalizedAppointmentServices)
          : [{ id: appointmentData.serviceId, start: sequenceStart, end: new Date(sequenceStart.getTime() + (Number(appointmentData.duration || 30) * 60000)) }];

        if (useWorkerFilter && providerWorkers.length > 0) {
          const assignedServices = normalizedAppointmentServices.length
            ? normalizedAppointmentServices
            : [{ id: appointmentData.serviceId, workerId: appointmentData.workerId }];

          for (const svc of assignedServices) {
            if (!svc.workerId) {
              throw new Error("WORKER_REQUIRED");
            }
            const assignedWorker = providerWorkers.find((w) => w.id === svc.workerId);
            if (!assignedWorker) {
              throw new Error("ASSIGNED_WORKER_INACTIVE");
            }
            if (!assignedWorker.specializations?.includes(svc.id)) {
              throw new Error("WORKER_NOT_SPECIALIZED");
            }
            if (!assignedWorker.workingDays?.[dayName]) {
              throw new Error("WORKER_NOT_AVAILABLE_TODAY");
            }
          }
        }

        // BREAK CHECK
        if (dayConfig?.hasBreak && dayConfig.breakStart && dayConfig.breakEnd) {
          const bStart = new Date(`1970-01-01T${padTime(dayConfig.breakStart)}:00`);
          const bEnd = new Date(`1970-01-01T${padTime(dayConfig.breakEnd)}:00`);
          
          const overlapsBreak = sequenceTimeline.some(s => {
            const currentService = allServicesMap?.[s.id];
            const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
            const effectiveEnd = new Date(s.end.getTime() + rest * 60000);
            return s.start < bEnd && effectiveEnd > bStart;
          });
          
          if (overlapsBreak) {
            throw new Error("BREAK_TIME_CONFLICT");
          }
        }

        // FIXED SERVICE SLOTS CHECK
        const violatesFixedSlots = sequenceTimeline.some(s => {
          const currentService = allServicesMap?.[s.id];
          if (!currentService?.hasFixedSlots || !currentService.fixedSlots?.[dayName]) return false;
          
          const allowedSlots = currentService.fixedSlots[dayName];
          if (!allowedSlots || allowedSlots.length === 0) return false;
          
          const startTimeStr = s.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
          return !allowedSlots.includes(startTimeStr);
        });

        if (violatesFixedSlots) {
          throw new Error("SERVICE_HOURS_CONFLICT");
        }

        const occupiedDuration = normalizedAppointmentServices.length > 0
          ? calculateOccupiedDuration(normalizedAppointmentServices)
          : Number(appointmentData.duration || 30);

        // Get day capacities
        const servicesCollection = collection(db, "services");
        const servicesSnapshot = await getDocs(query(servicesCollection, where("uid", "==", uid)));
        const providerServices = servicesSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        
        const dayCapacities = {};
        providerServices.forEach(srv => {
          if (srv.capacityByDay && srv.capacityByDay[dayName] !== undefined) {
            dayCapacities[srv.id] = srv.capacityByDay[dayName];
          } else {
            dayCapacities[srv.id] = srv.capacity ?? 1;
          }
        });

        const totalEndWithRest = new Date(sequenceStart.getTime() + occupiedDuration * 60000);

        for (let t = new Date(sequenceStart); t < totalEndWithRest; t.setMinutes(t.getMinutes() + 5)) {
          const currentTime = new Date(t);
          const activeInNew = sequenceTimeline.filter((s) => {
            const currentService = allServicesMap?.[s.id];
            const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
            const effectiveEnd = new Date(s.end.getTime() + rest * 60000);
            return currentTime >= s.start && currentTime < effectiveEnd;
          });

          const newCounts = {};
          activeInNew.forEach((s) => { newCounts[s.id] = (newCounts[s.id] || 0) + 1; });

          for (const [srvId, required] of Object.entries(newCounts)) {
            const busy = serviceBusyWindows[srvId] || [];
            const existingCount = busy.filter((b) => currentTime >= b.start && currentTime < b.end).length;
            let cap = Number(dayCapacities[srvId] ?? 1);
            if (useWorkerFilter && providerWorkers.length > 0) {
              const specialists = providerWorkers.filter(
                (w) => w.specializations?.includes(srvId) && w.workingDays?.[dayName]
              ).length;
              if (specialists === 0) {
                throw new Error("NO_AVAILABLE_WORKER");
              }
              cap = Math.min(cap, specialists);
            }
            if (existingCount + required > cap) {
              throw new Error("CAPACITY_CONFLICT");
            }
          }
        }

        // ✅ WORKER CONFLICT CHECK
        const intraBookingWorkerSlots = {};
        sequenceTimeline.forEach((slot, idx) => {
          const workerId = (appointmentData.services?.[idx]?.workerId) || appointmentData.workerId;
          if (!workerId) return;

          const slotEnd = getEffectiveEnd(slot);

          // 1. Check against other bookings in DB
          const busy = workerBusyWindows[workerId] || [];
          const hasConflict = busy.some((window) => slot.start < window.end && slotEnd > window.start);
          if (hasConflict) {
            throw new Error("WORKER_CONFLICT");
          }

          // 2. Check against other services in THIS booking (Parallel conflict)
          if (!intraBookingWorkerSlots[workerId]) intraBookingWorkerSlots[workerId] = [];
          const localConflict = intraBookingWorkerSlots[workerId].some(prevSlot => {
            return slot.start < prevSlot.end && slotEnd > prevSlot.start;
          });
          if (localConflict) {
            throw new Error("WORKER_CONFLICT");
          }
          intraBookingWorkerSlots[workerId].push({ start: slot.start, end: slotEnd });
        });

        const appointmentRef = doc(appCollection);
        const publicSlotRef = publicSlotsService.getRef(appointmentRef.id);
        transaction.set(appointmentRef, finalData);
        transaction.set(publicSlotRef, buildPublicSlotData(finalData, {
          appointmentId: appointmentRef.id,
        }));

        transaction.set(lockRef, { 
          lastUpdate: nowString, 
          providerId: uid, 
          date: appointmentDate,
          version: increment(1) 
        }, { merge: true });

        return { success: true, id: appointmentRef.id };
      });

      useNotificationsStore.getState().addNotification(item);
      return result;
    } catch (err) {
      console.error("Dashboard booking error:", err);
      const friendlyMessage = buildFriendlyAppointmentError(err);
      if (friendlyMessage) {
        throw new Error(friendlyMessage);
      }
      throw err;
    }
  },

  updateAppointment: async (appointmentId, appointmentData, user, now, item, allServices = []) => {
    try {
      const uid = user?.role === "receptionist" ? user?.businessUid || null : user?.businessUid || user?.uid;
      if (!appointmentId || !uid) {
        throw new Error("APPOINTMENT_NOT_FOUND");
      }

      const appointmentRef = doc(db, "appoinetments", appointmentId);
      const existingAppointmentSnap = await getDoc(appointmentRef);
      if (!existingAppointmentSnap.exists()) {
        throw new Error("APPOINTMENT_NOT_FOUND");
      }

      const existingAppointment = {
        id: existingAppointmentSnap.id,
        ...existingAppointmentSnap.data(),
      };

      if (existingAppointment.uid !== uid) {
        throw new Error("APPOINTMENT_NOT_FOUND");
      }

      const publicSlotsCollection = collection(db, "publicBookedSlots");
      const { getServiceTimeline, calculateOccupiedDuration, getEffectiveEnd, padTime } = await import("./timeUtils");
      const appointmentTime = padTime(appointmentData.time);
      const appointmentDate = appointmentData.date;
      const previousDate = existingAppointment.date;
      const sequenceStart = new Date(`1970-01-01T${appointmentTime}:00`);

      const finalData = JSON.parse(JSON.stringify({
        ...existingAppointment,
        ...appointmentData,
        uid,
        time: appointmentTime,
        updatedAt: now,
        createdAt: existingAppointment.createdAt,
        createdAtNum: existingAppointment.createdAtNum,
        clientId: appointmentData.clientId ?? existingAppointment.clientId ?? null,
      }, (key, value) => value === undefined ? null : value));

      const appointmentQuery = query(
        publicSlotsCollection,
        where("uid", "==", uid),
        where("date", "==", appointmentDate)
      );

      const newLockRef = doc(db, "locks", `${uid}_${appointmentDate}`);
      const previousLockRef = doc(db, "locks", `${uid}_${previousDate}`);

      const providerPreSnap = await getDoc(doc(db, "users", uid));
      const useWorkerFilter = providerPreSnap.data()?.useWorkerFilter ?? false;
      let providerWorkers = [];
      if (useWorkerFilter) {
        const workersSnap = await getDocs(query(collection(db, "workers"), where("uid", "==", uid)));
        providerWorkers = workersSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((w) => w.isActive);
      }

      const result = await runTransaction(db, async (transaction) => {
        await transaction.get(newLockRef);
        if (previousDate && previousDate !== appointmentDate) {
          await transaction.get(previousLockRef);
        }

        const appointmentSnapshot = await getDocs(appointmentQuery);
        const latestSlots = appointmentSnapshot.docs
          .map((docItem) => ({ id: docItem.id, ...docItem.data() }))
          .filter((slot) => slot.id !== appointmentId);

        const serviceBusyWindows = {};
        const workerBusyWindows = {};
        const allServicesMap = Object.fromEntries(allServices.map((s) => [s.id, s]));

        latestSlots.forEach((booked) => {
          if (booked.status === "cancelled") return;
          const appStart = new Date(`1970-01-01T${padTime(booked.time)}:00`);
          let timelines = [];

          if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
            timelines = getServiceTimeline(appStart, booked.services.map((s) => {
              const currentService = allServicesMap?.[s.id];
              const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
              return {
                ...s,
                restDuration: rest
              };
            }));
          } else {
            const currentService = allServicesMap?.[booked.serviceId];
            const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
            timelines = [{
              id: booked.serviceId,
              start: new Date(appStart),
              end: new Date(appStart.getTime() + (Number(booked.duration || 30) * 60000)),
              restDuration: rest
            }];
          }

          timelines.forEach((slot) => {
            if (!slot.id) return;
            if (!serviceBusyWindows[slot.id]) serviceBusyWindows[slot.id] = [];
            const rest = Number(slot.restDuration || 0);
            const effectiveEnd = new Date(slot.end.getTime() + rest * 60000);
            serviceBusyWindows[slot.id].push({ start: slot.start, end: effectiveEnd });
          });

          if (booked.services && Array.isArray(booked.services)) {
            timelines.forEach((slot) => {
              if (!slot.workerId) return;
              if (!workerBusyWindows[slot.workerId]) workerBusyWindows[slot.workerId] = [];
              const rest = Number(slot.restDuration || 0);
              workerBusyWindows[slot.workerId].push({
                start: slot.start,
                end: new Date(slot.end.getTime() + rest * 60000),
                serviceId: slot.id,
              });
            });
          } else if (booked.workerId) {
            const workerId = booked.workerId;
            if (!workerBusyWindows[workerId]) workerBusyWindows[workerId] = [];
            const rest = Number(booked.restDuration || 0);
            const bookedStart = new Date(timelines[0].start);
            const appointmentEnd = new Date(timelines[0].end);
            workerBusyWindows[workerId].push({
              start: bookedStart,
              end: new Date(appointmentEnd.getTime() + rest * 60000),
              serviceId: booked.serviceId || null,
            });
          }
        });

        const providerRef = doc(db, "users", uid);
        const providerSnap = await transaction.get(providerRef);
        const workingHours = providerSnap.data()?.workingHours || {};
        const dayName = new Date(appointmentDate).toLocaleDateString("en-US", { weekday: "long" });
        const dayConfig = workingHours[dayName];

        const normalizedAppointmentServices = (appointmentData.services || []).map((service) => {
          const currentService = allServicesMap?.[service.id];
          const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
          return {
            ...service,
            restDuration: rest,
          };
        });

        const sequenceTimeline = normalizedAppointmentServices.length > 0
          ? getServiceTimeline(sequenceStart, normalizedAppointmentServices)
          : [{
            id: appointmentData.serviceId,
            start: sequenceStart,
            end: new Date(sequenceStart.getTime() + (Number(appointmentData.duration || 30) * 60000))
          }];

        if (useWorkerFilter && providerWorkers.length > 0) {
          const assignedServices = normalizedAppointmentServices.length
            ? normalizedAppointmentServices
            : [{ id: appointmentData.serviceId, workerId: appointmentData.workerId }];

          for (const svc of assignedServices) {
            if (!svc.workerId) {
              throw new Error("WORKER_REQUIRED");
            }
            const assignedWorker = providerWorkers.find((w) => w.id === svc.workerId);
            if (!assignedWorker) {
              throw new Error("ASSIGNED_WORKER_INACTIVE");
            }
            if (!assignedWorker.specializations?.includes(svc.id)) {
              throw new Error("WORKER_NOT_SPECIALIZED");
            }
            if (!assignedWorker.workingDays?.[dayName]) {
              throw new Error("WORKER_NOT_AVAILABLE_TODAY");
            }
          }
        }

        if (dayConfig?.hasBreak && dayConfig.breakStart && dayConfig.breakEnd) {
          const bStart = new Date(`1970-01-01T${padTime(dayConfig.breakStart)}:00`);
          const bEnd = new Date(`1970-01-01T${padTime(dayConfig.breakEnd)}:00`);

          const overlapsBreak = sequenceTimeline.some((s) => {
            const currentService = allServicesMap?.[s.id];
            const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
            const effectiveEnd = new Date(s.end.getTime() + rest * 60000);
            return s.start < bEnd && effectiveEnd > bStart;
          });

          if (overlapsBreak) {
            throw new Error("BREAK_TIME_CONFLICT");
          }
        }

        const violatesFixedSlots = sequenceTimeline.some((s) => {
          const currentService = allServicesMap?.[s.id];
          if (!currentService?.hasFixedSlots || !currentService.fixedSlots?.[dayName]) return false;

          const allowedSlots = currentService.fixedSlots[dayName];
          if (!allowedSlots || allowedSlots.length === 0) return false;

          const startTimeStr = s.start.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
          return !allowedSlots.includes(startTimeStr);
        });

        if (violatesFixedSlots) {
          throw new Error("SERVICE_HOURS_CONFLICT");
        }

        const occupiedDuration = normalizedAppointmentServices.length > 0
          ? calculateOccupiedDuration(normalizedAppointmentServices)
          : Number(appointmentData.duration || 30);

        const servicesCollection = collection(db, "services");
        const servicesSnapshot = await getDocs(query(servicesCollection, where("uid", "==", uid)));
        const providerServices = servicesSnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

        const dayCapacities = {};
        providerServices.forEach((srv) => {
          if (srv.capacityByDay && srv.capacityByDay[dayName] !== undefined) {
            dayCapacities[srv.id] = srv.capacityByDay[dayName];
          } else {
            dayCapacities[srv.id] = srv.capacity ?? 1;
          }
        });

        const totalEndWithRest = new Date(sequenceStart.getTime() + occupiedDuration * 60000);

        for (let t = new Date(sequenceStart); t < totalEndWithRest; t.setMinutes(t.getMinutes() + 5)) {
          const currentTime = new Date(t);
          const activeInNew = sequenceTimeline.filter((s) => {
            const currentService = allServicesMap?.[s.id];
            const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
            const effectiveEnd = new Date(s.end.getTime() + rest * 60000);
            return currentTime >= s.start && currentTime < effectiveEnd;
          });

          const newCounts = {};
          activeInNew.forEach((s) => { newCounts[s.id] = (newCounts[s.id] || 0) + 1; });

          for (const [srvId, required] of Object.entries(newCounts)) {
            const busy = serviceBusyWindows[srvId] || [];
            const existingCount = busy.filter((b) => currentTime >= b.start && currentTime < b.end).length;
            let cap = Number(dayCapacities[srvId] ?? 1);
            if (useWorkerFilter && providerWorkers.length > 0) {
              const specialists = providerWorkers.filter(
                (w) => w.specializations?.includes(srvId) && w.workingDays?.[dayName]
              ).length;
              if (specialists === 0) {
                throw new Error("NO_AVAILABLE_WORKER");
              }
              cap = Math.min(cap, specialists);
            }
            if (existingCount + required > cap) {
              throw new Error("CAPACITY_CONFLICT");
            }
          }
        }

        const intraBookingWorkerSlots = {};
        sequenceTimeline.forEach((slot, idx) => {
          const workerId = (appointmentData.services?.[idx]?.workerId) || appointmentData.workerId;
          if (!workerId) return;

          const slotEnd = getEffectiveEnd(slot);

          const busy = workerBusyWindows[workerId] || [];
          const hasConflict = busy.some((window) => slot.start < window.end && slotEnd > window.start);
          if (hasConflict) {
            throw new Error("WORKER_CONFLICT");
          }

          if (!intraBookingWorkerSlots[workerId]) intraBookingWorkerSlots[workerId] = [];
          const localConflict = intraBookingWorkerSlots[workerId].some((prevSlot) => {
            return slot.start < prevSlot.end && slotEnd > prevSlot.start;
          });
          if (localConflict) {
            throw new Error("WORKER_CONFLICT");
          }
          intraBookingWorkerSlots[workerId].push({ start: slot.start, end: slotEnd });
        });

        const publicSlotRef = publicSlotsService.getRef(appointmentId);
        transaction.update(appointmentRef, finalData);
        transaction.set(publicSlotRef, buildPublicSlotData(finalData, {
          appointmentId,
        }), { merge: true });

        transaction.set(newLockRef, {
          lastUpdate: now,
          providerId: uid,
          date: appointmentDate,
          version: increment(1)
        }, { merge: true });

        if (previousDate && previousDate !== appointmentDate) {
          transaction.set(previousLockRef, {
            lastUpdate: now,
            providerId: uid,
            date: previousDate,
            version: increment(1)
          }, { merge: true });
        }

        return {
          success: true,
          id: appointmentId,
          data: finalData,
          previous: existingAppointment,
        };
      });

      const { clientsService } = await import("./clientsService");
      const clientSync = await clientsService.syncClientAfterAppointmentEdit(
        existingAppointment,
        result.data,
        user,
        now
      );

      if (clientSync?.clientId && clientSync.clientId !== result.data.clientId) {
        await updateDoc(appointmentRef, { clientId: clientSync.clientId });
        result.data.clientId = clientSync.clientId;
      }

      useNotificationsStore.getState().addNotification(item);
      return result;
    } catch (err) {
      console.error("Dashboard update error:", err);
      const friendlyMessage = buildFriendlyAppointmentError(err);
      if (friendlyMessage) {
        throw new Error(friendlyMessage);
      }
      throw err;
    }
  },

  confirmAppointment: async (itemId, item) => {
    const docref = doc(db, "appoinetments", itemId);
    const snap = await getDoc(docref);
    const data = snap.data();
    
    await updateDoc(docref, { status: "confirmed" });
    await publicSlotsService.updateStatus(itemId, "confirmed");

    // Sync status to client document so public loyalty can count confirmed visits
    if (data?.number) {
      const { clientsService } = await import("./clientsService");
      const clientId =
        data.clientId || (data.uid ? await clientsService.findClientByPhone(data.uid, data.number) : null);

      if (clientId) {
        const clientRef = doc(db, "clients", clientId);
        const clientSnap = await getDoc(clientRef);
        if (clientSnap.exists()) {
          const clientData = clientSnap.data();
          const targetCore = clientsService.getPhoneCore(data.number);
          let matched = false;
          const updatedApps = (clientData.appointments || []).map((app) => {
            const matches =
              (app.id && app.id === itemId) ||
              (app.createdAt && data.createdAt && app.createdAt === data.createdAt) ||
              (app.date === data.date &&
                app.time === data.time &&
                clientsService.getPhoneCore(app.number) === targetCore);
            if (matches) {
              matched = true;
              return { ...app, status: "confirmed", id: itemId };
            }
            return app;
          });

          if (!matched) {
            updatedApps.push({
              id: itemId,
              date: data.date,
              time: data.time,
              number: data.number,
              name: data.name,
              price: data.price,
              status: "confirmed",
              createdAt: data.createdAt,
            });
          }

          await updateDoc(clientRef, { appointments: updatedApps });
        }
      }
    }
    
    useNotificationsStore.getState().addNotification(item);
  },

  cancelAppointment: async (itemId, item) => {
    const docref = doc(db, "appoinetments", itemId);
    const snap = await getDoc(docref);
    const data = snap.data();

    await updateDoc(docref, { status: "cancelled" });
    await publicSlotsService.updateStatus(itemId, "cancelled");

    // Sync status to client document if exists
    if (data?.clientId) {
      const clientRef = doc(db, "clients", data.clientId);
      const clientSnap = await getDoc(clientRef);
      if (clientSnap.exists()) {
        const clientData = clientSnap.data();
        const updatedApps = (clientData.appointments || []).map(app => 
          (app.id === itemId || app.createdAt === data.createdAt) ? { ...app, status: "cancelled" } : app
        );
        await updateDoc(clientRef, { appointments: updatedApps });
      }
    }

    useNotificationsStore.getState().addNotification(item);
  },

  deleteAppointment: async (docId) => {
    try {
      const myCollection = collection(db, "appoinetments");
      const docRef = doc(myCollection, docId);
      await deleteDoc(docRef);
      await publicSlotsService.deleteSlot(docId);
    } catch {
      // Delete error handled silently
    }
  },

  fetchMoreAppointments: async (uid, lastDoc) => {
    const { getDocs, startAfter } = await import("firebase/firestore");
    const myCollection = collection(db, "appoinetments");
    const q = query(
      myCollection,
      where("uid", "==", uid),
      orderBy("createdAt", "desc"),
      startAfter(lastDoc),
      limit(50)
    );
    const snapshot = await getDocs(q);
    return snapshot;
  },

  fetchAllData: (uid, onData) => {
    const myCollection = collection(db, "appoinetments");
    // Simplified query to avoid index requirements
    const q = query(
      myCollection,
      where("uid", "==", uid),
      orderBy("createdAt", "desc")
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...d.data(),
        }))
        .filter(d => d.status !== "deleted"); // Client-side filter to avoid composite index
      onData(data);
    });
    return unsubscribe;
  }
};
