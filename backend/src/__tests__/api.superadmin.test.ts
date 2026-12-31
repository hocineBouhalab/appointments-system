import { describe, expect, it, vi } from "vitest";
import express from "express";
import cookieParser from "cookie-parser";
import supertest from "supertest";

vi.mock("../lib/redis", () => ({
  redis: { exists: vi.fn() },
}));

import superAdminRoutes from "../routes/superAdminRoutes";
import { globalError } from "../utils/globalError";
import { businessIdParamsSchema } from "../validations/superAdminValidation";

const app = express();
app.use(cookieParser());
app.use(express.json());
app.use("/api/v1/superadmin", superAdminRoutes);
app.use(globalError);

describe("superadmin API access", () => {
  it("rejects unauthenticated platform overview requests", async () => {
    const response = await supertest(app).get("/api/v1/superadmin/overview");

    expect(response.status).toBe(401);
  });

  it("accepts existing non-UUID business identifiers", () => {
    expect(() =>
      businessIdParamsSchema.parse({
        params: { businessId: "ZgTUxruZo5VzeAWAQhVkgCKBP7E2" },
      }),
    ).not.toThrow();
  });

  it("rejects empty business identifiers", () => {
    expect(() =>
      businessIdParamsSchema.parse({ params: { businessId: "" } }),
    ).toThrow();
  });
});
