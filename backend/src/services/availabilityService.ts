import { prisma } from "../lib/prisma";
import appError from "../utils/appError";
import { getDayOfWeek } from "./pricingService";

export const padTime = (timeStr: string): string => {
  if (!timeStr) return "00:00";
  const [h, m] = timeStr.trim().split(":");
  return `${h.padStart(2, "0")}:${(m || "00").padStart(2, "0")}`;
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
  const workingHours: any = business.workingHours || {};
  const dayConfig = workingHours[dayOfWeek];

  if (!dayConfig || !dayConfig.isOpen || !dayConfig.start || !dayConfig.end) {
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
  const hasBreak = Boolean(dayConfig.hasBreak && dayConfig.breakStart && dayConfig.breakEnd);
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

  for (
    let slotStart = dayStartMins;
    slotStart + totalDuration <= dayEndMins;
    slotStart += interval
  ) {
    const slotEnd = slotStart + totalDuration;

    // Check break time overlap
    if (hasBreak && isTimeOverlapping(slotStart, slotEnd, breakStartMins, breakEndMins)) {
      continue;
    }

    // Check fixed slots on services
    const violatesFixedSlots = resolvedServices.some((srv) => {
      if (!srv.hasFixedSlots || !srv.fixedSlots?.[dayOfWeek]) return false;
      const allowedSlots: string[] = srv.fixedSlots[dayOfWeek];
      if (!Array.isArray(allowedSlots) || allowedSlots.length === 0) return false;
      return !allowedSlots.includes(minutesToTime(slotStart));
    });

    if (violatesFixedSlots) {
      continue;
    }

    // Check capacity & worker availability
    if (business.useWorkerFilter) {
      // Must have at least one eligible worker working today and free for the primary service
      const primaryServiceId = resolvedServices[0]?.id;
      const eligibleWorkers = activeWorkers.filter((w) => {
        const worksToday = w.workingDays?.[dayOfWeek] === true;
        const isSpecialized = w.specializations.some(
          (sp: any) => sp.serviceId === primaryServiceId,
        );
        if (!worksToday || !isSpecialized) return false;

        // Check if this worker is busy during [slotStart, slotEnd]
        const isBusy = bookedSlots.some((booked) => {
          const bookedStart = timeToMinutes(booked.time);
          const bookedEnd = bookedStart + booked.duration;
          const workersInBooked: string[] = Array.isArray(booked.workerIds)
            ? (booked.workerIds as string[])
            : [];
          return (
            workersInBooked.includes(w.id) &&
            isTimeOverlapping(slotStart, slotEnd, bookedStart, bookedEnd)
          );
        });

        return !isBusy;
      });

      if (eligibleWorkers.length === 0) {
        continue;
      }
    } else {
      // Check service capacity
      const primaryService = resolvedServices[0];
      const capacity =
        primaryService.capacityByDay?.[dayOfWeek] ??
        primaryService.capacity ??
        1;

      // Count overlapping bookings for this service
      const overlappingBookings = bookedSlots.filter((b) => {
        const bStart = timeToMinutes(b.time);
        const bEnd = bStart + b.duration;
        return (
          b.serviceId === primaryService.id &&
          isTimeOverlapping(slotStart, slotEnd, bStart, bEnd)
        );
      }).length;

      if (!primaryService.allowParallel && overlappingBookings >= capacity) {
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
  const { businessId, date, time, serviceId, duration: explicitDuration } =
    params;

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

  // 5. Exclude busy workers
  const freeWorkers = workingToday.filter((worker) => {
    const isBusy = bookedSlots.some((slot) => {
      const bStart = timeToMinutes(slot.time);
      const bEnd = bStart + slot.duration;
      const workerIds: string[] = Array.isArray(slot.workerIds)
        ? (slot.workerIds as string[])
        : [];

      return (
        workerIds.includes(worker.id) &&
        isTimeOverlapping(slotStart, slotEnd, bStart, bEnd)
      );
    });

    return !isBusy;
  });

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
}): Promise<{
  totalDuration: number;
  resolvedServices: any[];
  timeline: ServiceSlotTimeline[];
}> => {
  const { businessId, date, time, servicesWithWorkers } = params;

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
  const workingHours: any = business.workingHours || {};
  const dayConfig = workingHours[dayOfWeek];
  if (!dayConfig || !dayConfig.isOpen) {
    throw new appError("المركز مغلق في هذا اليوم", 400);
  }

  const slotStartMins = timeToMinutes(time);
  const dayStartMins = timeToMinutes(dayConfig.start);
  const dayEndMins = timeToMinutes(dayConfig.end);

  if (slotStartMins < dayStartMins) {
    throw new appError("الوقت المختار يسبق مواعيد بدء دوام المركز", 400);
  }

  // Fetch Services
  const sIds = servicesWithWorkers.map((s) => s.serviceId);
  const dbServices = await prisma.service.findMany({
    where: { id: { in: sIds }, businessId, isActive: true },
  });

  if (dbServices.length !== sIds.length) {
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
        throw new appError("إحدى العاملات المختارة غير نشطة أو غير موجودة", 400);
      }

      // Check working day
      if (!worker.workingDays || (worker.workingDays as any)[dayOfWeek] !== true) {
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

  // Check Booked Slots Conflicts
  const existingBooked = await prisma.publicBookedSlot.findMany({
    where: {
      businessId,
      date,
      status: { not: "cancelled" },
    },
  });

  for (const slot of timeline) {
    const slotStart = slot.startMinutes;
    const slotEnd = slot.endMinutes + slot.restDuration;

    // Check worker conflict if assigned
    if (slot.workerId) {
      const workerConflict = existingBooked.some((b) => {
        const bStart = timeToMinutes(b.time);
        const bEnd = bStart + b.duration;
        const bWorkers: string[] = Array.isArray(b.workerIds)
          ? (b.workerIds as string[])
          : [];
        return (
          bWorkers.includes(slot.workerId!) &&
          isTimeOverlapping(slotStart, slotEnd, bStart, bEnd)
        );
      });

      if (workerConflict) {
        throw new appError(
          `العاملة المختارة مشغولة بموعد آخر في هذا التوقيت`,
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
