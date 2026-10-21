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
  }>,
): boolean => {
  return bookedSlots.some((slot) => {
    const bStart = timeToMinutes(slot.time);
    const bEnd = bStart + slot.duration;
    const workerIds: string[] = Array.isArray(slot.workerIds)
      ? (slot.workerIds as string[])
      : [];

    return (
      workerIds.includes(workerId) &&
      isTimeOverlapping(slotStart, slotEnd, bStart, bEnd)
    );
  });
};
