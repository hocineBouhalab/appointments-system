import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import {
  padTime,
  timeToMinutes,
  minutesToTime,
  isTimeOverlapping,
  getDayOfWeek,
  isWorkerBusy,
  getTimezoneForCountry,
  getNowInTimezone,
} from "../utils/timeUtils";

export const normalizeDayConfig = (dayConfig: any) => {
  if (!dayConfig || typeof dayConfig !== "object") return dayConfig;

  const normalized = { ...dayConfig };
  if (normalized.isOpen === undefined && normalized.isClosed !== undefined) {
    normalized.isOpen = !normalized.isClosed;
  }
  if (normalized.isClosed === undefined && normalized.isOpen !== undefined) {
    normalized.isClosed = !normalized.isOpen;
  }

  return normalized;
};

export const normalizeWorkingHours = (workingHours: any) => {
  if (!workingHours || typeof workingHours !== "object") return {};

  return Object.fromEntries(
    Object.entries(workingHours).map(([day, config]) => [
      day,
      normalizeDayConfig(config),
    ]),
  );
};

export {
  padTime,
  timeToMinutes,
  minutesToTime,
  isTimeOverlapping,
  getDayOfWeek,
};

export const countOverlappingBookingsForService = (
  serviceId: string,
  slotStart: number,
  slotEnd: number,
  bookedSlots: Array<{
    time: string;
    duration: number;
    serviceId?: string | null;
    services?: unknown;
  }>,
): number =>
  bookedSlots.filter((bookedSlot) => {
    const bookedServices = Array.isArray(bookedSlot.services)
      ? (bookedSlot.services as Array<{
          serviceId?: string;
          id?: string;
          duration?: number;
          restDuration?: number;
        }>)
      : [];

    if (bookedServices.length > 0) {
      let serviceStart = timeToMinutes(bookedSlot.time);
      let foundService = false;
      let overlaps = false;

      for (const bookedService of bookedServices) {
        const duration = Number(bookedService.duration || 30);
        const restDuration = Number(bookedService.restDuration || 0);
        if (
          (bookedService.serviceId || bookedService.id) === serviceId
        ) {
          foundService = true;
          if (
            isTimeOverlapping(
              slotStart,
              slotEnd,
              serviceStart,
              serviceStart + duration + restDuration,
            )
          ) {
            overlaps = true;
          }
        }
        serviceStart += duration + restDuration;
      }

      if (foundService) return overlaps;
    }

    if (bookedSlot.serviceId !== serviceId) return false;
    const bookedStart = timeToMinutes(bookedSlot.time);
    return isTimeOverlapping(
      slotStart,
      slotEnd,
      bookedStart,
      bookedStart + bookedSlot.duration,
    );
  }).length;

export interface ServiceSlotTimeline {
  serviceId: string;
  serviceName: string;
  startMinutes: number;
  endMinutes: number;
  duration: number;
  restDuration: number;
  workerId?: string | null;
}

/**
 * Builds a timeline sequence for multiple services in an appointment
 */
export const buildServiceTimeline = (
  startTimeMinutes: number,
  services: Array<{
    id: string;
    name?: string;
    duration: number;
    hasRest?: boolean;
    restDuration?: number;
    workerId?: string | null;
  }>,
): ServiceSlotTimeline[] => {
  let currentStart = startTimeMinutes;

  return services.map((svc) => {
    const duration = Number(svc.duration || 30);
    const rest = svc.hasRest ? Number(svc.restDuration || 0) : 0;
    const start = currentStart;
    const end = start + duration;

    // Next service starts after this service ends + its rest time
    currentStart = end + rest;

    return {
      serviceId: svc.id,
      serviceName: svc.name || "",
      startMinutes: start,
      endMinutes: end,
      duration,
      restDuration: rest,
      workerId: svc.workerId || null,
    };
  });
};

/**
 * 1. Find all available time slots for a business on a given date and service(s)
 */
export const getAvailableSlots = async (params: {
  businessId: string;
  date: string; // "YYYY-MM-DD"
  serviceIds?: string[];
  packageId?: string;
  excludeAppointmentId?: string;
}): Promise<{
  date: string;
  dayOfWeek: string;
  isOpen: boolean;
  totalDuration: number;
  availableSlots: string[];
  message?: string;
}> => {
  const { businessId, date, serviceIds, packageId } = params;

  // 1. Fetch Business Settings
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: {
      workingHours: true,
      holidays: true,
      slotInterval: true,
      useFixedInterval: true,
      useWorkerFilter: true,
      country: true,
    },
  });

  if (!business) {
    throw new appError("Business not found", 404);
  }

  const dayOfWeek = getDayOfWeek(date);

  // 2. Check Official Holidays
  const holidays: string[] = Array.isArray(business.holidays)
    ? (business.holidays as string[])
    : [];
  if (holidays.includes(date)) {
    return {
      date,
      dayOfWeek,
      isOpen: false,
      totalDuration: 0,
      availableSlots: [],
      message: "عطلة رسمية - المركز مغلق في هذا اليوم",
    };
  }

  // 3. Check Working Hours
  const workingHours: any = normalizeWorkingHours(business.workingHours || {});
  const dayConfig = normalizeDayConfig(workingHours[dayOfWeek]);

  if (!dayConfig || dayConfig.isOpen === false || !dayConfig.start || !dayConfig.end) {
    return {
      date,
      dayOfWeek,
      isOpen: false,
      totalDuration: 0,
      availableSlots: [],
      message: "المركز مغلق في هذا اليوم",
    };
  }

  const dayStartMins = timeToMinutes(dayConfig.start);
  const dayEndMins = timeToMinutes(dayConfig.end);
  const hasBreak = Boolean(
    dayConfig.hasBreak && dayConfig.breakStart && dayConfig.breakEnd,
  );
  const breakStartMins = hasBreak ? timeToMinutes(dayConfig.breakStart) : 0;
  const breakEndMins = hasBreak ? timeToMinutes(dayConfig.breakEnd) : 0;

  // 4. Resolve Target Services
  let resolvedServices: Array<any> = [];

  if (packageId) {
    const pkg = await prisma.package.findFirst({
      where: { id: packageId, businessId, isActive: true },
      include: {
        services: {
          include: { service: true },
        },
      },
    });
    if (!pkg) {
      throw new appError("Package not found or inactive", 404);
    }
    resolvedServices = pkg.services.map((ps) => ps.service);
  } else if (serviceIds && serviceIds.length > 0) {
    resolvedServices = await prisma.service.findMany({
      where: {
        id: { in: serviceIds },
        businessId,
        isActive: true,
      },
    });
    if (resolvedServices.length === 0) {
      throw new appError("No active services found for provided IDs", 404);
    }
  } else {
    throw new appError("Please provide serviceIds or packageId", 400);
  }

  // Calculate total duration (duration + rest)
  const totalDuration = resolvedServices.reduce(
    (sum, s) => sum + s.duration + (s.hasRest ? s.restDuration : 0),
    0,
  );

  // 5. Fetch Booked Slots for this date
  const bookedSlots = await prisma.publicBookedSlot.findMany({
    where: {
      businessId,
      date,
      status: { not: "cancelled" },
      ...(params.excludeAppointmentId
        ? { appointmentId: { not: params.excludeAppointmentId } }
        : {}),
    },
  });

  // 6. Fetch active workers for capacity / worker filter check if needed
  let activeWorkers: any[] = [];
  if (business.useWorkerFilter) {
    activeWorkers = await prisma.worker.findMany({
      where: { businessId, isActive: true },
      include: {
        specializations: true,
      },
    });
  }

  // 7. Generate Candidate Slots
  const interval = business.slotInterval || 30;
  const candidateSlots: string[] = [];

  // Determine current date and time for past slot elimination based on business timezone (e.g. Asia/Riyadh for Saudi Arabia)
  const timeZone = getTimezoneForCountry(business.country);
  const { todayStr, currentMinutes } = getNowInTimezone(timeZone);
  const isToday = date === todayStr;

  for (
    let slotStart = dayStartMins;
    slotStart + totalDuration <= dayEndMins;
    slotStart += interval
  ) {
    const slotEnd = slotStart + totalDuration;

    // Filter past slots if date is today (give 5-minute grace threshold)
    if (isToday && slotStart <= currentMinutes + 5) {
      continue;
    }

    // Check break time overlap
    if (
      hasBreak &&
      isTimeOverlapping(slotStart, slotEnd, breakStartMins, breakEndMins)
    ) {
      continue;
    }

    // Check fixed slots on services
    const violatesFixedSlots = resolvedServices.some((srv) => {
      if (!srv.hasFixedSlots || !srv.fixedSlots?.[dayOfWeek]) return false;
      const allowedSlots: string[] = srv.fixedSlots[dayOfWeek];
      if (!Array.isArray(allowedSlots) || allowedSlots.length === 0)
        return false;
      return !allowedSlots.includes(minutesToTime(slotStart));
    });

    if (violatesFixedSlots) {
      continue;
    }

    // Check capacity & worker availability
    if (business.useWorkerFilter) {
      // Build potential timeline for this slot to check all services in sequence
      const dummyTimeline = buildServiceTimeline(
        slotStart,
        resolvedServices.map((s) => ({
          id: s.id,
          name: s.name,
          duration: s.duration,
          hasRest: s.hasRest,
          restDuration: s.restDuration,
        })),
      );

      // Verify that every service in this sequence has at least one free specialized worker
      let allServicesHaveFreeWorker = true;
      for (const serviceSlot of dummyTimeline) {
        const eligibleWorkers = activeWorkers.filter((w) => {
          const worksToday =
            !w.workingDays || Object.keys(w.workingDays).length === 0
              ? true
              : w.workingDays?.[dayOfWeek] === true;
          const isSpecialized = w.specializations.some(
            (sp: any) => sp.serviceId === serviceSlot.serviceId,
          );
          if (!worksToday || !isSpecialized) return false;

          return !isWorkerBusy(
            w.id,
            serviceSlot.startMinutes,
            serviceSlot.endMinutes + serviceSlot.restDuration,
            bookedSlots,
          );
        });

        if (eligibleWorkers.length === 0) {
          allServicesHaveFreeWorker = false;
          break;
        }
      }

      if (!allServicesHaveFreeWorker) {
        continue;
      }
    } else {
      // General salon capacity check when worker filter is disabled
      // Build dummy timeline for services in sequence to verify capacity along the sequence
      const dummyTimeline = buildServiceTimeline(
        slotStart,
        resolvedServices.map((s) => ({
          id: s.id,
          name: s.name,
          duration: s.duration,
          hasRest: s.hasRest,
          restDuration: s.restDuration,
        })),
      );

      const resolvedMap = new Map(resolvedServices.map((s) => [s.id, s]));
      let capacityExceeded = false;

      for (const serviceSlot of dummyTimeline) {
        const srv = resolvedMap.get(serviceSlot.serviceId);
        if (!srv) continue;

        const serviceCapacity =
          srv.capacityByDay?.[dayOfWeek] ??
          srv.capacity ??
          1;

        const svcSlotStart = serviceSlot.startMinutes;
        const svcSlotEnd =
          serviceSlot.endMinutes + (serviceSlot.restDuration || 0);

        const overlappingCount = countOverlappingBookingsForService(
          srv.id,
          svcSlotStart,
          svcSlotEnd,
          bookedSlots,
        );

        if (!srv.allowParallel && overlappingCount >= serviceCapacity) {
          capacityExceeded = true;
          break;
        }
      }

      if (capacityExceeded) {
        continue;
      }
    }

    candidateSlots.push(minutesToTime(slotStart));
  }

  return {
    date,
    dayOfWeek,
    isOpen: true,
    totalDuration,
    availableSlots: candidateSlots,
  };
};

/**
 * 2. Get available free workers for a specific service on a specific date and time slot
 */
export const getAvailableWorkers = async (params: {
  businessId: string;
  date: string;
  time: string;
  serviceId: string;
  duration?: number;
}): Promise<any[]> => {
  const {
    businessId,
    date,
    time,
    serviceId,
    duration: explicitDuration,
  } = params;

  const dayOfWeek = getDayOfWeek(date);
  const slotStart = timeToMinutes(time);

  // 1. Determine duration
  let duration = explicitDuration;
  if (!duration) {
    const service = await prisma.service.findFirst({
      where: { id: serviceId, businessId },
      select: { duration: true, restDuration: true, hasRest: true },
    });
    duration = service
      ? service.duration + (service.hasRest ? service.restDuration : 0)
      : 30;
  }
  const slotEnd = slotStart + duration;

  // 2. Fetch all active workers with their specializations
  const workers = await prisma.worker.findMany({
    where: {
      businessId,
      isActive: true,
      specializations: {
        some: { serviceId },
      },
    },
    include: {
      specializations: true,
    },
  });

  // 3. Filter workers who work on this day
  const workingToday = workers.filter(
    (w) => w.workingDays && (w.workingDays as any)[dayOfWeek] === true,
  );

  if (workingToday.length === 0) {
    return [];
  }

  // 4. Fetch booked slots for that day
  const bookedSlots = await prisma.publicBookedSlot.findMany({
    where: {
      businessId,
      date,
      status: { not: "cancelled" },
    },
  });

  // 5. Exclude busy workers using unified helper
  const freeWorkers = workingToday.filter(
    (worker) => !isWorkerBusy(worker.id, slotStart, slotEnd, bookedSlots),
  );

  return freeWorkers.map((w) => ({
    id: w.id,
    name: w.name,
    nameEn: w.nameEn,
    phone: w.phone,
    photo: w.photo,
  }));
};

/**
 * 3. Validate complete booking constraints before saving
 */
export const validateBookingConstraints = async (params: {
  businessId: string;
  date: string;
  time: string;
  servicesWithWorkers: Array<{
    serviceId: string;
    workerId?: string | null;
    quantity?: number;
  }>;
  preFetchedServices?: any[];
  excludeAppointmentId?: string;
}): Promise<{
  totalDuration: number;
  resolvedServices: any[];
  timeline: ServiceSlotTimeline[];
}> => {
  const {
    businessId,
    date,
    time,
    servicesWithWorkers,
    preFetchedServices,
    excludeAppointmentId,
  } = params;

  // 1. Fetch Business
  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });
  if (!business) throw new appError("Business not found", 404);

  const dayOfWeek = getDayOfWeek(date);

  // Check Holidays
  const holidays = Array.isArray(business.holidays)
    ? (business.holidays as string[])
    : [];
  if (holidays.includes(date)) {
    throw new appError("المركز مغلق في هذا اليوم لوجود عطلة رسمية", 400);
  }

  // Check Working Hours
  const workingHours = normalizeWorkingHours(business.workingHours || {});
  const dayConfig = normalizeDayConfig(workingHours[dayOfWeek]);
  if (
    !dayConfig ||
    dayConfig.isOpen === false ||
    !dayConfig.start ||
    !dayConfig.end
  ) {
    throw new appError("المركز مغلق في هذا اليوم", 400);
  }

  const slotStartMins = timeToMinutes(time);
  const dayStartMins = timeToMinutes(dayConfig.start);
  const dayEndMins = timeToMinutes(dayConfig.end);

  // Validate that time has not already passed if booking for today (in business timezone)
  const timeZone = getTimezoneForCountry(business.country);
  const { todayStr, currentMinutes } = getNowInTimezone(timeZone);
  if (date === todayStr) {
    if (slotStartMins < currentMinutes) {
      throw new appError("لا يمكن حجز موعد في وقت قد مضى", 400);
    }
  }

  if (slotStartMins < dayStartMins) {
    throw new appError("الوقت المختار يسبق مواعيد بدء دوام المركز", 400);
  }

  // Resolve Services (use pre-fetched if available to avoid duplicate DB query)
  const sIds = servicesWithWorkers.map((s) => s.serviceId);
  let dbServices: any[] = [];

  if (preFetchedServices && preFetchedServices.length >= sIds.length) {
    dbServices = preFetchedServices;
  } else {
    dbServices = await prisma.service.findMany({
      where: { id: { in: sIds }, businessId, isActive: true },
    });
  }

  if (dbServices.length < sIds.length) {
    throw new appError("إحدى الخدمات المختارة غير متاحة أو تم تعطيلها", 400);
  }

  const dbServicesMap = new Map(dbServices.map((s) => [s.id, s]));

  // Build Timeline
  const serviceInputForTimeline = servicesWithWorkers.map((s) => {
    const dbS = dbServicesMap.get(s.serviceId)!;
    return {
      id: dbS.id,
      name: dbS.name,
      duration: dbS.duration,
      hasRest: dbS.hasRest,
      restDuration: dbS.restDuration,
      workerId: s.workerId || null,
    };
  });

  const timeline = buildServiceTimeline(slotStartMins, serviceInputForTimeline);
  const lastSlot = timeline[timeline.length - 1];
  const appointmentEndMins = lastSlot.endMinutes + lastSlot.restDuration;
  const totalDuration = appointmentEndMins - slotStartMins;

  if (appointmentEndMins > dayEndMins) {
    throw new appError("مدة الموعد تتجاوز وقت نهاية دوام المركز", 400);
  }

  // Check Break Overlap
  if (dayConfig.hasBreak && dayConfig.breakStart && dayConfig.breakEnd) {
    const bStart = timeToMinutes(dayConfig.breakStart);
    const bEnd = timeToMinutes(dayConfig.breakEnd);
    if (isTimeOverlapping(slotStartMins, appointmentEndMins, bStart, bEnd)) {
      throw new appError("الوقت المختار يتعارض مع وقت استراحة المركز", 400);
    }
  }

  // Check Worker Availability & Specialization
  if (business.useWorkerFilter) {
    const assignedWorkerIds = timeline
      .map((t) => t.workerId)
      .filter(Boolean) as string[];

    if (assignedWorkerIds.length < timeline.length) {
      throw new appError("يرجى اختيار عاملة لكل خدمة محددة", 400);
    }

    const workers = await prisma.worker.findMany({
      where: { id: { in: assignedWorkerIds }, businessId, isActive: true },
      include: { specializations: true },
    });

    const workersMap = new Map(workers.map((w) => [w.id, w]));

    for (const slot of timeline) {
      if (!slot.workerId) continue;
      const worker = workersMap.get(slot.workerId);
      if (!worker) {
        throw new appError(
          "إحدى العاملات المختارة غير نشطة أو غير موجودة",
          400,
        );
      }

      // Check working day
      if (
        worker.workingDays &&
        Object.keys(worker.workingDays).length > 0 &&
        (worker.workingDays as any)[dayOfWeek] === false
      ) {
        throw new appError(
          `العاملة ${worker.name} لا تعمل في يوم ${dayOfWeek}`,
          400,
        );
      }

      // Check specialization
      const hasSpec = worker.specializations.some(
        (sp) => sp.serviceId === slot.serviceId,
      );
      if (!hasSpec) {
        throw new appError(
          `العاملة ${worker.name} غير متخصصة في خدمة ${slot.serviceName}`,
          400,
        );
      }
    }
  }

  // Check Booked Slots Conflicts using unified isWorkerBusy helper
  const existingBooked = await prisma.publicBookedSlot.findMany({
    where: {
      businessId,
      date,
      status: { not: "cancelled" },
      ...(excludeAppointmentId
        ? { appointmentId: { not: excludeAppointmentId } }
        : {}),
    },
  });

  for (const slot of timeline) {
    if (slot.workerId) {
      const slotStart = slot.startMinutes;
      const slotEnd = slot.endMinutes + (slot.restDuration || 0);

      const workerConflict = isWorkerBusy(
        slot.workerId,
        slotStart,
        slotEnd,
        existingBooked,
      );

      if (workerConflict) {
        throw new appError(
          `العاملة المختارة مشغولة بموعد آخر في هذا التوقيت`,
          409,
        );
      }
    } else {
      // In non-worker-filter mode, verify salon capacity is not exceeded during this specific service slot
      const targetService = dbServicesMap.get(slot.serviceId) || dbServices[0];
      const serviceCapacity =
        targetService.capacityByDay?.[dayOfWeek] ??
        targetService.capacity ??
        1;

      const slotStart = slot.startMinutes;
      const slotEnd = slot.endMinutes + (slot.restDuration || 0);

      const overlappingCount = countOverlappingBookingsForService(
        targetService.id,
        slotStart,
        slotEnd,
        existingBooked,
      );

      if (!targetService.allowParallel && overlappingCount >= serviceCapacity) {
        throw new appError(
          `تم اكتمال عدد الحجوزات المتاحة لخدمة ${targetService.name || slot.serviceName} في هذا التوقيت`,
          409,
        );
      }
    }
  }

  return {
    totalDuration,
    resolvedServices: dbServices,
    timeline,
  };
};
