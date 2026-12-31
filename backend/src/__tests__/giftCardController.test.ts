import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  businessFindFirst: vi.fn(),
  businessFindUnique: vi.fn(),
  serviceFindMany: vi.fn(),
  packageFindFirst: vi.fn(),
  giftCardCreate: vi.fn(),
  giftCardFindMany: vi.fn(),
  notificationCreate: vi.fn(),
}));

vi.mock("../lib/prisma", () => ({
  prisma: {
    business: {
      findFirst: mocks.businessFindFirst,
      findUnique: mocks.businessFindUnique,
    },
    service: { findMany: mocks.serviceFindMany },
    package: { findFirst: mocks.packageFindFirst },
    giftCard: {
      create: mocks.giftCardCreate,
      findMany: mocks.giftCardFindMany,
    },
    notification: { create: mocks.notificationCreate },
  },
}));

vi.mock("../lib/socketio", () => ({
  getIo: vi.fn(() => ({
    to: vi.fn(() => ({ emit: vi.fn() })),
  })),
}));

import {
  createGiftCard,
  lookupGiftCardByPhone,
} from "../controllers/giftCardController";

const serviceRecord = {
  id: "service-1",
  name: "Manicure",
  nameAr: "مانيكير",
  price: 140,
  duration: 45,
  hasRest: false,
  restDuration: 0,
  allowParallel: false,
};

const response = () => {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
};

describe("gift card public endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.businessFindFirst.mockResolvedValue({ id: "business-1" });
    mocks.businessFindUnique.mockResolvedValue({
      id: "business-1",
      ownerId: "owner-1",
      country: "SA",
    });
    mocks.serviceFindMany.mockResolvedValue([serviceRecord]);
    mocks.giftCardCreate.mockImplementation(({ data }) =>
      Promise.resolve({
        id: "gift-card-1",
        ...data,
        createdAt: new Date("2026-01-01T00:00:00Z"),
      }),
    );
    mocks.notificationCreate.mockResolvedValue({
      id: "notification-1",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
  });

  it("derives gift card value and pending status from server data", async () => {
    const res = response();
    const next = vi.fn();

    await createGiftCard(
      {
        businessId: undefined,
        body: {
          businessId: "salon-slug",
          senderName: "Sender",
          senderPhone: "0500000000",
          recipientName: "Recipient",
          recipientPhone: "0501234567",
          services: [
            { id: "service-1", name: "Tampered name", price: 0.01 },
          ],
          amount: 0.01,
          totalPrice: 0.01,
          status: "confirmed",
          isUsed: true,
        },
      } as unknown as Request,
      res as unknown as Response,
      next,
    );

    const createdData = mocks.giftCardCreate.mock.calls[0][0].data;
    expect(Number(createdData.amount)).toBe(140);
    expect(createdData.status).toBe("pending");
    expect(createdData.isUsed).toBe(false);
    expect(createdData.includedServices.services[0]).toMatchObject({
      serviceId: "service-1",
      name: "Manicure",
      price: 140,
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("uses the database package price instead of a submitted amount", async () => {
    mocks.packageFindFirst.mockResolvedValue({
      id: "package-1",
      name: "Nails package",
      nameAr: "باقة أظافر",
      price: 240,
      services: [{ service: serviceRecord }],
    });
    const res = response();

    await createGiftCard(
      {
        businessId: undefined,
        body: {
          businessId: "salon-slug",
          senderName: "Sender",
          recipientName: "Recipient",
          recipientPhone: "0501234567",
          services: [{ id: "service-1", price: 0 }],
          packageId: "package-1",
          isPackage: true,
          amount: 0.01,
          status: "confirmed",
        },
      } as unknown as Request,
      res as unknown as Response,
      vi.fn(),
    );

    const createdData = mocks.giftCardCreate.mock.calls[0][0].data;
    expect(Number(createdData.amount)).toBe(240);
    expect(createdData.status).toBe("pending");
    expect(createdData.includedServices.packageId).toBe("package-1");
  });

  it("returns only required card details after an exact normalized phone match", async () => {
    mocks.giftCardFindMany.mockResolvedValue([
      {
        id: "gift-card-1",
        businessId: "business-1",
        senderName: "Sender",
        senderPhone: "0500000000",
        recipientName: "Recipient",
        recipientPhone: "+966501234567",
        amount: 140,
        message: "private message",
        status: "confirmed",
        isUsed: false,
        includedServices: {
          services: [{ id: "service-1", serviceId: "service-1" }],
          usedServiceIndexes: [],
        },
      },
    ]);
    const res = response();
    const next = vi.fn();

    await lookupGiftCardByPhone(
      {
        businessId: undefined,
        query: {
          businessId: "salon-slug",
          phone: "0501234567",
        },
      } as unknown as Request,
      res as unknown as Response,
      next,
    );

    const data = res.json.mock.calls[0][0].data;
    expect(data.id).toBe("gift-card-1");
    expect(data.recipientPhone).toBe("0501234567");
    expect(data).not.toHaveProperty("senderPhone");
    expect(data).not.toHaveProperty("message");
    expect(next).not.toHaveBeenCalled();
  });

  it("does not match a phone by its shared suffix across countries", async () => {
    mocks.giftCardFindMany.mockResolvedValue([
      {
        id: "gift-card-1",
        businessId: "business-1",
        senderName: "Sender",
        recipientName: "Recipient",
        recipientPhone: "+212501234567",
        amount: 140,
        status: "confirmed",
        isUsed: false,
        includedServices: { services: [], usedServiceIndexes: [] },
      },
    ]);
    const res = response();

    await lookupGiftCardByPhone(
      {
        businessId: undefined,
        query: { businessId: "salon-slug", phone: "0501234567" },
      } as unknown as Request,
      res as unknown as Response,
      vi.fn(),
    );

    expect(res.json.mock.calls[0][0].data).toBeNull();
  });
});
