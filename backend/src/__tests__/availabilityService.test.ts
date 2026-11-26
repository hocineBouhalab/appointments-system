import { describe, expect, it } from "vitest";
import {
  countOverlappingBookingsForService,
  normalizeDayConfig,
} from "../services/availabilityService";

describe("normalizeDayConfig", () => {
  it("treats a legacy isClosed=false day with working hours as open", () => {
    expect(
      normalizeDayConfig({
        isClosed: false,
        start: "09:00",
        end: "17:00",
      }),
    ).toMatchObject({ isOpen: true, isClosed: false });
  });
});

describe("countOverlappingBookingsForService", () => {
  it("does not count an overlapping appointment for a different service", () => {
    const count = countOverlappingBookingsForService("service-1", 600, 630, [
      {
        serviceId: "service-2",
        time: "10:00",
        duration: 30,
        services: [{ serviceId: "service-2", duration: 30 }],
      },
    ]);

    expect(count).toBe(0);
  });

  it("counts a matching service only during its sequential service window", () => {
    const bookedSlots = [
      {
        serviceId: "service-1",
        time: "10:00",
        duration: 60,
        services: [
          { serviceId: "service-2", duration: 30, restDuration: 0 },
          { serviceId: "service-1", duration: 30, restDuration: 0 },
        ],
      },
    ];

    expect(
      countOverlappingBookingsForService("service-1", 600, 630, bookedSlots),
    ).toBe(0);
    expect(
      countOverlappingBookingsForService("service-1", 630, 660, bookedSlots),
    ).toBe(1);
  });
});
