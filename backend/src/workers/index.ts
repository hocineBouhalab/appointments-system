import { serviceWorker } from "./serviceWorker";
import logger from "../lib/logger";

export const initWorkers = () => {
  logger.info("👷 BullMQ Workers Initialized and Listening for Jobs");
  return {
    serviceWorker,
  };
};

export const closeWorkers = async () => {
  logger.info("🛑 Gracefully shutting down BullMQ Workers...");
  try {
    await Promise.all([serviceWorker.close()]);
    logger.info("✅ All BullMQ Workers stopped cleanly");
  } catch (err: any) {
    logger.error({ err: err.message }, "Error closing BullMQ Workers");
  }
};

export * from "./serviceWorker";
