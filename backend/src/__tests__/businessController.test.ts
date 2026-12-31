import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

const mocks = vi.hoisted(() => ({
  businessUpdate: vi.fn(),
  ensureBusinessSlug: vi.fn(),
  updateBusinessNameAndSlug: vi.fn(),
}));

vi.mock("../lib/prisma", () => ({
  prisma: {
    business: {
      update: mocks.businessUpdate,
    },
  },
}));

vi.mock("../services/businessSlugService", () => ({
  ensureBusinessSlug: mocks.ensureBusinessSlug,
  updateBusinessNameAndSlug: mocks.updateBusinessNameAndSlug,
}));

import { updateBusinessProfile } from "../controllers/businessController";

describe("updateBusinessProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.businessUpdate.mockResolvedValue({
      id: "business-1",
      address: "123 King Fahd Road, Riyadh",
    });
  });

  it("persists the business address", async () => {
    const req = {
      businessId: "business-1",
      body: { address: "123 King Fahd Road, Riyadh" },
    } as unknown as Request;
    const res = {
      status: vi.fn(),
      json: vi.fn(),
    };
    res.status.mockReturnValue(res);

    await updateBusinessProfile(
      req,
      res as unknown as Response,
      vi.fn(),
    );

    expect(mocks.businessUpdate).toHaveBeenCalledWith({
      where: { id: "business-1" },
      data: { address: "123 King Fahd Road, Riyadh" },
    });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { id: "business-1", address: "123 King Fahd Road, Riyadh" },
      }),
    );
  });
});
