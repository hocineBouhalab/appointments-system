/**
 * Generates available time slots based on business hours, holidays, existing appointments, and slot interval.
 * 
 * @param {Date} date - The selected date for booking.
 * @param {Object} workingHours - User's working hours object from Firestore.
 * @param {Array} holidays - List of holiday date strings (YYYY-MM-DD).
 * @param {Array} appointments - Existing appointments for that specific date.
 * @param {number} intervalMinutes - Difference between slots in minutes (default 30).
 * @returns {Array} - List of available time strings (HH:mm).
 */
export const getAvailableSlots = (date, workingHours, holidays, appointments, intervalMinutes = 30) => {
  if (!date || !workingHours) return [];

  const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
  // ✅ تم الإصلاح: استخدام التاريخ المحلي بدلاً من ISO لتجنب مشاكل التوقيت العالمي (UTC) التي كانت تسبب خطأ في حساب العطل
  const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  // 1. Check if it's a holiday
  if (holidays?.includes(dateStr)) return [];

  // 2. Check if the day is closed
  const dayConfig = workingHours[dayName];
  if (!dayConfig || dayConfig.isClosed) return [];

  const [startHour, startMin] = dayConfig.start.split(':').map(Number);
  const [endHour, endMin] = dayConfig.end.split(':').map(Number);

  const startTime = new Date(date);
  startTime.setHours(startHour, startMin, 0, 0);

  const endTime = new Date(date);
  endTime.setHours(endHour, endMin, 0, 0);

  // 3. Generate all possible slots within business hours
  const slots = [];
  let current = new Date(startTime);

  const now = new Date();

  while (current < endTime) {
    // Check if slot is in the past (for today)
    if (current > now) {
      // Check if there is enough time before closing (at least one full interval)
      const timeBeforeClosing = (endTime - current) / (1000 * 60);
      if (timeBeforeClosing >= intervalMinutes) {
        const timeStr = current.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
        
        // 4. Check if slot is already booked
        // Assuming appointments have a 'time' property in "HH:mm" format
        const isBooked = appointments?.some(app => app.time === timeStr && app.status !== 'cancelled');
        
        if (!isBooked) {
          slots.push(timeStr);
        }
      }
    }
    
    current.setMinutes(current.getMinutes() + intervalMinutes);
  }

  return slots;
};
