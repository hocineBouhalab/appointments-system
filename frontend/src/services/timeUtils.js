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

export const getWorkerBusyWindowsForAppointments = () => ({})

export const hasValidWorkerAssignment = () => true;

export const getAssignableWorkersForService = ({
  workers = [],
  targetServiceId,
  lockedSelections = {},
}) => {
  if (!Array.isArray(workers) || !targetServiceId) return [];

  return workers.filter((worker) => {
    const isActive = worker?.isActive !== false;
    const rawSpecs = worker?.specializations || worker?.specializedServices || [];
    const specIds = Array.isArray(rawSpecs)
      ? rawSpecs.map((s) => (typeof s === 'object' && s !== null ? s.serviceId : s))
      : [];
    const isSpecialized = specIds.length === 0 || specIds.includes(targetServiceId);
    const isLockedSelection =
      lockedSelections?.[targetServiceId] &&
      worker?.id !== lockedSelections[targetServiceId];

    return isActive && isSpecialized && !isLockedSelection;
  });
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


