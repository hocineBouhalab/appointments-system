import { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma";
import appError from "../utils/appError";

// @route   GET /api/v1/report/summary
// @desc    Dashboard summary cards (total revenue, appointments, clients, avg order value)
export const getReportSummary = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { startDate, endDate } = req.query as {
    startDate?: string;
    endDate?: string;
  };

  // Match dashboard revenue semantics: confirmed appointments count as booked revenue.
  const dateFilter: any = { businessId, status: "confirmed" };
  if (startDate && endDate) {
    dateFilter.date = { gte: startDate, lte: endDate };
  }

  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);
  const weekStart = new Date(todayStart);
  weekStart.setUTCDate(weekStart.getUTCDate() - weekStart.getUTCDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const weekStartDate = weekStart.toISOString().slice(0, 10);
  const weekEndDate = weekEnd.toISOString().slice(0, 10);
  const now = new Date();
  const monthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  );
  const previousMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const nextMonthStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
  );

  const [
    confirmedAppointmentsByDay,
    totalClients,
    newClientsToday,
    currentMonthClients,
    previousMonthClients,
    allStatuses,
    weeklyAppointments,
    clientsWithAppointments,
  ] = await Promise.all([
    prisma.appointment.groupBy({
      by: ["date"],
      where: dateFilter,
      _count: { id: true },
      _sum: { price: true },
    }),
    prisma.client.count({ where: { businessId } }),
    prisma.client.count({
      where: {
        businessId,
        createdAt: { gte: todayStart, lt: tomorrowStart },
      },
    }),
    prisma.client.count({
      where: { businessId, createdAt: { gte: monthStart, lt: nextMonthStart } },
    }),
    prisma.client.count({
      where: {
        businessId,
        createdAt: { gte: previousMonthStart, lt: monthStart },
      },
    }),
    prisma.appointment.groupBy({
      by: ["date", "status"],
      where: {
        businessId,
        ...(startDate && endDate ? { date: { gte: startDate, lte: endDate } } : {}),
      },
      _count: { id: true },
      _sum: { price: true },
    }),
    prisma.appointment.groupBy({
      by: ["date", "status"],
      where: {
        businessId,
        date: { gte: weekStartDate, lte: weekEndDate },
      },
      _count: { id: true },
    }),
    prisma.appointment.groupBy({
      by: ["clientId"],
      where: {
        businessId,
        clientId: { not: null },
        ...(startDate && endDate ? { date: { gte: startDate, lte: endDate } } : {}),
      },
    }),
  ]);

  const totalRevenue = confirmedAppointmentsByDay.reduce(
    (sum, row) => sum + Number(row._sum.price || 0),
    0,
  );
  const totalConfirmedCount = confirmedAppointmentsByDay.reduce(
    (sum, row) => sum + row._count.id,
    0,
  );
  const avgOrderValue =
    totalConfirmedCount > 0
      ? Math.round((totalRevenue / totalConfirmedCount) * 100) / 100
      : 0;

  // Build status breakdown map
  const statusBreakdown: Record<string, number> = {};
  for (const s of allStatuses) {
    statusBreakdown[s.status] =
      (statusBreakdown[s.status] || 0) + s._count.id;
  }

  const totalAppointments = Object.values(statusBreakdown).reduce(
    (sum, c) => sum + c,
    0,
  );

  // Growth calculation compared to previous month
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

  const currentPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const prevPrefix = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}`;

  const currentMonthApps = confirmedAppointmentsByDay.filter((row) =>
    row.date.startsWith(currentPrefix),
  );
  const prevMonthApps = confirmedAppointmentsByDay.filter((row) =>
    row.date.startsWith(prevPrefix),
  );

  const currentMonthRevenue = currentMonthApps.reduce(
    (sum, row) => sum + Number(row._sum.price || 0),
    0,
  );
  const prevMonthRevenue = prevMonthApps.reduce(
    (sum, row) => sum + Number(row._sum.price || 0),
    0,
  );
  const currentMonthConfirmedCount = currentMonthApps.reduce(
    (sum, row) => sum + row._count.id,
    0,
  );
  const prevMonthConfirmedCount = prevMonthApps.reduce(
    (sum, row) => sum + row._count.id,
    0,
  );
  const currentMonthAppointmentCount = allStatuses
    .filter((row) => row.date.startsWith(currentPrefix))
    .reduce((sum, row) => sum + row._count.id, 0);
  const previousMonthAppointmentCount = allStatuses
    .filter((row) => row.date.startsWith(prevPrefix))
    .reduce((sum, row) => sum + row._count.id, 0);

  const calcPercentDiff = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? "100.00" : "0.00";
    return (((curr - prev) / prev) * 100).toFixed(2);
  };

  const growthRevenue = calcPercentDiff(currentMonthRevenue, prevMonthRevenue);
  const growthAppointments = calcPercentDiff(
    currentMonthAppointmentCount,
    previousMonthAppointmentCount,
  );
  const growthClients = calcPercentDiff(
    currentMonthClients,
    previousMonthClients,
  );

  const currentAvg =
    currentMonthConfirmedCount > 0
      ? currentMonthRevenue / currentMonthConfirmedCount
      : 0;
  const prevAvg =
    prevMonthConfirmedCount > 0
      ? prevMonthRevenue / prevMonthConfirmedCount
      : 0;
  const growthAvgOrderValue = calcPercentDiff(currentAvg, prevAvg);

  res.status(200).json({
    status: "success",
    data: {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      currentMonthRevenue: Math.round(currentMonthRevenue * 100) / 100,
      totalAppointments,
      totalConfirmedAppointments: totalConfirmedCount,
      totalClients,
      newClientsToday,
      weeklyAppointments,
      dailyAppointmentStats: allStatuses,
      uniqueClients: clientsWithAppointments.length,
      avgOrderValue,
      growthRevenue,
      growthAppointments,
      growthClients,
      growthAvgOrderValue,
      statusBreakdown,
    },
  });
};

// @route   GET /api/v1/report/monthly
// @desc    Monthly revenue, appointments count, and new clients for charts
export const getMonthlyReport = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { year } = req.query;
  const targetYear = year ? String(year) : new Date().getFullYear().toString();

  const monthNames = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];

  // ✅ DB-level groupBy — returns at most 365 rows (one per day), grouped into 12 months in JS
  // For client count per month we use $queryRaw with EXTRACT(MONTH) → returns exactly 12 rows max
  const [appointmentsByDay, clientsByMonth] = await Promise.all([
    prisma.appointment.groupBy({
      by: ["date"],
      where: {
        businessId,
        status: "confirmed",
        date: {
          gte: `${targetYear}-01-01`,
          lte: `${targetYear}-12-31`,
        },
      },
      _count: { id: true },
      _sum: { price: true },
    }),
    prisma.$queryRaw<{ month: number; count: bigint }[]>`
      SELECT EXTRACT(MONTH FROM "createdAt")::int AS month, COUNT(*)::bigint AS count
      FROM "Client"
      WHERE "businessId" = ${businessId}
        AND "createdAt" >= ${new Date(`${targetYear}-01-01T00:00:00Z`)}
        AND "createdAt" <= ${new Date(`${targetYear}-12-31T23:59:59Z`)}
      GROUP BY EXTRACT(MONTH FROM "createdAt")
    `,
  ]);

  // Aggregate days → months
  const apptMonthMap = new Map<string, { count: number; revenue: number }>();
  for (const row of appointmentsByDay) {
    const monthKey = row.date.substring(0, 7); // "YYYY-MM"
    const existing = apptMonthMap.get(monthKey) || { count: 0, revenue: 0 };
    apptMonthMap.set(monthKey, {
      count: existing.count + row._count.id,
      revenue: existing.revenue + Number(row._sum.price || 0),
    });
  }

  const clientMonthMap = new Map<number, number>();
  for (const row of clientsByMonth) {
    clientMonthMap.set(row.month, Number(row.count));
  }

  const monthlyData = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const key = `${targetYear}-${String(m).padStart(2, "0")}`;
    const appt = apptMonthMap.get(key) || { count: 0, revenue: 0 };
    return {
      month: m,
      monthName: monthNames[i],
      revenue: Math.round(appt.revenue * 100) / 100,
      appointments: appt.count,
      newClients: clientMonthMap.get(m) || 0,
    };
  });

  res.status(200).json({
    status: "success",
    year: targetYear,
    data: monthlyData,
  });
};

// @route   GET /api/v1/report/top-services
// @desc    Top services by booking count and revenue
export const getTopServices = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { limit = "10", startDate, endDate } = req.query;
  const take = Math.min(50, Math.max(1, parseInt(limit as string, 10) || 10));

  const services = await prisma.service.findMany({
    where: { businessId },
    select: {
      id: true,
      name: true,
      nameAr: true,
      price: true,
      color: true,
      totalBookingCount: true,
      totalBookingPrice: true,
    },
    orderBy: { totalBookingCount: "desc" },
    take,
  });

  // If date range provided, calculate period-specific stats
  if (startDate && endDate) {
    const periodStats = await prisma.appointmentService.groupBy({
      by: ["serviceId"],
      where: {
        appointment: {
          businessId,
          status: "confirmed",
          date: { gte: startDate as string, lte: endDate as string },
        },
      },
      _count: { id: true },
      _sum: { price: true },
    });

    const statsMap = new Map(
      periodStats.map((s) => [
        s.serviceId,
        { count: s._count.id, revenue: Number(s._sum.price || 0) },
      ]),
    );

    const enriched = services.map((svc) => {
      const periodStat = statsMap.get(svc.id);
      return {
        ...svc,
        price: Number(svc.price),
        totalBookingPrice: Number(svc.totalBookingPrice),
        periodBookingCount: periodStat?.count || 0,
        periodRevenue: Math.round((periodStat?.revenue || 0) * 100) / 100,
      };
    });

    // Re-sort by period count
    enriched.sort((a, b) => b.periodBookingCount - a.periodBookingCount);

    return res.status(200).json({
      status: "success",
      results: enriched.length,
      data: enriched,
    });
  }

  res.status(200).json({
    status: "success",
    results: services.length,
    data: services.map((s) => ({
      ...s,
      price: Number(s.price),
      totalBookingPrice: Number(s.totalBookingPrice),
    })),
  });
};

// @route   GET /api/v1/report/service-breakdown
// @desc    Detailed breakdown per service (count, revenue, percentage)
export const getServiceBreakdown = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const businessId = req.businessId;
  if (!businessId) {
    return next(new appError("No business associated with this account", 400));
  }

  const { startDate, endDate } = req.query;

  const dateFilter: any = {
    appointment: {
      businessId,
      status: "confirmed",
    },
  };

  if (startDate && endDate) {
    dateFilter.appointment.date = {
      gte: startDate as string,
      lte: endDate as string,
    };
  }

  // ✅ Run groupBy and color fetch in parallel — eliminates sequential round-trip
  const [breakdown, services] = await Promise.all([
    prisma.appointmentService.groupBy({
      by: ["serviceId", "serviceName"],
      where: dateFilter,
      _count: { id: true },
      _sum: { price: true },
    }),
    prisma.service.findMany({
      where: { businessId },
      select: { id: true, color: true },
    }),
  ]);
  const colorMap = new Map(services.map((s) => [s.id, s.color]));

  const totalBookings = breakdown.reduce((sum, b) => sum + b._count.id, 0);
  const totalRevenue = breakdown.reduce(
    (sum, b) => sum + Number(b._sum.price || 0),
    0,
  );

  const data = breakdown
    .map((b) => ({
      serviceId: b.serviceId,
      serviceName: b.serviceName,
      color: colorMap.get(b.serviceId) || "#3b82f6",
      bookingCount: b._count.id,
      revenue: Math.round(Number(b._sum.price || 0) * 100) / 100,
      bookingPercentage:
        totalBookings > 0
          ? Math.round((b._count.id / totalBookings) * 10000) / 100
          : 0,
      revenuePercentage:
        totalRevenue > 0
          ? Math.round((Number(b._sum.price || 0) / totalRevenue) * 10000) / 100
          : 0,
    }))
    .sort((a, b) => b.bookingCount - a.bookingCount);

  res.status(200).json({
    status: "success",
    results: data.length,
    totalBookings,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    data,
  });
};
