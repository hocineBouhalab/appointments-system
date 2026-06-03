export const parseLocalDate = (dateVal) => {
  if (!dateVal) return new Date();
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
  const now = new Date();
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
        let maxDuration = 0;
        for (let j = i; j < next; j++) {
          const dur = parseInt(services[j].duration) || 30;
          maxDuration = Math.max(maxDuration, dur);
          timeline.push({
            ...services[j],
            start: new Date(currentTime),
            end: new Date(currentTime.getTime() + dur * 60000)
          });
        }
        currentTime = new Date(currentTime.getTime() + maxDuration * 60000);
        i = next;
      } else {
        // Single Parallel: Treat as sequential
        const dur = parseInt(services[i].duration) || 30;
        timeline.push({
          ...services[i],
          start: new Date(currentTime),
          end: new Date(currentTime.getTime() + dur * 60000)
        });
        currentTime = new Date(currentTime.getTime() + dur * 60000);
        i++;
      }
    } else {
      // Sequential Service
      const dur = parseInt(services[i].duration) || 30;
      timeline.push({
        ...services[i],
        start: new Date(currentTime),
        end: new Date(currentTime.getTime() + dur * 60000)
      });
      currentTime = new Date(currentTime.getTime() + dur * 60000);
      i++;
    }
  }

  return timeline;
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
  useWorkerFilter = false // New parameter: filter by worker availability
) => {
  if (!date || !workingHours || selectedServices.length === 0) return [];
  void totalCapacity;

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
  const globalBusyWindows = [];

  allAppointments.forEach(booked => {
    if (booked.status === 'cancelled') return;
    const appStart = new Date(`${baseDateStr}T${padTime(booked.time)}:00`);

    let timelines = [];
    if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
      timelines = getServiceTimeline(appStart, booked.services.map(s => {
        const currentService = allServicesMap?.[s.id];
        // Dynamic lookup: ignore saved rest if setting is disabled or changed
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

    const appointmentEnd = timelines.reduce((max, slot) => {
      const rest = Number(slot.restDuration || 0);
      const effectiveEnd = new Date(slot.end.getTime() + rest * 60000);
      return effectiveEnd > max ? effectiveEnd : max;
    }, timelines[0].end);
    globalBusyWindows.push({ start: appStart, end: appointmentEnd });

    timelines.forEach(slot => {
      if (slot.id) {
        if (!serviceBusyWindows[slot.id]) serviceBusyWindows[slot.id] = [];
        const rest = Number(slot.restDuration || 0);
        const effectiveEnd = new Date(slot.end.getTime() + rest * 60000);
        serviceBusyWindows[slot.id].push({ start: slot.start, end: effectiveEnd });
      }
    });
  });

  const canFitSequence = (slotStartTimeStr) => {
    const sequenceStart = new Date(`${baseDateStr}T${padTime(slotStartTimeStr)}:00`);
    const sequenceTimeline = getServiceTimeline(sequenceStart, selectedServices);
    const totalDuration = calculateTotalDuration(selectedServices);
    const totalEnd = new Date(sequenceStart.getTime() + totalDuration * 60000);
    const maxRest = selectedServices.reduce((max, s) => {
      const currentService = allServicesMap?.[s.id];
      const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
      return rest > max ? rest : max;
    }, 0);
    const totalEndWithRest = new Date(totalEnd.getTime() + maxRest * 60000);

    if (totalEnd > endTime) return false;
 
    // Daily Break Check (Global Break for the whole shop)
    if (dayConfig.hasBreak && dayConfig.breakStart && dayConfig.breakEnd) {
      const bStart = new Date(`${baseDateStr}T${padTime(dayConfig.breakStart)}:00`);
      const bEnd = new Date(`${baseDateStr}T${padTime(dayConfig.breakEnd)}:00`);
      
      const overlapsBreak = sequenceTimeline.some(s => {
        const currentService = allServicesMap?.[s.id];
        const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
        const effectiveEnd = new Date(s.end.getTime() + rest * 60000);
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

    // Check every 5 mins of the proposed visit (including rest)
    for (let t = new Date(sequenceStart); t < totalEndWithRest; t.setMinutes(t.getMinutes() + 5)) {
      const currentTime = new Date(t);

      const activeInNew = sequenceTimeline.filter(s => {
        const currentService = allServicesMap?.[s.id];
        const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
        const effectiveEnd = new Date(s.end.getTime() + rest * 60000);
        return currentTime >= s.start && currentTime < effectiveEnd;
      });

      // PER-SERVICE Capacity (the only check that matters)
      const newCounts = {};
      activeInNew.forEach(s => { newCounts[s.id] = (newCounts[s.id] || 0) + 1; });

      for (const [srvId, required] of Object.entries(newCounts)) {
        const busy = serviceBusyWindows[srvId] || [];
        const existingCount = busy.filter(b => currentTime >= b.start && currentTime < b.end).length;
        let capacity = Number(dayCapacities[srvId] ?? 1);

        // ✅ CRITICAL: If worker filter is enabled, limit capacity by available workers
        if (useWorkerFilter && workers && workers.length > 0) {
          // Count available workers specialized in this service and working this day
          const availableSpecialists = workers.filter(w =>
            w.isActive &&
            w.specializations?.includes(srvId) &&
            w.workingDays?.[dayName]
          ).length;

          // If no specialists, capacity is 0
          if (availableSpecialists === 0) {
            return false;
          }

          // Effective capacity = min(configured capacity, available specialists)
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
    const sequenceTimeline = getServiceTimeline(sequenceStart, selectedServices);

    // For each service in the sequence, check if there's at least one available worker
    for (const serviceSlot of sequenceTimeline) {
      const serviceId = serviceSlot.id;
      
      // Get workers specialized in this service
      let availableWorkers = workers.filter(w => 
        w.isActive && 
        w.specializations && 
        w.specializations.includes(serviceId)
      );

      if (availableWorkers.length === 0) return false; // No specialists for this service

      // Filter by working day
      availableWorkers = availableWorkers.filter(w => w.workingDays?.[dayName]);

      if (availableWorkers.length === 0) return false; // No workers working this day

      // Filter out busy workers
      availableWorkers = availableWorkers.filter(worker => {
        // Check if this worker is free during the service slot
        const isBusy = allAppointments.some(booked => {
          if (booked.status === 'cancelled') return false;

          const bookedWorkerIds = [
            ...(booked.workerIds || []),
            booked.workerId,
            ...(Array.isArray(booked.services) ? booked.services.map((s) => s.workerId) : []),
          ].filter(Boolean);

          if (bookedWorkerIds.length === 0) return false;

          if (!bookedWorkerIds.includes(worker.id)) return false;

          const bookedStart = new Date(`${baseDateStr}T${padTime(booked.time)}:00`);

          if (booked.services && Array.isArray(booked.services) && booked.services.length > 0) {
            const bookedTimelines = getServiceTimeline(bookedStart, booked.services.map(s => {
              const currentService = allServicesMap?.[s.id];
              const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
              return { ...s, restDuration: rest };
            }));

            const matchingSlots = bookedTimelines.filter((slot) => slot.id === serviceId);
            const slotsToCheck = matchingSlots.length > 0
              ? matchingSlots
              : bookedTimelines.filter((slot) => bookedWorkerIds.includes(slot.workerId));

            return slotsToCheck.some((slot) => {
              if (!slot.workerId || slot.workerId !== worker.id) return false;
              const currentService = allServicesMap?.[slot.id];
              const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
              const effectiveEnd = new Date(slot.end.getTime() + rest * 60000);
              return serviceSlot.start < effectiveEnd && serviceSlot.end > slot.start;
            });
          }

          const currentService = allServicesMap?.[booked.serviceId];
          const rest = (currentService?.hasRest) ? Number(currentService.restDuration || 0) : 0;
          const bookedEnd = new Date(bookedStart.getTime() + (Number(booked.duration || 30) * 60000) + (rest * 60000));
          return serviceSlot.start < bookedEnd && serviceSlot.end > bookedStart;
        });

        return !isBusy;
      });

      // If no available worker found for this service, this slot is unavailable
      if (availableWorkers.length === 0) {
        return false;
      }
    }

    return true;
  };

  const slots = [];
  const step = useFixedInterval ? Number(fixedInterval || 30) : 5;
  const current = new Date(startTime);

  const now = new Date();
  const todayStr = now.toLocaleDateString('en-CA'); // 'YYYY-MM-DD' format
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
