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

  // Base filter: only completed appointments
  const dateFilter: any = { businessId, status: "completed" };
  if (startDate && endDate) {
    dateFilter.date = { gte: startDate, lte: endDate };
  }

  const [completedAppointments, totalClients, allStatuses] = await Promise.all([
    prisma.appointment.findMany({
      where: dateFilter,
      select: { price: true, date: true },
    }),
    prisma.client.count({ where: { businessId } }),
    prisma.appointment.groupBy({
      by: ["status"],
      where: {
        businessId,
        ...(startDate && endDate ? { date: { gte: startDate, lte: endDate } } : {}),
      },
      _count: { id: true },
    }),
  ]);

  const totalRevenue = completedAppointments.reduce(
    (sum, a) => sum + Number(a.price),
    0,
  );

  const totalCompletedCount = completedAppointments.length;
  const avgOrderValue =
    totalCompletedCount > 0
      ? Math.round((totalRevenue / totalCompletedCount) * 100) / 100
      : 0;

  // Build status breakdown map
  const statusBreakdown: Record<string, number> = {};
  for (const s of allStatuses) {
    statusBreakdown[s.status] = s._count.id;
  }

  const totalAppointments = Object.values(statusBreakdown).reduce(
    (sum, c) => sum + c,
    0,
  );

  // Growth calculation compared to previous month
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
  const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

  const currentPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const prevPrefix = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}`;

  const currentMonthApps = completedAppointments.filter((a) => a.date?.startsWith(currentPrefix));
  const prevMonthApps = completedAppointments.filter((a) => a.date?.startsWith(prevPrefix));

  const currentMonthRevenue = currentMonthApps.reduce((sum, a) => sum + Number(a.price || 0), 0);
  const prevMonthRevenue = prevMonthApps.reduce((sum, a) => sum + Number(a.price || 0), 0);

  const calcPercentDiff = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? "100.00" : "0.00";
    return (((curr - prev) / prev) * 100).toFixed(2);
  };

  const growthRevenue = calcPercentDiff(currentMonthRevenue, prevMonthRevenue);
  const growthAppointments = calcPercentDiff(currentMonthApps.length, prevMonthApps.length);

  const currentAvg = currentMonthApps.length > 0 ? currentMonthRevenue / currentMonthApps.length : 0;
  const prevAvg = prevMonthApps.length > 0 ? prevMonthRevenue / prevMonthApps.length : 0;
  const growthAvgOrderValue = calcPercentDiff(currentAvg, prevAvg);

  res.status(200).json({
    status: "success",
    data: {
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      currentMonthRevenue: Math.round(currentMonthRevenue * 100) / 100,
      totalAppointments,
      totalCompletedAppointments: totalCompletedCount,
      totalClients,
      avgOrderValue,
      growthRevenue,
      growthAppointments,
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

  // Fetch all completed appointments for the year
  const appointments = await prisma.appointment.findMany({
    where: {
      businessId,
      status: "completed",
      date: {
        gte: `${targetYear}-01-01`,
        lte: `${targetYear}-12-31`,
      },
    },
    select: { date: true, price: true },
  });

  // Fetch clients created in this year
  const yearStart = new Date(`${targetYear}-01-01T00:00:00Z`);
  const yearEnd = new Date(`${targetYear}-12-31T23:59:59Z`);

  const clients = await prisma.client.findMany({
    where: {
      businessId,
      createdAt: { gte: yearStart, lte: yearEnd },
    },
    select: { createdAt: true },
  });

  // Build monthly data (Jan=1 to Dec=12)
  const monthlyData: Array<{
    month: number;
    monthName: string;
    revenue: number;
    appointments: number;
    newClients: number;
  }> = [];

  const monthNames = [
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
    "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  ];

  for (let m = 1; m <= 12; m++) {
    const prefix = `${targetYear}-${String(m).padStart(2, "0")}`;

    const monthAppointments = appointments.filter((a) =>
      a.date.startsWith(prefix),
    );

    const monthRevenue = monthAppointments.reduce(
      (sum, a) => sum + Number(a.price),
      0,
    );

    const monthClients = clients.filter((c) => {
      const d = new Date(c.createdAt);
      return d.getMonth() + 1 === m;
    });

    monthlyData.push({
      month: m,
      monthName: monthNames[m - 1],
      revenue: Math.round(monthRevenue * 100) / 100,
      appointments: monthAppointments.length,
      newClients: monthClients.length,
    });
  }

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
          status: "completed",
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
      status: "completed",
    },
  };

  if (startDate && endDate) {
    dateFilter.appointment.date = {
      gte: startDate as string,
      lte: endDate as string,
    };
  }

  const breakdown = await prisma.appointmentService.groupBy({
    by: ["serviceId", "serviceName"],
    where: dateFilter,
    _count: { id: true },
    _sum: { price: true },
  });

  const totalBookings = breakdown.reduce((sum, b) => sum + b._count.id, 0);
  const totalRevenue = breakdown.reduce(
    (sum, b) => sum + Number(b._sum.price || 0),
    0,
  );

  // Fetch service colors for chart display
  const serviceIds = breakdown.map((b) => b.serviceId);
  const services = await prisma.service.findMany({
    where: { id: { in: serviceIds } },
    select: { id: true, color: true, name: true },
  });
  const colorMap = new Map(services.map((s) => [s.id, s.color]));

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
