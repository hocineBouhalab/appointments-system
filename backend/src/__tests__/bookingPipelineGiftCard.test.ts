import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma, GiftCard } from "@prisma/client";
import { normalizePhoneForCountry } from "../utils/phoneUtils";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  appointmentCreate: vi.fn(),
  appointmentFindUnique: vi.fn(),
  appointmentServiceCreateMany: vi.fn(),
  publicBookedSlotCreate: vi.fn(),
  giftCardUpdateMany: vi.fn(),
  serviceUpdate: vi.fn(),
}));

vi.mock("../lib/prisma", () => ({
  prisma: { $transaction: mocks.transaction },
}));

import {
  executeBookingTransaction,
  preparePublicGiftCardRedemption,
} from "../services/bookingPipelineService";

const cardUpdatedAt = new Date("2026-01-01T00:00:00.000Z");
const tx = {
  appointment: {
    create: mocks.appointmentCreate,
    findUnique: mocks.appointmentFindUnique,
  },
  appointmentService: { createMany: mocks.appointmentServiceCreateMany },
  publicBookedSlot: { create: mocks.publicBookedSlotCreate },
  giftCard: { updateMany: mocks.giftCardUpdateMany },
  service: { update: mocks.serviceUpdate },
};

const params = {
  businessId: "business-1",
  client: { id: "client-1", name: "Client", phone: "0501234567" },
  date: "2026-01-05",
  time: "10:00",
  totalDuration: 30,
  finalPrice: 0,
  originalTotal: 140,
  discountAmount: 140,
  source: "public",
  verifiedGiftCard: {
    id: "gift-card-1",
    updatedAt: cardUpdatedAt,
  },
  publicGiftCardRedemption: {
    updatedIncludedServices: {
      services: [{ id: "service-1" }, { id: "service-2" }],
      usedServiceIndexes: [0],
    },
    isFullyUsed: false,
  },
  servicesToBook: [
    {
      serviceId: "service-1",
      serviceName: "Manicure",
      workerId: null,
      quantity: 1,
      price: 140,
      duration: 30,
    },
  ],
} satisfies Parameters<typeof executeBookingTransaction>[0];

const redemptionCard: GiftCard = {
  id: "gift-card-1",
  businessId: "business-1",
  senderName: "Sender",
  senderPhone: null,
  recipientName: "Recipient",
  recipientPhone: "+966 50 123 4567",
  amount: new Prisma.Decimal(280),
  message: null,
  status: "confirmed",
  isUsed: false,
  includedServices: {
    services: [
      { id: "service-1", serviceId: "service-1" },
      { id: "service-2", serviceId: "service-2" },
    ],
    usedServiceIndexes: [],
  },
  usedAt: null,
  createdAt: cardUpdatedAt,
  updatedAt: cardUpdatedAt,
};

describe("preparePublicGiftCardRedemption", () => {
  it("supports local/international phone formats and partial service use", () => {
    expect(normalizePhoneForCountry("0501234567", "SA")).toBe(
      normalizePhoneForCountry("+966 50 123 4567", "SA"),
    );

    const redemption = preparePublicGiftCardRedemption({
      card: redemptionCard,
      businessId: "business-1",
      recipientPhone: "0501234567",
      country: "SA",
      serviceIndexes: [0],
      servicesToBook: [
        {
          serviceId: "service-1",
          serviceName: "Manicure",
          quantity: 1,
          price: 140,
          duration: 45,
        },
      ],
    });

    expect(redemption.coversServices).toBe(true);
    expect(redemption.isFullyUsed).toBe(false);
    expect(redemption.updatedIncludedServices).toMatchObject({
      usedServiceIndexes: [0],
    });
  });

  it("preserves legacy service arrays across partial and full redemption", () => {
    const partial = preparePublicGiftCardRedemption({
      card: { ...redemptionCard, includedServices: ["service-1", "service-2"] },
      businessId: "business-1",
      recipientPhone: "0501234567",
      country: "SA",
      serviceIndexes: [1],
      servicesToBook: [
        {
          serviceId: "service-2",
          serviceName: "Pedicure",
          quantity: 1,
          price: 140,
          duration: 45,
        },
      ],
    });

    expect(partial.isFullyUsed).toBe(false);
    expect(partial.updatedIncludedServices).toEqual({
      services: ["service-1", "service-2"],
      usedServiceIndexes: [1],
    });

    const full = preparePublicGiftCardRedemption({
      card: {
        ...redemptionCard,
        includedServices: {
          services: ["service-1", "service-2"],
          usedServiceIndexes: [1],
        },
      },
      businessId: "business-1",
      recipientPhone: "0501234567",
      country: "SA",
      serviceIndexes: [0],
      servicesToBook: [
        {
          serviceId: "service-1",
          serviceName: "Manicure",
          quantity: 1,
          price: 140,
          duration: 45,
        },
      ],
    });

    expect(full.isFullyUsed).toBe(true);
    expect(full.updatedIncludedServices).toEqual({
      services: ["service-1", "service-2"],
      usedServiceIndexes: [0, 1],
    });
  });

  it("rejects wrong tenants, phone numbers, mismatched services, and reused indexes", () => {
    const base = {
      card: redemptionCard,
      recipientPhone: "0501234567",
      country: "SA",
      serviceIndexes: [0],
      servicesToBook: [
        {
          serviceId: "service-1",
          serviceName: "Manicure",
          quantity: 1,
          price: 140,
          duration: 45,
        },
      ],
    };

    expect(() =>
      preparePublicGiftCardRedemption({
        ...base,
        businessId: "business-2",
      }),
    ).toThrow("Gift card does not belong to this business");
    expect(() =>
      preparePublicGiftCardRedemption({
        ...base,
        businessId: "business-1",
        recipientPhone: "0507654321",
      }),
    ).toThrow("Gift card recipient phone does not match");
    expect(() =>
      preparePublicGiftCardRedemption({
        ...base,
        businessId: "business-1",
        servicesToBook: [
          {
            serviceId: "other-service",
            serviceName: "Other",
            quantity: 1,
            price: 140,
            duration: 45,
          },
        ],
      }),
    ).toThrow("Booking services do not match the gift card");
    expect(() =>
      preparePublicGiftCardRedemption({
        ...base,
        businessId: "business-1",
        card: {
          ...redemptionCard,
          includedServices: {
            services: [
              { id: "service-1", serviceId: "service-1" },
              { id: "service-2", serviceId: "service-2" },
            ],
            usedServiceIndexes: [0],
          },
        },
      }),
    ).toThrow("One or more gift card services are unavailable");
  });
});

describe("executeBookingTransaction gift card usage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation((callback) => callback(tx));
    mocks.appointmentCreate.mockResolvedValue({ id: "appointment-1" });
    mocks.appointmentFindUnique.mockResolvedValue({ id: "appointment-1" });
    mocks.appointmentServiceCreateMany.mockResolvedValue({ count: 1 });
    mocks.publicBookedSlotCreate.mockResolvedValue({ id: "slot-1" });
    mocks.giftCardUpdateMany.mockResolvedValue({ count: 1 });
    mocks.serviceUpdate.mockResolvedValue({});
  });

  it("atomically stores partial usage while keeping the card confirmed", async () => {
    await executeBookingTransaction(params);

    expect(mocks.giftCardUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "gift-card-1",
          businessId: "business-1",
          status: "confirmed",
          isUsed: false,
          updatedAt: cardUpdatedAt,
        },
        data: expect.objectContaining({
          status: "confirmed",
          isUsed: false,
          includedServices: params.publicGiftCardRedemption.updatedIncludedServices,
        }),
      }),
    );
  });

  it("rolls back the booking when another request already redeemed the card", async () => {
    mocks.giftCardUpdateMany.mockResolvedValue({ count: 0 });

    await expect(executeBookingTransaction(params)).rejects.toThrow(
      "Gift card was already redeemed",
    );
  });
});
