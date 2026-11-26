import { describe, expect, it } from "vitest";
import { getAppointmentDeduplicationKey } from "../lib/appointmentDeduplication";

describe("getAppointmentDeduplicationKey", () => {
  it("matches the same booking when phone formatting and service order differ", () => {
    const first = getAppointmentDeduplicationKey({
      businessId: "business-1",
      clientPhone: "+966 50 123 4567",
      date: "2026-10-12",
      time: "10:00",
      duration: 60,
      services: [
        { serviceId: "service-1", workerId: "worker-1" },
        { serviceId: "service-2", workerId: "worker-2" },
      ],
    });
    const duplicate = getAppointmentDeduplicationKey({
      businessId: "business-1",
      clientPhone: "0501234567",
      date: "2026-10-12",
      time: "10:00",
      duration: 60,
      services: [
        { serviceId: "service-2", workerId: "worker-2" },
        { serviceId: "service-1", workerId: "worker-1" },
      ],
    });

    expect(first).not.toBeNull();
    expect(duplicate).toBe(first);
  });

  it("keeps bookings distinct when their time, client, or assigned worker differs", () => {
    const base = {
      businessId: "business-1",
      clientId: "client-1",
      date: "2026-10-12",
      time: "10:00",
      duration: 60,
      services: [{ serviceId: "service-1", workerId: "worker-1" }],
    };

    expect(
      getAppointmentDeduplicationKey({ ...base, time: "10:30" }),
    ).not.toBe(getAppointmentDeduplicationKey(base));
    expect(
      getAppointmentDeduplicationKey({ ...base, clientId: "client-2" }),
    ).not.toBe(getAppointmentDeduplicationKey(base));
    expect(
      getAppointmentDeduplicationKey({
        ...base,
        services: [{ serviceId: "service-1", workerId: "worker-2" }],
      }),
    ).not.toBe(getAppointmentDeduplicationKey(base));
  });

  it("uses the mapped client identity when a phone number has changed", () => {
    const first = getAppointmentDeduplicationKey({
      businessId: "business-1",
      clientId: "client-1",
      clientPhone: "0501234567",
      date: "2026-10-12",
      time: "10:00",
      duration: 60,
      services: [{ serviceId: "service-1" }],
    });
    const duplicate = getAppointmentDeduplicationKey({
      businessId: "business-1",
      clientId: "client-1",
      clientPhone: "0507654321",
      date: "2026-10-12",
      time: "10:00",
      duration: 60,
      services: [{ serviceId: "service-1" }],
    });

    expect(duplicate).toBe(first);
  });

  it("does not deduplicate when client or service identity is missing", () => {
    expect(
      getAppointmentDeduplicationKey({
        businessId: "business-1",
        date: "2026-10-12",
        time: "10:00",
        services: [{ serviceId: "service-1" }],
      }),
    ).toBeNull();
    expect(
      getAppointmentDeduplicationKey({
        businessId: "business-1",
        clientId: "client-1",
        date: "2026-10-12",
        time: "10:00",
        services: [{}],
      }),
    ).toBeNull();
  });
});
