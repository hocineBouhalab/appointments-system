import { describe, expect, it } from "vitest";
import { summarizeBusinessAppointments } from "../services/superAdminMetrics";

describe("summarizeBusinessAppointments", () => {
  it("counts every status and keeps booked and completed revenue separate", () => {
    const metrics = summarizeBusinessAppointments([
      {
        businessId: "salon-1",
        status: "confirmed",
        _count: { id: 2 },
        _sum: { price: "180.50" },
      },
      {
        businessId: "salon-1",
        status: "completed",
        _count: { id: 3 },
        _sum: { price: 240 },
      },
      {
        businessId: "salon-1",
        status: "cancelled",
        _count: { id: 1 },
        _sum: { price: 50 },
      },
    ]);

    expect(metrics["salon-1"]).toEqual({
      appointmentCount: 6,
      confirmedCount: 2,
      confirmedRevenue: 180.5,
      completedCount: 3,
      completedRevenue: 240,
    });
  });

  it("returns no rows for an account without appointments", () => {
    expect(summarizeBusinessAppointments([])).toEqual({});
  });
});
