export const parseLocalDate = (dateVal) => {
  if (!dateVal) return getServerNow();
  if (dateVal instanceof Date) return new Date(dateVal);
  if (typeof dateVal === 'string') {
    if (dateVal.includes('-')) {
      const parts = dateVal.split('T')[0].split('-').map(Number);
      if (parts.length === 3) {
        return new Date(parts[0], parts[1] - 1, parts[2]);
      }
    }
    return new Date(dateVal);
  }
  return new Date(dateVal);
};

import { getServerNow } from './serverTimeService';

/**
 * Generates available time slots based on business hours, holidays, existing appointments,
 * capacity, service duration, and interval settings.
 * 
 * @param {Date} date - The selected date for booking.
 * @param {Object} workingHours - User's working hours object from Firestore.
 * @param {Array} holidays - List of holiday date strings (YYYY-MM-DD).
 * @param {Array} appointments - Existing appointments for that specific date with duration.
 * @param {number} fixedInterval - Difference between slots in minutes if fixed interval is enabled.
 * @param {number} serviceDuration - Duration of the service being booked.
 * @param {number} capacity - Max number of concurrent bookings allowed.
 * @param {boolean} useFixedInterval - Whether to use fixed interval or service-based slots.
 * @returns {Array} - List of available time strings (HH:mm).
 */
export const getAvailableSlots = (
  date,
  workingHours,
  holidays,
  appointments = [],
  fixedInterval = 30,
  serviceDuration = 30,
  capacity = 1,
  useFixedInterval = true
) => {
  if (!date || !workingHours) return [];

  // Clone date and reset time to zero to avoid local day shifts or previous time residues
  const d = parseLocalDate(date);
  d.setHours(0, 0, 0, 0);

  const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
  const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // 1. Check if it's a holiday
  if (holidays?.includes(dateStr)) return [];

  // 2. Check if the day is closed
  const dayConfig = workingHours[dayName];
  if (!dayConfig || dayConfig.isClosed) return [];

  const [startHour, startMin] = dayConfig.start.split(':').map(Number);
  const [endHour, endMin] = dayConfig.end.split(':').map(Number);

  const startTime = new Date(d);
  startTime.setHours(startHour, startMin, 0, 0);

  const endTime = new Date(d);
  endTime.setHours(endHour, endMin, 0, 0);

  // If end time is "00:00" (midnight) or before start time (overnight shift), push to next day
  if ((endHour === 0 && endMin === 0) || endTime <= startTime) {
    endTime.setDate(endTime.getDate() + 1);
  }

  // 3. Helper to count concurrent bookings at a given time
  const countConcurrent = (targetTime) => {
    const target = new Date(d);
    const [h, m] = targetTime.split(':').map(Number);
    target.setHours(h, m, 0, 0);
    if (target < startTime) target.setDate(target.getDate() + 1);

    return appointments.filter(app => {
      if (app.status === 'cancelled') return false;
      const appStart = new Date(d);
      const [ah, am] = app.time.split(':').map(Number);
      appStart.setHours(ah, am, 0, 0);
      if (appStart < startTime) appStart.setDate(appStart.getDate() + 1);

      const appEnd = new Date(appStart);
      const rest = Number(app.restDuration || 0);
      appEnd.setMinutes(appEnd.getMinutes() + (app.duration || fixedInterval) + rest);

      return target >= appStart && target < appEnd;
    }).length;
  };

  // 4. Helper to check if a full service duration fits
  const canFitService = (slotTime, duration) => {
    const slotStart = new Date(d);
    const [sh, sm] = slotTime.split(':').map(Number);
    slotStart.setHours(sh, sm, 0, 0);
    if (slotStart < startTime) slotStart.setDate(slotStart.getDate() + 1);

    const slotEnd = new Date(slotStart);
    slotEnd.setMinutes(slotEnd.getMinutes() + duration);

    // Cannot exceed business hours
    if (slotEnd > endTime) return false;

    // Check capacity for every minute of the service duration (checking in 5-min steps for efficiency)
    for (let t = new Date(slotStart); t < slotEnd; t.setMinutes(t.getMinutes() + 5)) {
      const timeStr = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
      if (countConcurrent(timeStr) >= capacity) return false;
    }

    return true;
  };

  const slots = [];
  let current = new Date(startTime);
  const now = getServerNow();
  const step = useFixedInterval ? fixedInterval : 5; // Smaller steps for dynamic slots

  while (current < endTime) {
    if (current > now) {
      const timeStr = `${String(current.getHours()).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;

      if (canFitService(timeStr, serviceDuration)) {
        slots.push(timeStr);
      }
    }
    current.setMinutes(current.getMinutes() + step);
  }

  return slots;
};
/**
 * Calculates the total actual duration of a visit with multiple services.
 */
/**
 * Calculates the total duration of a visit, respecting the sequence and parallel rules.
 * Consecutive parallel services overlap; sequential ones add up.
 */
export const calculateTotalDuration = (services = []) => {
  if (!services || services.length === 0) return 0;

  const isParallel = (s) => s.allowParallel === true || String(s.allowParallel) === 'true';
  let total = 0;
  let i = 0;

  while (i < services.length) {
    if (isParallel(services[i])) {
      // Find consecutive parallel group
      let maxGroupDuration = 0;
      let count = 0;
      while (i < services.length && isParallel(services[i])) {
        maxGroupDuration = Math.max(maxGroupDuration, parseInt(services[i].duration) || 30);
        i++;
        count++;
      }
      // If the group only has one service, it's treated as sequential (adds up)
      // Actually, the user rule said "if both have parallel, take larger... if only one, we add"
      if (count === 1) {
        total += maxGroupDuration;
      } else {
        total += maxGroupDuration;
      }
    } else {
      total += parseInt(services[i].duration) || 30;
      i++;
    }
  }
  return total;
};

const getRestDuration = (service = {}) => Number(service?.restDuration || 0);

export const getEffectiveEnd = (slot) => (
  new Date(slot.end.getTime() + getRestDuration(slot) * 60000)
);

export const calculateOccupiedDuration = (services = []) => {
  const timeline = getServiceTimeline(new Date("1970-01-01T00:00:00"), services);
  if (!timeline.length) return 0;

  const sequenceStart = timeline[0].start;
  const sequenceEnd = timeline.reduce((maxEnd, slot) => {
    const effectiveEnd = getEffectiveEnd(slot);
    return effectiveEnd > maxEnd ? effectiveEnd : maxEnd;
  }, sequenceStart);

  return Math.round((sequenceEnd.getTime() - sequenceStart.getTime()) / 60000);
};

/**
 * Generates a detailed timeline for each service in a visit, respecting sequence.
 */
export const getServiceTimeline = (startTime, services = []) => {
  if (!startTime || !services || services.length === 0) return [];

  const isParallel = (s) => s.allowParallel === true || String(s.allowParallel) === 'true';
  const timeline = [];
  let currentTime = new Date(startTime);
  let i = 0;

  while (i < services.length) {
    if (isParallel(services[i])) {
      // Look ahead to see if there's a parallel group (more than one consecutive parallel)
      let next = i + 1;
      while (next < services.length && isParallel(services[next])) {
        next++;
      }

      const groupSize = next - i;
      if (groupSize > 1) {
        // Parallel Group: All start at same currentTime
        let maxOccupiedDuration = 0;
        for (let j = i; j < next; j++) {
          const dur = parseInt(services[j].duration) || 30;
          const rest = getRestDuration(services[j]);
          maxOccupiedDuration = Math.max(maxOccupiedDuration, dur + rest);
          timeline.push({
            ...services[j],
            start: new Date(currentTime),
            end: new Date(currentTime.getTime() + dur * 60000)
          });
        }
        currentTime = new Date(currentTime.getTime() + maxOccupiedDuration * 60000);
        i = next;
      } else {
        // Single Parallel: Treat as sequential
        const dur = parseInt(services[i].duration) || 30;
        const rest = getRestDuration(services[i]);
        timeline.push({
          ...services[i],
          start: new Date(currentTime),
          end: new Date(currentTime.getTime() + dur * 60000)
        });
        currentTime = new Date(currentTime.getTime() + (dur + rest) * 60000);
        i++;
      }
    } else {
      // Sequential Service
      const dur = parseInt(services[i].duration) || 30;
      const rest = getRestDuration(services[i]);
      timeline.push({
        ...services[i],
        start: new Date(currentTime),
        end: new Date(currentTime.getTime() + dur * 60000)
      });
      currentTime = new Date(currentTime.getTime() + (dur + rest) * 60000);
      i++;
    }
  }

  return timeline;
};

const timeRangesOverlap = (startA, endA, startB, endB) => (
  startA < endB && endA > startB
);

const addWorkerBusyWindow = (workerBusyWindows, workerId, start, end) => {
  if (!workerId) return;
  if (!workerBusyWindows[workerId]) workerBusyWindows[workerId] = [];
  workerBusyWindows[workerId].push({ start, end });
};

export const getWorkerBusyWindowsForAppointments = (
  allAppointments = [],
  allServicesMap = {},
  shiftStartTimeStr = null
) => {
  const baseDateStr = "1970-01-01";
  const workerBusyWindows = {};

  let shiftStartTime = null;
  if (shiftStartTimeStr) {
    shiftStartTime = new Date(`${baseDateStr}T${padTime(shiftStartTimeStr)}:00`);
  }

  allAppointments.forEach((booked) => {
    if (booked.status === "cancelled") return;

    const bookedStart = new Date(`${baseDateStr}T${padTime(booked.time)}:00`);
    if (shiftStartTime && bookedStart < shiftStartTime) {
      bookedStart.setDate(bookedStart.getDate() + 1);
    }

    if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
      const bookedServices = booked.services.map((service) => {
        const currentService = allServicesMap?.[service.id];
        const rest = currentService?.hasRest
          ? Number(currentService.restDuration || 0)
          : 0;
        return {
          ...service,
          restDuration: rest,
        };
      });

      const timelines = getServiceTimeline(bookedStart, bookedServices);
      let hasPerServiceWorker = false;

      timelines.forEach((slot) => {
        if (!slot.workerId) return;
        hasPerServiceWorker = true;
        addWorkerBusyWindow(
          workerBusyWindows,
          slot.workerId,
          slot.start,
          getEffectiveEnd(slot)
        );
      });

      if (!hasPerServiceWorker) {
        const fallbackEnd = timelines.reduce((maxEnd, slot) => {
          const effectiveEnd = getEffectiveEnd(slot);
          return effectiveEnd > maxEnd ? effectiveEnd : maxEnd;
        }, bookedStart);

        [...new Set([...(booked.workerIds || []), booked.workerId].filter(Boolean))].forEach(
          (workerId) => addWorkerBusyWindow(workerBusyWindows, workerId, bookedStart, fallbackEnd)
        );
      }

      return;
    }

    const currentService = allServicesMap?.[booked.serviceId];
    const rest = currentService?.hasRest
      ? Number(currentService.restDuration || 0)
      : 0;
    const bookedEnd = new Date(
      bookedStart.getTime() + (Number(booked.duration || 30) * 60000) + rest * 60000
    );

    [...new Set([...(booked.workerIds || []), booked.workerId].filter(Boolean))].forEach(
      (workerId) => addWorkerBusyWindow(workerBusyWindows, workerId, bookedStart, bookedEnd)
    );
  });

  return workerBusyWindows;
};

const getWorkerCandidatesForSlot = ({
  serviceSlot,
  workers = [],
  dayName,
  workerBusyWindows = {},
}) => {
  if (!serviceSlot?.id || !dayName) return [];

  return workers.filter((worker) => {
    if (!worker?.isActive) return false;
    if (!worker.specializations?.includes(serviceSlot.id)) return false;
    if (!worker.workingDays?.[dayName]) return false;

    const busyWindows = workerBusyWindows[worker.id] || [];
    const serviceSlotEnd = getEffectiveEnd(serviceSlot);
    return !busyWindows.some((window) =>
      timeRangesOverlap(serviceSlot.start, serviceSlotEnd, window.start, window.end)
    );
  });
};

export const hasValidWorkerAssignment = ({
  sequenceTimeline = [],
  workers = [],
  dayName,
  workerBusyWindows = {},
  lockedSelections = {},
}) => {
  if (!sequenceTimeline.length) return true;
  if (!workers.length || !dayName) return false;

  const slots = sequenceTimeline.map((slot, index) => ({
    ...slot,
    assignmentKey: slot.id || `slot-${index}`,
  }));

  const candidatesByKey = new Map();

  for (const slot of slots) {
    let candidates = getWorkerCandidatesForSlot({
      serviceSlot: slot,
      workers,
      dayName,
      workerBusyWindows,
    });

    const lockedWorkerId = lockedSelections?.[slot.assignmentKey];
    if (lockedWorkerId) {
      candidates = candidates.filter((worker) => worker.id === lockedWorkerId);
    }

    if (candidates.length === 0) {
      return false;
    }

    candidatesByKey.set(slot.assignmentKey, candidates);
  }

  const orderedSlots = [...slots].sort((left, right) => {
    const leftCount = candidatesByKey.get(left.assignmentKey)?.length || 0;
    const rightCount = candidatesByKey.get(right.assignmentKey)?.length || 0;
    return leftCount - rightCount;
  });

  const assignedWindowsByWorker = new Map();

  const tryAssign = (slotIndex) => {
    if (slotIndex >= orderedSlots.length) return true;

    const slot = orderedSlots[slotIndex];
    const candidates = candidatesByKey.get(slot.assignmentKey) || [];

    for (const worker of candidates) {
      const workerAssignments = assignedWindowsByWorker.get(worker.id) || [];
      const slotEnd = getEffectiveEnd(slot);
      const overlapsAssignedSlot = workerAssignments.some((assignedSlot) =>
        timeRangesOverlap(slot.start, slotEnd, assignedSlot.start, assignedSlot.end)
      );

      if (overlapsAssignedSlot) continue;

      workerAssignments.push({ start: slot.start, end: slotEnd });
      assignedWindowsByWorker.set(worker.id, workerAssignments);

      if (tryAssign(slotIndex + 1)) {
        return true;
      }

      workerAssignments.pop();
      if (workerAssignments.length === 0) {
        assignedWindowsByWorker.delete(worker.id);
      }
    }

    return false;
  };

  return tryAssign(0);
};

export const getAssignableWorkersForService = ({
  sequenceTimeline = [],
  targetServiceId,
  workers = [],
  dayName,
  workerBusyWindows = {},
  lockedSelections = {},
}) => {
  const targetSlot = sequenceTimeline.find((slot) => slot.id === targetServiceId);
  if (!targetSlot) return [];

  const baseCandidates = getWorkerCandidatesForSlot({
    serviceSlot: targetSlot,
    workers,
    dayName,
    workerBusyWindows,
  });

  return baseCandidates.filter((worker) =>
    hasValidWorkerAssignment({
      sequenceTimeline,
      workers,
      dayName,
      workerBusyWindows,
      lockedSelections: {
        ...lockedSelections,
        [targetSlot.id]: worker.id,
      },
    })
  );
};

/**
 * Advanced availability generator for multiple services.
 * 
 * @param {Date} date - Selected date.
 * @param {Object} workingHours - Working hours.
 * @param {Array} holidays - Holidays.
 * @param {Array} allAppointments - All appointments for this provider on this date.
 * @param {Array} selectedServices - Array of selected service objects.
 * @param {Object} dayCapacities - Map of { serviceId: capacity } for the specific day.
 * @param {number} fixedInterval - Interval between slots.
 * @param {boolean} useFixedInterval - Use fixed interval?
 * @returns {Array} - Available slots.
 */
// Helper to ensure HH:mm format
export const padTime = (timeStr) => {
  if (!timeStr) return "00:00";
  // Handle various separators like . or : and ensure HH:mm format
  const parts = timeStr.replace('.', ':').split(':');
  const h = parts[0] || "0";
  const m = parts[1] || "00";
  return `${h.padStart(2, '0')}:${m.slice(0, 2).padStart(2, '0')}`;
};

export const getAvailableSlotsForMultiService = (
  date,
  workingHours = {},
  holidays = [],
  allAppointments = [],
  selectedServices = [],
  dayCapacities = {},
  fixedInterval = 30,
  useFixedInterval = true,
  totalCapacity = 1,
  workers = [],
  allServicesMap = {}, // Map of { serviceId: serviceObject }
  useWorkerFilter = false, // New parameter: filter by worker availability
  lockedSelections = {}
) => {
  if (!date || !workingHours || selectedServices.length === 0) return [];

  const d = parseLocalDate(date);
  d.setHours(0, 0, 0, 0);

  const dayName = d.toLocaleDateString('en-US', { weekday: 'long' });
  const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  if (holidays?.includes(dateStr)) return [];

  const dayConfig = workingHours[dayName];
  if (!dayConfig || dayConfig.isClosed) return [];

  const baseDateStr = "1970-01-01";
  const startTime = new Date(`${baseDateStr}T${padTime(dayConfig.start)}:00`);
  const endTime = new Date(`${baseDateStr}T${padTime(dayConfig.end)}:00`);
  if (endTime <= startTime) endTime.setDate(endTime.getDate() + 1);

  // PRE-CALCULATE Busy Windows (Performance!)
  const serviceBusyWindows = {};
  const workerBusyWindows = getWorkerBusyWindowsForAppointments(
    allAppointments,
    allServicesMap,
    dayConfig.start
  );

  allAppointments.forEach(booked => {
    if (booked.status === 'cancelled') return;
    const appStart = new Date(`${baseDateStr}T${padTime(booked.time)}:00`);
    if (appStart < startTime) {
      appStart.setDate(appStart.getDate() + 1);
    }

    let timelines = [];
    if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
      timelines = getServiceTimeline(appStart, booked.services.map(s => {
        const currentService = allServicesMap?.[s.id];
        const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
        return { ...s, restDuration: rest };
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

    timelines.forEach(slot => {
      if (slot.id) {
        if (!serviceBusyWindows[slot.id]) serviceBusyWindows[slot.id] = [];
        const effectiveEnd = getEffectiveEnd(slot);
        serviceBusyWindows[slot.id].push({ start: slot.start, end: effectiveEnd });
      }
    });
  });

  // PRE-CALCULATE available specialists per service for performance
  const availableSpecialistsPerService = {};
  if (useWorkerFilter && workers && workers.length > 0) {
    selectedServices.forEach(srv => {
      availableSpecialistsPerService[srv.id] = workers.filter(w =>
        w.isActive &&
        w.specializations?.includes(srv.id) &&
        w.workingDays?.[dayName]
      ).length;
    });
  }

  const canFitSequence = (slotStartTimeStr) => {
    const sequenceStart = new Date(`${baseDateStr}T${padTime(slotStartTimeStr)}:00`);
    if (sequenceStart < startTime) {
      sequenceStart.setDate(sequenceStart.getDate() + 1);
    }

    const sequenceTimeline = getServiceTimeline(sequenceStart, selectedServices);
    const occupiedDuration = calculateOccupiedDuration(selectedServices);
    const totalEndWithRest = new Date(sequenceStart.getTime() + occupiedDuration * 60000);

    if (totalEndWithRest > endTime) return false;

    // Daily Break Check (Global Break for the whole shop)
    if (dayConfig.hasBreak && dayConfig.breakStart && dayConfig.breakEnd) {
      const bStart = new Date(`${baseDateStr}T${padTime(dayConfig.breakStart)}:00`);
      if (bStart < startTime) {
        bStart.setDate(bStart.getDate() + 1);
      }
      const bEnd = new Date(`${baseDateStr}T${padTime(dayConfig.breakEnd)}:00`);
      if (bEnd <= bStart && dayConfig.breakEnd !== "00:00") {
        bEnd.setDate(bEnd.getDate() + 1);
      }

      const overlapsBreak = sequenceTimeline.some(s => {
        const effectiveEnd = getEffectiveEnd(s);
        return s.start < bEnd && effectiveEnd > bStart;
      });

      if (overlapsBreak) return false;
    }

    // Fixed Slots Check
    const violatesFixedSlots = sequenceTimeline.some(s => {
      const currentService = allServicesMap?.[s.id];
      if (!currentService?.hasFixedSlots || !currentService.fixedSlots?.[dayName]) return false;

      const allowedSlots = currentService.fixedSlots[dayName];
      if (!allowedSlots || allowedSlots.length === 0) return false;

      const startTimeStr = s.start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
      return !allowedSlots.includes(startTimeStr);
    });

    if (violatesFixedSlots) return false;

    // Check every 5 mins of the proposed visit
    for (let t = new Date(sequenceStart); t < totalEndWithRest; t.setMinutes(t.getMinutes() + 5)) {
      const currentTime = new Date(t);

      // Per-service capacity check
      const activeInNew = sequenceTimeline.filter(s => {
        const effectiveEnd = getEffectiveEnd(s);
        return currentTime >= s.start && currentTime < effectiveEnd;
      });

      const newCounts = {};
      activeInNew.forEach(s => { newCounts[s.id] = (newCounts[s.id] || 0) + 1; });

      for (const [srvId, required] of Object.entries(newCounts)) {
        const busy = serviceBusyWindows[srvId] || [];
        const existingCount = busy.filter(b => currentTime >= b.start && currentTime < b.end).length;
        let capacity = Number(dayCapacities[srvId] ?? 1);

        if (useWorkerFilter && workers && workers.length > 0) {
          const availableSpecialists = availableSpecialistsPerService[srvId] || 0;
          if (availableSpecialists === 0) return false;
          capacity = Math.min(capacity, availableSpecialists);
        }

        if (existingCount + required > capacity) return false;
      }
    }
    return true;
  };

  // Helper to check if workers are available for all selected services at a given time
  const areWorkersAvailable = (slotStartTimeStr) => {
    if (!useWorkerFilter) return true;
    if (!workers || workers.length === 0) return false; // No workers but filter enabled = no availability

    const sequenceStart = new Date(`${baseDateStr}T${padTime(slotStartTimeStr)}:00`);
    if (sequenceStart < startTime) {
      sequenceStart.setDate(sequenceStart.getDate() + 1);
    }
    const sequenceTimeline = getServiceTimeline(sequenceStart, selectedServices);
    return hasValidWorkerAssignment({
      sequenceTimeline,
      workers,
      dayName,
      workerBusyWindows,
      lockedSelections,
    });
  };

  const slots = [];
  const step = useFixedInterval ? Number(fixedInterval || 30) : 5;
  const current = new Date(startTime);

  const now = getServerNow();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const isToday = dateStr === todayStr;
  const nowInBase = new Date(`${baseDateStr}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`);

  while (current < endTime) {
    if (!isToday || current > nowInBase) {
      const timeStr = `${String(current.getHours()).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;
      if (canFitSequence(timeStr) && areWorkersAvailable(timeStr)) {
        slots.push(timeStr);
      }
    }
    current.setMinutes(current.getMinutes() + step);
  }

  return slots;
};

export const formatTimeTo12Hour = (timeStr, language = 'en') => {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(':').map(Number);
  const suffixEn = h >= 12 ? 'PM' : 'AM';
  const suffixAr = h >= 12 ? 'مساءً' : 'صباحاً';
  const isAr = language?.startsWith('ar');

  const hour12 = h % 12 || 12;
  const minuteStr = String(m).padStart(2, '0');

  return `${hour12}:${minuteStr} ${isAr ? suffixAr : suffixEn}`;
};

