/**
 * @file api.auth.test.ts
 * @description Integration tests for authentication API endpoints.
 * Tests login, token refresh, and protected route access.
 *
 * Requirements: Backend server + PostgreSQL + Redis must be running.
 * Run: docker compose up -d → npx prisma db seed → npm test
 *
 * Demo credentials (after seeding): demo@nexus.com / Password123!
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

// We import the app (Express instance) directly — no need to start a listening server.
// server.ts calls httpServer.listen(), so we import the express app separately.
// Since server.ts doesn't export `app`, we construct it via the same pattern.
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { globalError } from "../utils/globalError";
import appError from "../utils/appError";
import authRoutes from "../routes/authRoutes";

// Minimal app instance for auth tests (no Socket.IO, no rate limiter)
const app = express();
app.use(helmet());
app.use(cookieParser());
app.use(cors({ credentials: true }));
app.use(express.json());
app.use("/api/v1/auth", authRoutes);
app.all("{*path}", (_req, _res, next) => {
  next(new appError("Not found", 404));
});
app.use(globalError);

const DEMO_EMAIL = "demo@nexus.com";
const DEMO_PASSWORD = "Password123!";

describe("POST /api/v1/auth/login", () => {
  it("returns 200 and sets access_token cookie with valid credentials", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    });
    expect(res.status).toBe(200);
    // Cookie should be set (HttpOnly)
    const cookies = res.headers["set-cookie"] as string[] | string | undefined;
    const cookieStr = Array.isArray(cookies) ? cookies.join(";") : (cookies ?? "");
    expect(cookieStr).toContain("access_token");
  });

  it("returns 401 with wrong password", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      email: DEMO_EMAIL,
      password: "WrongPassword!",
    });
    expect(res.status).toBe(401);
  });

  it("returns 400 or 401 with missing email field", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      password: DEMO_PASSWORD,
    });
    expect([400, 401]).toContain(res.status);
  });

  it("returns 400 with invalid email format", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      email: "not-an-email",
      password: DEMO_PASSWORD,
    });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/v1/auth/register", () => {
  it("returns 400 when registering with an existing email", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      businessName: "Test Salon",
    });
    // Should fail because demo@nexus.com already exists
    expect([400, 409]).toContain(res.status);
  });

  it("returns 400 when password is too short", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      email: "new_test_user_xyz@example.com",
      password: "123",
      businessName: "Test",
    });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/v1/auth/me (protected route)", () => {
  let authCookie: string;

  beforeAll(async () => {
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    });
    const cookies = loginRes.headers["set-cookie"] as string[] | string | undefined;
    authCookie = Array.isArray(cookies) ? cookies.join(";") : (cookies ?? "");
  });

  it("returns 200 and user info when authenticated", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", authCookie);
    expect(res.status).toBe(200);
    // API returns { status: 'success', data: { user: {...} } } or similar
    const emailFromBody =
      res.body?.email ??
      res.body?.data?.email ??
      res.body?.data?.user?.email ??
      res.body?.user?.email;
    expect(emailFromBody).toBe(DEMO_EMAIL);
  });

  it("returns 401 when no token provided", async () => {
    const res = await request(app).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
  });
});
