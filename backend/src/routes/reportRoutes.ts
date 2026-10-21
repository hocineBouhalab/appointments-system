import { Router } from "express";
import {
  getReportSummary,
  getMonthlyReport,
  getTopServices,
  getServiceBreakdown,
} from "../controllers/reportController";
import { protect } from "../middlewares/protect";
import asyncHandler from "../utils/assyncWrapper";

const router = Router();

router.use(protect);

// Dashboard summary (revenue, appointments, clients, avg)
router.get("/summary", asyncHandler(getReportSummary));

// Monthly chart data (revenue + appointments + clients per month)
router.get("/monthly", asyncHandler(getMonthlyReport));

// Top services by booking count and revenue
router.get("/top-services", asyncHandler(getTopServices));

// Detailed service breakdown with percentages
router.get("/service-breakdown", asyncHandler(getServiceBreakdown));

export default router;
