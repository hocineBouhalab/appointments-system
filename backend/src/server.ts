import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { setupSocketIo } from "./lib/socketio";
import { createServer } from "http";
import { globalLimiter } from "./middlewares/rateLimiter";
import { requestLogger } from "./middlewares/requestLogger";
import { globalError } from "./utils/globalError";
import appError from "./utils/appError";
import healthRouter from "./middlewares/health";
import authRoutes from "./routes/authRoutes";
import categoryRoutes from "./routes/categoryRoutes";
import workerRoutes from "./routes/workerRoutes";
import serviceRoutes from "./routes/serviceRoutes";
import clientRoutes from "./routes/clientRoutes";
import businessRoutes from "./routes/businessRoutes";
import offerRoutes from "./routes/offerRoutes";
import packageRoutes from "./routes/packageRoutes";
import giftCardRoutes from "./routes/giftCardRoutes";
import loyaltyRoutes from "./routes/loyaltyRoutes";
import appointmentRoutes from "./routes/appointmentRoutes";
import notificationRoutes from "./routes/notificationRoutes";
import reportRoutes from "./routes/reportRoutes";
import publicBookingRoutes from "./routes/publicBookingRoutes";
import superAdminRoutes from "./routes/superAdminRoutes";
import { initWorkers, closeWorkers } from "./workers";

const app = express();
const httpServer = createServer(app);
setupSocketIo(httpServer);

// Middlewares
app.use(helmet());
app.use(requestLogger);
app.use(cookieParser());
// Multi-origin CORS support (e.g. for Vercel preview URLs + custom domain)
const rawClientUrls = process.env.CLIENT_URL || "http://localhost:5173";
const allowedOrigins = rawClientUrls.split(",").map((s) => s.trim().replace(/\/$/, ""));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalizedOrigin = origin.trim().replace(/\/$/, "");
      const isAllowed =
        allowedOrigins.includes("*") ||
        allowedOrigins.includes(normalizedOrigin);
      return callback(null, isAllowed);
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(globalLimiter);

// Health check
app.use("/api/health", healthRouter);

// Public Routes (no authentication required)
app.use("/api/v1/public", publicBookingRoutes);

// Protected API Routes (supports both singular and plural for maximum client compatibility)
app.use(["/api/v1/auth"], authRoutes);
app.use(["/api/v1/category", "/api/v1/categories"], categoryRoutes);
app.use(["/api/v1/worker", "/api/v1/workers"], workerRoutes);
app.use(["/api/v1/service", "/api/v1/services"], serviceRoutes);
app.use(["/api/v1/client", "/api/v1/clients"], clientRoutes);
app.use(["/api/v1/business", "/api/v1/businesses"], businessRoutes);
app.use(["/api/v1/offer", "/api/v1/offers"], offerRoutes);
app.use(["/api/v1/package", "/api/v1/packages"], packageRoutes);
app.use(["/api/v1/giftcard", "/api/v1/giftcards", "/api/v1/gift-cards"], giftCardRoutes);
app.use(["/api/v1/loyalty"], loyaltyRoutes);
app.use(["/api/v1/appointment", "/api/v1/appointments"], appointmentRoutes);
app.use(["/api/v1/notification", "/api/v1/notifications"], notificationRoutes);
app.use(["/api/v1/report", "/api/v1/reports"], reportRoutes);
app.use("/api/v1/superadmin", superAdminRoutes);

// 404 Handler
app.all("{*path}", (req, res, next) => {
  next(new appError(`Cannot find ${req.originalUrl} on this server`, 404));
});

// Global Error Handler
app.use(globalError);

const PORT = process.env.PORT || 5001;

httpServer.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  // Initialize BullMQ Workers for background processing
  try {
    initWorkers();
  } catch (err) {
    console.warn("⚠️ Failed to initialize background workers:", err);
  }
});

// Graceful Shutdown
const handleShutdown = async (signal: string) => {
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
  try {
    await closeWorkers();
  } catch (_) {}

  httpServer.close(() => {
    console.log("👋 HTTP server closed. Goodbye!");
    process.exit(0);
  });
};

process.on("SIGTERM", () => handleShutdown("SIGTERM"));
process.on("SIGINT", () => handleShutdown("SIGINT"));
