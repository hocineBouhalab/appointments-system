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
  const d = new Date(date);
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

  // If end time is "00:00" (midnight), it means end of day — push to next day's midnight
  if (endHour === 0 && endMin === 0) {
    endTime.setDate(endTime.getDate() + 1);
  }

  // 3. Helper to count concurrent bookings at a given time
  const countConcurrent = (targetTime) => {
    const target = new Date(d);
    const [h, m] = targetTime.split(':').map(Number);
    target.setHours(h, m, 0, 0);

    return appointments.filter(app => {
      if (app.status === 'cancelled') return false;
      const appStart = new Date(d);
      const [ah, am] = app.time.split(':').map(Number);
      appStart.setHours(ah, am, 0, 0);

      const appEnd = new Date(appStart);
      appEnd.setMinutes(appEnd.getMinutes() + (app.duration || fixedInterval));

      return target >= appStart && target < appEnd;
    }).length;
  };

  // 4. Helper to check if a full service duration fits
  const canFitService = (slotTime, duration) => {
    const slotStart = new Date(d);
    const [sh, sm] = slotTime.split(':').map(Number);
    slotStart.setHours(sh, sm, 0, 0);

    const slotEnd = new Date(slotStart);
    slotEnd.setMinutes(slotEnd.getMinutes() + duration);

    // Cannot exceed business hours
    if (slotEnd > endTime) return false;

    // Check capacity for every minute of the service duration (checking in 5-min steps for efficiency)
    for (let t = new Date(slotStart); t < slotEnd; t.setMinutes(t.getMinutes() + 5)) {
      const timeStr = t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
      if (countConcurrent(timeStr) >= capacity) return false;
    }

    return true;
  };

  const slots = [];
  let current = new Date(startTime);
  const now = new Date();
  const step = useFixedInterval ? fixedInterval : 5; // Smaller steps for dynamic slots

  while (current < endTime) {
    if (current > now) {
      const timeStr = current.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

      if (canFitService(timeStr, serviceDuration)) {
        slots.push(timeStr);
      }
    }
    current.setMinutes(current.getMinutes() + step);
  }

  return slots;
};
