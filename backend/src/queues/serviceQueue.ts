import { Queue } from "bullmq";
import { queueRedisConnection } from "./connection";

export interface ColorizeServicesJobData {
  businessId?: string;
  forceOverwrite?: boolean;
}

export const SERVICE_QUEUE_NAME = "service-queue";

export const serviceQueue = new Queue(SERVICE_QUEUE_NAME, {
  connection: queueRedisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 2000,
    },
    removeOnComplete: {
      count: 100, // Keep last 100 completed jobs
    },
    removeOnFail: {
      count: 200, // Keep last 200 failed jobs for debugging
    },
  },
});

/**
 * Helper to dispatch service colorization to background queue
 */
export const enqueueColorizeServicesJob = async (
  data: ColorizeServicesJobData = {},
) => {
  return await serviceQueue.add("colorize-services", data, {
    jobId: data.businessId
      ? `colorize-services-${data.businessId}-${Date.now()}`
      : `colorize-services-all-${Date.now()}`,
  });
};
