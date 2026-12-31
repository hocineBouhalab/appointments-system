import { describe, expect, it } from "vitest";
import { updateBusinessProfileSchema } from "../validations/businessValidation";

describe("business profile address validation", () => {
  it("trims and accepts a full address", () => {
    const parsed = updateBusinessProfileSchema.parse({
      body: { address: "  123 King Fahd Road, Riyadh  " },
    });

    expect(parsed.body.address).toBe("123 King Fahd Road, Riyadh");
  });

  it("converts an empty address to null", () => {
    const parsed = updateBusinessProfileSchema.parse({
      body: { address: "" },
    });

    expect(parsed.body.address).toBeNull();
  });
});
