import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("../lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
  },
}));

import { updateBusinessNameAndSlug } from "../services/businessSlugService";

describe("updateBusinessNameAndSlug", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUnique.mockResolvedValue({
      id: "business-123",
      name: "Old Salon",
      slug: "old-salon",
      slugAliases: ["older-salon"],
    });
    mocks.findFirst.mockResolvedValue(null);
    mocks.update.mockImplementation(({ data }) => Promise.resolve(data));
    mocks.transaction.mockImplementation((callback) =>
      callback({
        business: {
          findFirst: mocks.findFirst,
          findUnique: mocks.findUnique,
          update: mocks.update,
        },
      }),
    );
  });

  it("updates the current slug and keeps all previous slugs as aliases", async () => {
    const updated = await updateBusinessNameAndSlug(
      "business-123",
      "New Salon",
      { name: "New Salon" },
    );

    expect(updated.slug).toBe("new-salon");
    expect(updated.slugAliases).toEqual(["older-salon", "old-salon"]);
  });

  it("adds an ID suffix when another salon already uses the generated slug", async () => {
    mocks.findFirst
      .mockResolvedValueOnce({ id: "another-business" })
      .mockResolvedValueOnce(null);

    const updated = await updateBusinessNameAndSlug(
      "business-123",
      "New Salon",
      { name: "New Salon" },
    );

    expect(updated.slug).toBe("new-salon-business123");
    expect(updated.slugAliases).toEqual(["older-salon", "old-salon"]);
  });
});
