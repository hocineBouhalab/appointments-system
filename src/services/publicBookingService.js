import { db } from "../firebase";
import { collection, query, where, getDocs, limit, doc, runTransaction, increment } from "firebase/firestore";
import useUiStore from "../store/uiStore";
import { buildPublicSlotData, publicSlotsService } from "./publicSlotsService";

export const publicBookingService = {
  getWorkerBusyWindows: (booked, padTime, getServiceTimeline, allServicesMap = {}) => {
    if (!booked?.time) return {};

    const workerBusyWindows = {};
    const bookedStart = new Date(`1970-01-01T${padTime(booked.time)}:00`);

    if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
      const timelines = getServiceTimeline(bookedStart, booked.services);
      let hasPerServiceWorker = false;

      timelines.forEach((slot) => {
        if (!slot.workerId) return;
        hasPerServiceWorker = true;
        if (!workerBusyWindows[slot.workerId]) workerBusyWindows[slot.workerId] = [];
        const currentService = allServicesMap?.[slot.id];
        const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
        workerBusyWindows[slot.workerId].push({
          start: slot.start,
          end: new Date(slot.end.getTime() + rest * 60000),
          serviceId: slot.id,
        });
      });

      if (hasPerServiceWorker) {
        return workerBusyWindows;
      }

      const appointmentEnd = timelines.reduce(
        (maxEnd, slot) => (slot.end > maxEnd ? slot.end : maxEnd),
        timelines[0]?.end || bookedStart
      );
      const fallbackWorkerIds = Array.from(new Set(booked.workerIds || [])).filter(Boolean);
      fallbackWorkerIds.forEach((workerId) => {
        if (!workerBusyWindows[workerId]) workerBusyWindows[workerId] = [];
        const currentService = allServicesMap?.[booked.serviceId];
        const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
        workerBusyWindows[workerId].push({
          start: bookedStart,
          end: new Date(appointmentEnd.getTime() + rest * 60000),
          serviceId: booked.serviceId || null,
        });
      });

      return workerBusyWindows;
    }

    const appointmentEnd = new Date(bookedStart.getTime() + (Number(booked.duration || 30) * 60000));
    const fallbackWorkerIds = Array.from(
      new Set([...(booked.workerIds || []), booked.workerId].filter(Boolean))
    );
    fallbackWorkerIds.forEach((workerId) => {
      if (!workerBusyWindows[workerId]) workerBusyWindows[workerId] = [];
      const currentService = allServicesMap?.[booked.serviceId];
      const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
      workerBusyWindows[workerId].push({
        start: bookedStart,
        end: new Date(appointmentEnd.getTime() + rest * 60000),
        serviceId: booked.serviceId || null,
      });
    });

    return workerBusyWindows;
  },

  // Fetch the business owner's profile info (name, etc.)
  fetchProviderInfo: async (uid) => {
    try {
      if (!uid) throw new Error("No UID provided in URL");

      // 1. Try direct document fetch (preferred)
      const { doc, getDoc } = await import("firebase/firestore");
      const userDocRef = doc(db, "users", uid);
      const userDoc = await getDoc(userDocRef);

      let userData = null;

      if (userDoc.exists()) {
        userData = userDoc.data();
      } else {
        // 2. Fallback to query if doc ID is not UID
        const q = query(collection(db, "users"), where("uid", "==", uid));
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          userData = snapshot.docs[0].data();
        }
      }

      if (!userData) {
        console.error("Provider not found in Firestore for UID:", uid);
        return null;
      }

      return {
        displayName: userData.displayName || "Business Name",
        currency: userData.currency || "USD",
        workingHours: userData.workingHours || {},
        holidays: userData.holidays || [],
        slotInterval: userData.slotInterval || 30,
        capacity: userData.capacity ?? 1,
        useFixedInterval: userData.useFixedInterval ?? true,
        useWorkerFilter: userData.useWorkerFilter ?? false,
        photoURL: userData.photoURL || "",
        socialMedia: userData.socialMedia || null,
        loyaltyProgram: userData.loyaltyProgram || { enabled: false, tiers: [] }
      };
    } catch (err) {
      console.error("Critical error in fetchProviderInfo:", err);
      useUiStore.getState().showToast("Failed to load provider information.", "error");
      throw err; // Throwing so the store can catch the specific message
    }
  },

  checkClientLoyalty: async (uid, phoneNumber) => {
    try {
      if (!uid || !phoneNumber) return 0;
      
      const { clientsService } = await import("./clientsService");
      const targetCore = clientsService.getPhoneCore(phoneNumber);
      const clientId = await clientsService.findClientByPhone(uid, phoneNumber);
      
      const uniqueIds = new Set();

      // 1. Fetch ALL appointments for this provider to filter manually (avoid Index errors)
      const q = query(
        collection(db, "appoinetments"),
        where("uid", "==", uid)
      );
      
      const snapshot = await getDocs(q);
      snapshot.forEach(doc => {
        const data = doc.data();
        // Only confirmed appointments count for loyalty
        if (data.status !== "confirmed") return;

        const appClientId = data.clientId;
        const appNumber = data.number;

        if ((clientId && appClientId === clientId) || 
            (appNumber && clientsService.getPhoneCore(appNumber) === targetCore)) {
          uniqueIds.add(doc.id);
        }
      });

      // 2. Also check the client document's internal appointments array if identified
      if (clientId) {
        const { getDoc, doc } = await import("firebase/firestore");
        const clientDoc = await getDoc(doc(db, "clients", clientId));
        if (clientDoc.exists()) {
          const clientData = clientDoc.data();
          (clientData.appointments || []).forEach(app => {
            if (app.status === 'confirmed') {
              uniqueIds.add(app.id || app.createdAt || Math.random().toString());
            }
          });
        }
      }

      return uniqueIds.size;
    } catch (err) {
      console.error("Failed to check client loyalty:", err);
      return 0;
    }
  },

  // Fetch only active services for this provider
  fetchProviderServices: async (uid) => {
    try {
      const myCollection = collection(db, "services");
      const q = query(
        myCollection,
        where("uid", "==", uid),
        where("isActive", "==", true)
      );

      const snapshot = await getDocs(q);
      const services = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      services.sort((a, b) => (a.order || 0) - (b.order || 0));
      return services;
    } catch (err) {
      console.error("Failed to fetch public services:", err);
      useUiStore.getState().showToast("Failed to load services.", "error");
      return [];
    }
  },

  fetchBookedSlots: async (uid, date) => {
    try {
      const appCollection = collection(db, "publicBookedSlots");
      const q = query(
        appCollection,
        where("uid", "==", uid),
        where("date", "==", date),
        limit(100)
      );

      const snapshot = await getDocs(q);
      const bookedSlots = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.status === "pending" || data.status === "confirmed") {
          if (data.time) bookedSlots.push({
            id: doc.id,
            time: data.time,
            duration: data.duration || 30,
            serviceId: data.serviceId,
            services: data.services || [], // IMPORTANT: Include services array for multi-service logic
            workerIds: data.workerIds || [] // Workers assigned to this appointment
          });
        }
      });

      return bookedSlots;
    } catch (err) {
      console.error("Failed to fetch booked slots:", err);
      useUiStore.getState().showToast("Failed to load available slots.", "error");
      return [];
    }
  },

  // Fetch active workers for a specific provider (public booking page)
  fetchPublicWorkers: async (uid) => {
    try {
      const myCollection = collection(db, "workers");
      const q = query(
        myCollection,
        where("uid", "==", uid),
        where("isActive", "==", true)
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
    } catch (err) {
      console.error("Failed to fetch public workers:", err);
      return [];
    }
  },

  // Submit a new appointment with Write-then-Verify strategy to prevent race conditions
  createAppointment: async (appointmentData, uid, dayCapacities = {}, workers = [], allServices = []) => {
    try {
      if (!appointmentData || !appointmentData.date || !appointmentData.time || !appointmentData.name || !appointmentData.number) {
        return { success: false, message: "تفاصيل الحجز غير كاملة. الرجاء إعادة المحاولة." };
      }

      const appCollection = collection(db, "appoinetments");
      const publicSlotsCollection = collection(db, "publicBookedSlots");
      const now = new Date();
      const nowString = now.toISOString();

      const { getServiceTimeline, calculateTotalDuration, padTime } = await import("./timeUtils");
      const appointmentTime = padTime(appointmentData.time);
      const appointmentDate = appointmentData.date;
      const sequenceStart = new Date(`1970-01-01T${appointmentTime}:00`);

      const finalData = JSON.parse(JSON.stringify({
        ...appointmentData,
        uid,
        status: "pending",
        source: "public_booking",
        time: appointmentTime,
        createdAt: nowString,
        createdAtNum: Date.now(),
      }, (key, value) => value === undefined ? null : value));

      const appointmentQuery = query(
        publicSlotsCollection,
        where("uid", "==", uid),
        where("date", "==", appointmentDate),
        limit(100)
      );

      const lockId = `${uid}_${appointmentDate}`;
      const lockRef = doc(db, "locks", lockId);

      const result = await runTransaction(db, async (transaction) => {
        // ✅ CRITICAL: Lock this provider and date to serialize bookings
        await transaction.get(lockRef);

        // ✅ READ FRESH DATA INSIDE TRANSACTION
        const appointmentSnapshot = await getDocs(appointmentQuery);
        const latestSlots = appointmentSnapshot.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() }));

        const providerRef = doc(db, "users", uid);
        const providerSnap = await transaction.get(providerRef);
        const workingHours = providerSnap.data()?.workingHours || {};
        const dayName = new Date(appointmentDate).toLocaleDateString('en-US', { weekday: 'long' });
        const dayConfig = workingHours[dayName];

        const serviceBusyWindows = {};
        const workerBusyWindows = {};
        if (workers.length > 0) workers.forEach((w) => { workerBusyWindows[w.id] = []; });
        
        const allServicesMap = Object.fromEntries(allServices.map(s => [s.id, s]));

        const sequenceTimeline = appointmentData.services && appointmentData.services.length > 0
          ? getServiceTimeline(sequenceStart, appointmentData.services)
          : [{ id: appointmentData.serviceId, start: sequenceStart, end: new Date(sequenceStart.getTime() + (Number(appointmentData.duration || 30) * 60000)) }];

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


        latestSlots.forEach((booked) => {
          if (booked.status === "cancelled") return;
          const appStart = new Date(`1970-01-01T${padTime(booked.time)}:00`);
          let timelines = [];

          if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
            timelines = getServiceTimeline(appStart, booked.services.map(s => {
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
              workerId: booked.workerId,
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

          const bookedWorkerWindows = publicBookingService.getWorkerBusyWindows(
            booked,
            padTime,
            getServiceTimeline,
            allServicesMap
          );
          Object.entries(bookedWorkerWindows).forEach(([workerId, windows]) => {
            if (!workerBusyWindows[workerId]) workerBusyWindows[workerId] = [];
            workerBusyWindows[workerId].push(...windows);
          });
        });

        const totalDuration = appointmentData.services && appointmentData.services.length > 0
          ? calculateTotalDuration(appointmentData.services)
          : Number(appointmentData.duration || 30);
        const totalEnd = new Date(sequenceStart.getTime() + (totalDuration * 60000));
        const maxRest = (appointmentData.services || []).reduce((max, s) => {
          const currentService = allServicesMap?.[s.id];
          const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
          return rest > max ? rest : max;
        }, 0);
        const totalEndWithRest = new Date(totalEnd.getTime() + maxRest * 60000);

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
            const cap = Number(dayCapacities[srvId]);
            if (existingCount + required > cap) {
              throw new Error("CAPACITY_CONFLICT");
            }
          }

        }

        // ✅ IF WORKER FILTER ENABLED: Validate that assigned workers can handle the services
        const useWorkerFilter = providerSnap.data()?.useWorkerFilter ?? false;
        if (useWorkerFilter && workers.length > 0) {
          // For each service, check if the assigned worker (if any) is available and specialized
          const assignedWorkers = appointmentData.services 
            ? appointmentData.services.map(s => ({ serviceId: s.id, workerId: s.workerId }))
            : [{ serviceId: appointmentData.serviceId, workerId: appointmentData.workerId }];

          for (const { serviceId, workerId } of assignedWorkers) {
            if (!workerId) {
              // No specific worker assigned → must have at least one available specialist
              const availableSpecialists = workers.filter(w => 
                w.isActive &&
                w.specializations?.includes(serviceId) &&
                w.workingDays?.[dayName]
              );

              // Check if any specialist is free during this appointment
              const serviceSlotInTimeline = sequenceTimeline.find(s => s.id === serviceId);
              if (serviceSlotInTimeline) {
                const hasFreeSpecialist = availableSpecialists.some(specialist => {
                  const isBusy = latestSlots.some(booked => {
                    if (booked.status === 'cancelled') return false;
                    const bookedWorkerIds = [
                      ...(booked.workerIds || []),
                      booked.workerId,
                      ...(Array.isArray(booked.services) ? booked.services.map((s) => s.workerId) : []),
                    ].filter(Boolean);
                    if (bookedWorkerIds.length === 0) return false;
                    if (bookedWorkerIds.includes(specialist.id)) {
                      const bookedStart = new Date(`1970-01-01T${padTime(booked.time)}:00`);
                      const bookedEnd = new Date(bookedStart.getTime() + (Number(booked.duration || 30) * 60000));
                      return serviceSlotInTimeline.start < bookedEnd && serviceSlotInTimeline.end > bookedStart;
                    }
                    return false;
                  });
                  return !isBusy;
                });

                if (!hasFreeSpecialist) {
                  throw new Error("NO_AVAILABLE_WORKER");
                }
              }
            } else {
              // Specific worker assigned → check if available
              const assignedWorker = workers.find(w => w.id === workerId);
              if (!assignedWorker || !assignedWorker.isActive) {
                throw new Error("ASSIGNED_WORKER_INACTIVE");
              }
              if (!assignedWorker.specializations?.includes(serviceId)) {
                throw new Error("WORKER_NOT_SPECIALIZED");
              }
              if (!assignedWorker.workingDays?.[dayName]) {
                throw new Error("WORKER_NOT_AVAILABLE_TODAY");
              }
            }
          }
        }

        const intraBookingWorkerSlots = {};
        sequenceTimeline.forEach((slot) => {
          if (!slot.workerId) return;
          
          // 1. Check against other bookings in DB
          const busy = workerBusyWindows[slot.workerId] || [];
          const hasConflict = busy.some((window) => slot.start < window.end && slot.end > window.start);
          if (hasConflict) {
            throw new Error("WORKER_CONFLICT");
          }

          // 2. Check against other services in THIS booking (Parallel conflict)
          if (!intraBookingWorkerSlots[slot.workerId]) intraBookingWorkerSlots[slot.workerId] = [];
          const localConflict = intraBookingWorkerSlots[slot.workerId].some(prevSlot => {
            return slot.start < prevSlot.end && slot.end > prevSlot.start;
          });
          if (localConflict) {
            throw new Error("WORKER_CONFLICT");
          }
          intraBookingWorkerSlots[slot.workerId].push(slot);
        });

        const appointmentRef = doc(appCollection);
        const publicSlotRef = publicSlotsService.getRef(appointmentRef.id);
        transaction.set(appointmentRef, finalData);
        transaction.set(publicSlotRef, buildPublicSlotData(finalData, {
          appointmentId: appointmentRef.id,
        }));

        // ✅ Update lock to trigger conflict for concurrent transactions
        transaction.set(lockRef, { 
          lastBookingAt: nowString, 
          providerId: uid, 
          date: appointmentDate,
          version: increment(1) 
        }, { merge: true });

        return { success: true, id: appointmentRef.id };
      });

      return result;
    } catch (err) {
      console.error("Booking error:", err);

      if (err.message === "CAPACITY_CONFLICT") {
        return { success: false, message: "عذراً، هذا الوقت تم حجزه للتو. يرجى اختيار وقت آخر." };
      }
      if (err.message === "WORKER_CONFLICT") {
        return { success: false, message: "عذراً، الموظفة المختارة تم حجزها للتو من قبل شخص آخر. يرجى اختيار موظفة أخرى أو وقت آخر." };
      }

      return { success: false, message: "حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى." };
    }
  }
};
