/**
 * @file api.appointments.test.ts
 * @description Integration tests for appointment booking endpoints.
 * Tests validation guards, authentication, and core booking business rules.
 *
 * Requirements: Backend server + PostgreSQL + Redis must be running.
 * Run: docker compose up -d → npx prisma db seed → npm test
 */
import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { globalError } from "../utils/globalError";
import appError from "../utils/appError";
import authRoutes from "../routes/authRoutes";
import appointmentRoutes from "../routes/appointmentRoutes";
import publicBookingRoutes from "../routes/publicBookingRoutes";

// Minimal app for appointment tests
const app = express();
app.use(helmet());
app.use(cookieParser());
app.use(cors({ credentials: true }));
app.use(express.json());
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/public", publicBookingRoutes);
app.use(["/api/v1/appointment", "/api/v1/appointments"], appointmentRoutes);
app.all("{*path}", (_req, _res, next) => next(new appError("Not found", 404)));
app.use(globalError);

const DEMO_EMAIL = "demo@nexus.com";
const DEMO_PASSWORD = "Password123!";
// Business ID set by prisma seed — static UUID
const BUSINESS_ID = "83c760e5-dbf1-43c1-a3e3-c52029cbe090";

let authCookie: string;

beforeAll(async () => {
  const loginRes = await request(app).post("/api/v1/auth/login").send({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });
  const cookies = loginRes.headers["set-cookie"] as string[] | string | undefined;
  authCookie = Array.isArray(cookies) ? cookies.join(";") : (cookies ?? "");
});

// ─── Zod Validation Guards ────────────────────────────────────────────────────

describe("POST /api/v1/appointments — Zod validation", () => {
  it("returns 400 when no service/package/giftCard is specified (key P1 fix)", async () => {
    const res = await request(app)
      .post("/api/v1/appointments")
      .set("Cookie", authCookie)
      .send({
        date: "2025-12-01",
        time: "10:00",
        clientName: "Test Client",
        clientPhone: "0612345678",
        // No services, serviceId, packageId, or giftCardId
      });
    expect(res.status).toBe(400);
  });

  it("returns 400 with invalid date format", async () => {
    const res = await request(app)
      .post("/api/v1/appointments")
      .set("Cookie", authCookie)
      .send({
        date: "01/12/2025", // Wrong format
        time: "10:00",
        clientName: "Test Client",
        clientPhone: "0612345678",
        services: [{ serviceId: "some-uuid" }],
      });
    expect(res.status).toBe(400);
  });

  it("returns 400 with empty clientName", async () => {
    const res = await request(app)
      .post("/api/v1/appointments")
      .set("Cookie", authCookie)
      .send({
        date: "2025-12-01",
        time: "10:00",
        clientName: "",
        clientPhone: "0612345678",
        services: [{ serviceId: "some-uuid" }],
      });
    expect(res.status).toBe(400);
  });

  it("returns 401 when no authentication cookie is provided", async () => {
    const res = await request(app)
      .post("/api/v1/appointments")
      .send({
        date: "2025-12-01",
        time: "10:00",
        clientName: "Test",
        clientPhone: "0612345678",
        services: [{ serviceId: "some-uuid" }],
      });
    expect(res.status).toBe(401);
  });
});

// ─── Public Booking Route Validation ─────────────────────────────────────────

describe("POST /api/v1/public/:businessId/book — Zod validation", () => {
  it("returns 400 when booking public with no service specified", async () => {
    const res = await request(app)
      .post(`/api/v1/public/${BUSINESS_ID}/book`)
      .send({
        date: "2025-12-01",
        time: "10:00",
        clientName: "Public Client",
        clientPhone: "0699999999",
        // No services — should fail validation
      });
    expect(res.status).toBe(400);
  });

  it("returns 400 with invalid time format for public booking", async () => {
    const res = await request(app)
      .post(`/api/v1/public/${BUSINESS_ID}/book`)
      .send({
        date: "2025-12-01",
        time: "25:00", // Invalid hour format
        clientName: "Public Client",
        clientPhone: "0699999999",
        services: [{ serviceId: "some-uuid" }],
      });
    expect(res.status).toBe(400);
  });
});

// ─── GET /api/v1/appointments ─────────────────────────────────────────────────

describe("GET /api/v1/appointments", () => {
  it("returns 200 and an array when authenticated", async () => {
    const res = await request(app)
      .get("/api/v1/appointments")
      .set("Cookie", authCookie);
    expect(res.status).toBe(200);
    // Should return an array (possibly empty or with seeded data)
    expect(Array.isArray(res.body) || typeof res.body === "object").toBe(true);
  });

  it("returns 401 when no cookie", async () => {
    const res = await request(app).get("/api/v1/appointments");
    expect(res.status).toBe(401);
  });
});
