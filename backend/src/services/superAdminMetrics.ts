export type AppointmentStatusAggregate = {
  businessId: string;
  status: string;
  _count?: true | { id?: number };
  _sum?: true | { price?: number | string | { toString(): string } | null };
};

export type BusinessAppointmentMetrics = {
  appointmentCount: number;
  confirmedCount: number;
  confirmedRevenue: number;
  completedCount: number;
  completedRevenue: number;
};

export const summarizeBusinessAppointments = (
  rows: AppointmentStatusAggregate[],
): Record<string, BusinessAppointmentMetrics> => {
  const result: Record<string, BusinessAppointmentMetrics> = {};

  for (const row of rows) {
    const metrics = (result[row.businessId] ??= {
      appointmentCount: 0,
      confirmedCount: 0,
      confirmedRevenue: 0,
      completedCount: 0,
      completedRevenue: 0,
    });
    const count =
      typeof row._count === "object" && row._count !== null
        ? row._count.id ?? 0
        : 0;
    const price =
      typeof row._sum === "object" && row._sum !== null
        ? row._sum.price
        : 0;
    const revenue = Number(price ?? 0);

    metrics.appointmentCount += count;
    if (row.status === "confirmed") {
      metrics.confirmedCount += count;
      metrics.confirmedRevenue += revenue;
    } else if (row.status === "completed") {
      metrics.completedCount += count;
      metrics.completedRevenue += revenue;
    }
  }

  return result;
};
