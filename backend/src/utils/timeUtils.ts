/**
 * Time and Date Utilities for Appointment Scheduling
 */

export const padTime = (timeStr: string): string => {
  if (!timeStr) return "00:00";
  const [h, m] = timeStr.trim().split(":");
  return `${(h || "0").padStart(2, "0")}:${(m || "00").padStart(2, "0")}`;
};

export const timeToMinutes = (timeStr: string): number => {
  const [h, m] = padTime(timeStr).split(":").map(Number);
  return h * 60 + m;
};

export const minutesToTime = (mins: number): string => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export const isTimeOverlapping = (
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean => {
  return startA < endB && endA > startB;
};

// Returns day of week in English ("Monday", "Tuesday", ...) from "YYYY-MM-DD"
export const getDayOfWeek = (dateString: string): string => {
  const [year, month, day] = dateString.split("-").map(Number);
  const dateObj = new Date(year, month - 1, day);
  return dateObj.toLocaleDateString("en-US", { weekday: "long" });
};

export const formatTimeTo12Hour = (
  timeStr: string,
  language = "en",
): string => {
  if (!timeStr) return "";
  const [h, m] = String(timeStr).split(":").map(Number);
  const suffixEn = h >= 12 ? "PM" : "AM";
  const suffixAr = h >= 12 ? "مساءً" : "صباحاً";
  const isAr = language?.startsWith("ar");

  const hour12 = h % 12 || 12;
  const minuteStr = String(m).padStart(2, "0");

  return `${hour12}:${minuteStr} ${isAr ? suffixAr : suffixEn}`;
};

/**
 * Checks if a specific worker is already booked during [slotStart, slotEnd]
 */
export const isWorkerBusy = (
  workerId: string,
  slotStart: number,
  slotEnd: number,
  bookedSlots: Array<{
    time: string;
    duration: number;
    workerIds?: any;
    services?: any;
  }>,
): boolean => {
  return bookedSlots.some((slot) => {
    const workerIds: string[] = Array.isArray(slot.workerIds)
      ? (slot.workerIds as string[])
      : [];

    if (!workerIds.includes(workerId)) {
      return false;
    }

    const bStart = timeToMinutes(slot.time);

    // If individual services are recorded with workers, check the specific service window
    if (Array.isArray(slot.services) && slot.services.length > 0) {
      let currentStart = bStart;
      let hasWorkerSpecificService = false;
      let workerOverlapsInSequence = false;

      for (const s of slot.services) {
        const sDur = Number(s.duration || 30);
        const sRest = Number(s.restDuration || 0);
        const sEnd = currentStart + sDur;
        const sWorkerId = s.workerId;

        if (sWorkerId === workerId) {
          hasWorkerSpecificService = true;
          if (isTimeOverlapping(slotStart, slotEnd, currentStart, sEnd + sRest)) {
            workerOverlapsInSequence = true;
            break;
          }
        }
        currentStart = sEnd + sRest;
      }

      if (hasWorkerSpecificService) {
        return workerOverlapsInSequence;
      }
    }

    // Fallback: entire appointment window
    const bEnd = bStart + slot.duration;
    return isTimeOverlapping(slotStart, slotEnd, bStart, bEnd);
  });
};
