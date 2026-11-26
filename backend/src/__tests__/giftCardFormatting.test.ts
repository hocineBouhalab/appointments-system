import { describe, expect, it } from "vitest";
import { formatGiftCardResponse } from "../controllers/giftCardController";

describe("formatGiftCardResponse", () => {
  it("normalizes legacy service IDs and resolves names from the business catalog", () => {
    const result = formatGiftCardResponse(
      {
        id: "gift-card-1",
        amount: "250",
        includedServices: {
          services: ["firebase-service-1", { serviceId: "service-2" }],
          usedServiceIndexes: [],
        },
      },
      new Map([
        ["firebase-service-1", { name: "Haircut", nameAr: "قص شعر" }],
        ["service-2", { name: "Color", nameAr: null }],
      ]),
    );

    expect(result.services).toEqual([
      {
        id: "firebase-service-1",
        serviceId: "firebase-service-1",
        name: "Haircut",
        name_ar: "قص شعر",
      },
      {
        serviceId: "service-2",
        id: "service-2",
        name: "Color",
        name_ar: null,
      },
    ]);
  });

  it("preserves names on legacy service objects when the catalog has no match", () => {
    const result = formatGiftCardResponse({
      includedServices: [{ serviceName: "Massage" }],
    });

    expect(result.services[0].name).toBe("Massage");
  });
});
