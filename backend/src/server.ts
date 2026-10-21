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

const app = express();
const httpServer = createServer(app);
setupSocketIo(httpServer);

// Middlewares
app.use(helmet());
app.use(requestLogger);
app.use(cookieParser());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json());
app.use(globalLimiter);

// Health check
app.use("/api/health", healthRouter);

// Public Routes (no authentication required)
app.use("/api/v1/public", publicBookingRoutes);

// Protected API Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/category", categoryRoutes);
app.use("/api/v1/worker", workerRoutes);
app.use("/api/v1/service", serviceRoutes);
app.use("/api/v1/client", clientRoutes);
app.use("/api/v1/business", businessRoutes);
app.use("/api/v1/offer", offerRoutes);
app.use("/api/v1/package", packageRoutes);
app.use("/api/v1/giftcard", giftCardRoutes);
app.use("/api/v1/loyalty", loyaltyRoutes);
app.use("/api/v1/appointment", appointmentRoutes);
app.use("/api/v1/notification", notificationRoutes);
app.use("/api/v1/report", reportRoutes);

// 404 Handler
app.all("{*path}", (req, res, next) => {
  next(new appError(`Cannot find ${req.originalUrl} on this server`, 404));
});

// Global Error Handler
app.use(globalError);

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});
