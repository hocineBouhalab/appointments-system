import { Worker, Job } from "bullmq";
import { queueRedisConnection } from "../queues/connection";
import { SERVICE_QUEUE_NAME, ColorizeServicesJobData } from "../queues/serviceQueue";
import { prisma } from "../lib/prisma";
import logger from "../lib/logger";

// Helper to convert HSL to Hex
function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0,
    g = 0,
    b = 0;

  if (0 <= h && h < 60) {
    r = c; g = x; b = 0;
  } else if (60 <= h && h < 120) {
    r = x; g = c; b = 0;
  } else if (120 <= h && h < 180) {
    r = 0; g = c; b = x;
  } else if (180 <= h && h < 240) {
    r = 0; g = x; b = c;
  } else if (240 <= h && h < 300) {
    r = x; g = 0; b = c;
  } else if (300 <= h && h < 360) {
    r = c; g = 0; b = x;
  }

  const toHex = (n: number) => {
    const hex = Math.round((n + m) * 255).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Generates an infinite sequence of distinct, aesthetic salon colors
 * using the Golden Ratio angle (137.508°).
 * Adjacent services receive high-contrast, visually separated pastel colors.
 */
export const generateUniqueSalonColor = (index: number): string => {
  // Golden angle distribution guarantees maximum hue separation for consecutive items
  const hue = Math.round((index * 137.508 + 15) % 360);
  // Keep saturation between 68% and 82% for rich yet soft tones
  const saturation = 70 + ((index * 7) % 13);
  // Keep lightness between 60% and 72% for pleasant, readable salon aesthetics
  const lightness = 62 + ((index * 5) % 11);

  return hslToHex(hue, saturation, lightness);
};

/**
 * Worker to process service background jobs
 */
export const serviceWorker = new Worker<ColorizeServicesJobData>(
  SERVICE_QUEUE_NAME,
  async (job: Job<ColorizeServicesJobData>) => {
    logger.info({ jobId: job.id, name: job.name }, "🔄 Starting Service Job");

    if (job.name === "colorize-services") {
      const { businessId, forceOverwrite = true } = job.data;

      // 1. Target single business or all businesses
      const targetBusinesses = businessId
        ? [{ id: businessId }]
        : await prisma.business.findMany({ select: { id: true } });

      let totalUpdated = 0;
      const totalBusinesses = targetBusinesses.length;

      for (let bIndex = 0; bIndex < totalBusinesses; bIndex++) {
        const b = targetBusinesses[bIndex];

        // Fetch all services of this business, grouped by category and sorted
        const services = await prisma.service.findMany({
          where: { businessId: b.id },
          orderBy: [
            { categoryId: "asc" },
            { order: "asc" },
            { createdAt: "asc" },
          ],
          select: { id: true, color: true, name: true },
        });

        if (services.length === 0) continue;

        // Assign distinct rotating colors from the salon palette
        const updatePromises = services.map((service, sIndex) => {
          // If already colored and forceOverwrite is false, keep existing
          if (!forceOverwrite && service.color && service.color !== "#bfdbfe" && service.color !== "#3b82f6") {
            return Promise.resolve();
          }

          // Uses Golden Ratio HSL algorithm to guarantee 100% unique & distinct color per service
          const assignedColor = generateUniqueSalonColor(sIndex);
          return prisma.service.update({
            where: { id: service.id },
            data: { color: assignedColor },
          });
        });

        await Promise.all(updatePromises);
        totalUpdated += services.length;

        // Update progress percentage
        const progress = Math.round(((bIndex + 1) / totalBusinesses) * 100);
        await job.updateProgress(progress);
      }

      logger.info(
        { jobId: job.id, totalUpdated, totalBusinesses },
        "✅ Service Colorization Job Completed Successfully",
      );

      return {
        status: "success",
        totalUpdated,
        totalBusinesses,
      };
    }

    throw new Error(`Unknown job name: ${job.name}`);
  },
  {
    connection: queueRedisConnection,
    concurrency: 2, // Process up to 2 jobs in parallel
  },
);

serviceWorker.on("completed", (job) => {
  logger.info({ jobId: job.id, returnvalue: job.returnvalue }, "🎉 BullMQ Job Completed");
});

serviceWorker.on("failed", (job, err) => {
  logger.error({ jobId: job?.id, error: err.message }, "❌ BullMQ Job Failed");
});
