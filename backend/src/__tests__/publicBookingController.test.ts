import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  businessFindFirst: vi.fn(),
  businessFindUnique: vi.fn(),
  validateBookingConstraints: vi.fn(),
  calculateBookingPrice: vi.fn(),
  resolveBookingClient: vi.fn(),
  resolveBookingItems: vi.fn(),
  resolvePublicGiftCard: vi.fn(),
  executeBookingTransaction: vi.fn(),
  notifyOwnerOfNewBooking: vi.fn(),
  withBookingLock: vi.fn(),
  getBusinessLoyaltyConfig: vi.fn(),
  findClientByPhoneOrId: vi.fn(),
  getClientActualVisits: vi.fn(),
  evaluateQualifyingLoyaltyTier: vi.fn(),
  getNextLoyaltyTier: vi.fn(),
}));

vi.mock("../lib/prisma", () => ({
  prisma: {
    business: {
      findFirst: mocks.businessFindFirst,
      findUnique: mocks.businessFindUnique,
    },
  },
}));

vi.mock("../services/availabilityService", () => ({
  validateBookingConstraints: mocks.validateBookingConstraints,
}));

vi.mock("../services/pricingService", () => ({
  calculateBookingPrice: mocks.calculateBookingPrice,
}));

vi.mock("../services/bookingPipelineService", () => ({
  resolveBookingClient: mocks.resolveBookingClient,
  resolveBookingItems: mocks.resolveBookingItems,
  resolvePublicGiftCard: mocks.resolvePublicGiftCard,
  executeBookingTransaction: mocks.executeBookingTransaction,
  notifyOwnerOfNewBooking: mocks.notifyOwnerOfNewBooking,
}));

vi.mock("../utils/distributedLock", () => ({
  withBookingLock: mocks.withBookingLock,
}));

vi.mock("../services/loyaltyService", () => ({
  getBusinessLoyaltyConfig: mocks.getBusinessLoyaltyConfig,
  findClientByPhoneOrId: mocks.findClientByPhoneOrId,
  getClientActualVisits: mocks.getClientActualVisits,
  evaluateQualifyingLoyaltyTier: mocks.evaluateQualifyingLoyaltyTier,
  getNextLoyaltyTier: mocks.getNextLoyaltyTier,
}));

import {
  createPublicBooking,
  getPublicLoyaltyStatus,
} from "../controllers/publicBookingController";

const response = () => {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
};

describe("public booking controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.businessFindFirst.mockResolvedValue({ id: "business-1" });
    mocks.businessFindUnique.mockResolvedValue({
      id: "business-1",
      country: "SA",
      promoCodeEnabled: true,
    });
    mocks.withBookingLock.mockImplementation(
      (_businessId, _date, _time, callback) => callback(),
    );
    mocks.resolveBookingClient.mockResolvedValue({
      id: "client-1",
      name: "Recipient",
      phone: "0501234567",
      visitCount: 0,
    });
    mocks.resolveBookingItems.mockResolvedValue({
      targetPackage: null,
      servicesToBook: [
        {
          serviceId: "service-1",
          serviceName: "Manicure",
          workerId: null,
          quantity: 1,
          price: 140,
          duration: 45,
        },
      ],
      dbServices: [],
    });
    mocks.resolvePublicGiftCard.mockResolvedValue({
      card: {
        id: "gift-card-1",
        amount: 140,
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      redemption: {
        coversServices: true,
        updatedIncludedServices: {
          services: [{ id: "service-1" }],
          usedServiceIndexes: [0],
        },
        isFullyUsed: true,
      },
    });
    mocks.validateBookingConstraints.mockResolvedValue({
      totalDuration: 45,
    });
    mocks.executeBookingTransaction.mockResolvedValue({
      id: "appointment-1",
      date: "2026-01-05",
      time: "10:00",
      duration: 45,
      status: "pending",
      price: 0,
      services: [],
    });

    mocks.getBusinessLoyaltyConfig.mockResolvedValue({
      enabled: true,
      tiers: [],
    });
    mocks.findClientByPhoneOrId.mockResolvedValue({
      id: "client-1",
      totalSpent: 1234,
    });
    mocks.getClientActualVisits.mockResolvedValue(3);
    mocks.evaluateQualifyingLoyaltyTier.mockReturnValue({ name: "Gold" });
    mocks.getNextLoyaltyTier.mockReturnValue({
      nextTier: null,
      visitsNeeded: 0,
    });
  });

  it("verifies and consumes the gift card as part of the booking transaction", async () => {
    const res = response();

    await createPublicBooking(
      {
        params: { businessId: "salon-slug" },
        body: {
          date: "2026-01-05",
          time: "10:00",
          clientName: "Recipient",
          clientPhone: "0501234567",
          services: [{ serviceId: "service-1" }],
          giftCardId: "gift-card-1",
          giftCardServiceIndexes: [0],
        },
      } as unknown as Request,
      res as unknown as Response,
      vi.fn(),
    );

    expect(mocks.resolvePublicGiftCard).toHaveBeenCalledWith(
      expect.objectContaining({
        businessId: "business-1",
        giftCardId: "gift-card-1",
        recipientPhone: "0501234567",
        serviceIndexes: [0],
      }),
    );
    expect(mocks.executeBookingTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        finalPrice: 0,
        discountAmount: 140,
        verifiedGiftCard: expect.objectContaining({ id: "gift-card-1" }),
        publicGiftCardRedemption: expect.objectContaining({
          isFullyUsed: true,
        }),
      }),
    );
    expect(mocks.calculateBookingPrice).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it("does not expose total spending in public loyalty status", async () => {
    const res = response();

    await getPublicLoyaltyStatus(
      {
        params: { businessId: "salon-slug" },
        query: { phone: "0501234567" },
      } as unknown as Request,
      res as unknown as Response,
      vi.fn(),
    );

    const data = res.json.mock.calls[0][0].data;
    expect(data.visits).toBe(3);
    expect(data.currentTier.name).toBe("Gold");
    expect(data).not.toHaveProperty("totalSpent");
  });
});
