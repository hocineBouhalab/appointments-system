import { getServerNow } from "./serverTimeService";

/**
 * Frontend-only display helpers.
 *
 * IMPORTANT:
 * Business scheduling, availability generation, service conflicts, and worker-capacity
 * checks belong to the backend in `backend/src/services/availabilityService.ts`.
 * This file intentionally contains only safe UI formatting and compatibility logic.
 */

export const parseLocalDate = (dateVal) => {
  if (!dateVal) return getServerNow();
  if (dateVal instanceof Date) return new Date(dateVal);

  if (typeof dateVal === "string") {
    if (dateVal.includes("-")) {
      const parts = dateVal.split("T")[0].split("-").map(Number);
      if (parts.length === 3) {
        return new Date(parts[0], parts[1] - 1, parts[2]);
      }
    }
    return new Date(dateVal);
  }

  return new Date(dateVal);
};

export const isBusinessClosedDate = (dateKey, providerInfo) => {
  if (providerInfo?.holidays?.includes(dateKey)) return true;

  const date = parseLocalDate(dateKey);
  if (Number.isNaN(date.getTime())) return false;

  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
  }).format(date);
  const hours = providerInfo?.workingHours?.[weekday];

  return hours?.isOpen === false || hours?.isClosed === true;
};

export const padTime = (timeStr) => {
  if (!timeStr) return "00:00";
  const parts = String(timeStr).replace(".", ":").split(":");
  const h = parts[0] || "0";
  const m = parts[1] || "00";
  return `${String(h).padStart(2, "0")}:${String(m).slice(0, 2).padStart(2, "0")}`;
};

export const formatTimeTo12Hour = (timeStr, language = "en") => {
  if (!timeStr) return "";
  const [h, m] = String(timeStr).split(":").map(Number);
  const suffixEn = h >= 12 ? "PM" : "AM";
  const suffixAr = h >= 12 ? "مساءً" : "صباحاً";
  const isAr = language?.startsWith("ar");

  const hour12 = h % 12 || 12;
  const minuteStr = String(m).padStart(2, "0");

  return `${hour12}:${minuteStr} ${isAr ? suffixAr : suffixEn}`;
};

export const calculateTotalDuration = (services = []) => {
  if (!Array.isArray(services) || services.length === 0) return 0;

  return services.reduce((sum, service) => {
    const duration = Number(service?.duration || 30);
    const restDuration = Number(service?.restDuration || 0);
    return sum + duration + restDuration;
  }, 0);
};

export const getServiceTimeline = (startTime, services = []) => {
  if (!startTime || !Array.isArray(services) || services.length === 0) return [];

  const timeline = [];
  let currentTime = new Date(startTime);

  services.forEach((service) => {
    const duration = Number(service?.duration || 30);
    const restDuration = Number(service?.restDuration || 0);

    timeline.push({
      ...service,
      start: new Date(currentTime),
      end: new Date(currentTime.getTime() + duration * 60000),
    });

    currentTime = new Date(currentTime.getTime() + (duration + restDuration) * 60000);
  });

  return timeline;
};

export const timeToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  const [h, m] = padTime(timeStr).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const isTimeOverlapping = (startA, endA, startB, endB) => {
  return startA < endB && endA > startB;
};

/**
 * Parses bookedSlots into a map of workerId -> array of { start: minutes, end: minutes }
 */
export const getWorkerBusyWindowsForAppointments = (bookedSlots = []) => {
  if (!Array.isArray(bookedSlots)) return {};
  const busyMap = {};

  bookedSlots.forEach((slot) => {
    if (!slot || slot.status === "cancelled") return;
    const bStart = timeToMinutes(slot.time);
    const bDuration = Number(slot.duration || 30);
    const bEnd = bStart + bDuration;

    // Check slot.services if available for granular per-service worker timing
    if (Array.isArray(slot.services) && slot.services.length > 0) {
      let currentStart = bStart;
      let hasIndividualWorkers = false;

      slot.services.forEach((s) => {
        const sDur = Number(s.duration || 30);
        const sRest = Number(s.restDuration || 0);
        const sEnd = currentStart + sDur;
        const wId = s.workerId;
        if (wId) {
          hasIndividualWorkers = true;
          if (!busyMap[wId]) busyMap[wId] = [];
          busyMap[wId].push({ start: currentStart, end: sEnd + sRest });
        }
        currentStart = sEnd + sRest;
      });

      if (hasIndividualWorkers) return;
    }

    // Fallback: workerIds for entire appointment duration
    const workerIds = Array.isArray(slot.workerIds)
      ? slot.workerIds
      : slot.workerId
      ? [slot.workerId]
      : [];

    workerIds.forEach((wId) => {
      if (!wId) return;
      if (!busyMap[wId]) busyMap[wId] = [];
      busyMap[wId].push({ start: bStart, end: bEnd });
    });
  });

  return busyMap;
};

export const getAssignableWorkersForService = ({
  sequenceTimeline = [],
  targetServiceId,
  workers = [],
  dayName,
  workerBusyWindows = {},
  lockedSelections = {},
}) => {
  if (!Array.isArray(workers) || !targetServiceId) return [];

  // Find target service slot in the timeline
  const targetSlot = sequenceTimeline.find(
    (item) => item.id === targetServiceId || item.serviceId === targetServiceId,
  );

  let targetStartMins = 0;
  let targetEndMins = 0;
  if (targetSlot?.start && targetSlot?.end) {
    targetStartMins = targetSlot.start.getHours() * 60 + targetSlot.start.getMinutes();
    targetEndMins = targetSlot.end.getHours() * 60 + targetSlot.end.getMinutes();
  }

  return workers.filter((worker) => {
    if (!worker || worker.isActive === false) return false;

    // 1. Check working day
    if (dayName && worker.workingDays && Object.keys(worker.workingDays).length > 0) {
      if (worker.workingDays[dayName] === false) return false;
    }

    // 3. Check specialization
    const rawSpecs = worker.specializations || worker.specializedServices || [];
    const specIds = Array.isArray(rawSpecs)
      ? rawSpecs.map((s) => (typeof s === "object" && s !== null ? s.serviceId : s))
      : [];
    const isSpecialized = specIds.length === 0 || specIds.includes(targetServiceId);
    if (!isSpecialized) return false;

    // 4. Check if worker is busy with another booking at this exact time window
    if (targetEndMins > targetStartMins && workerBusyWindows[worker.id]) {
      const busyList = workerBusyWindows[worker.id];
      const hasConflict = busyList.some((window) =>
        isTimeOverlapping(targetStartMins, targetEndMins, window.start, window.end),
      );
      if (hasConflict) {
        return false;
      }
    }

    // 5. Check if worker is already assigned to another overlapping service in this same booking
    if (targetSlot && sequenceTimeline.length > 1) {
      for (const otherSlot of sequenceTimeline) {
        const otherId = otherSlot.id || otherSlot.serviceId;
        if (otherId === targetServiceId) continue;
        const assignedWorker = lockedSelections?.[otherId];
        if (assignedWorker === worker.id && otherSlot.start && otherSlot.end) {
          const oStart = otherSlot.start.getHours() * 60 + otherSlot.start.getMinutes();
          const oEnd = otherSlot.end.getHours() * 60 + otherSlot.end.getMinutes();
          if (isTimeOverlapping(targetStartMins, targetEndMins, oStart, oEnd)) {
            return false;
          }
        }
      }
    }

    return true;
  });
};

export const hasValidWorkerAssignment = ({
  sequenceTimeline = [],
  workers = [],
  dayName,
  workerBusyWindows = {},
  lockedSelections = {},
}) => {
  if (!sequenceTimeline || sequenceTimeline.length === 0) return true;

  for (const slot of sequenceTimeline) {
    const sId = slot.id || slot.serviceId;
    const assignedWorkerId = lockedSelections[sId];
    if (!assignedWorkerId) continue;

    const available = getAssignableWorkersForService({
      sequenceTimeline,
      targetServiceId: sId,
      workers,
      dayName,
      workerBusyWindows,
      lockedSelections: {},
    });

    if (!available.some((w) => w.id === assignedWorkerId)) {
      return false;
    }
  }
  return true;
};

export const getAvailableSlotsForMultiService = () => [];

export const getEffectiveEnd = (slot) => {
  if (!slot?.end) return new Date();
  const rest = Number(slot?.restDuration || 0);
  return new Date(slot.end.getTime() + rest * 60000);
};

export const calculateOccupiedDuration = (services = []) => {
  const timeline = getServiceTimeline(new Date("1970-01-01T00:00:00"), services);
  if (!timeline.length) return 0;

  const firstStart = timeline[0].start;
  const lastEnd = timeline.reduce((maxEnd, slot) => {
    const end = getEffectiveEnd(slot);
    return end > maxEnd ? end : maxEnd;
  }, firstStart);

  return Math.round((lastEnd.getTime() - firstStart.getTime()) / 60000);
};

export const getAvailableSlots = () => [];


