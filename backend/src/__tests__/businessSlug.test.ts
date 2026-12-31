import { describe, expect, it } from "vitest";
import { createBusinessSlug } from "../utils/businessSlug";

describe("createBusinessSlug", () => {
  it("normalizes salon names into URL-friendly slugs", () => {
    expect(createBusinessSlug("Nexus Beauty Lounge", "business-123")).toBe(
      "nexus-beauty-lounge",
    );
    expect(createBusinessSlug("  Café & Nails  ", "business-123")).toBe(
      "cafe-nails",
    );
  });

  it("preserves Arabic salon names as valid Unicode slugs", () => {
    expect(createBusinessSlug("صالون الجمال", "8bda0b9e-abcd")).toBe(
      "صالون-الجمال",
    );
  });

  it("uses a stable ID-based fallback when the name has no letters or numbers", () => {
    expect(createBusinessSlug("✨", "8bda0b9e-abcd")).toBe(
      "salon-8bda0b9eabcd",
    );
    expect(createBusinessSlug(null, "1234-5678")).toBe("salon-12345678");
  });
});
