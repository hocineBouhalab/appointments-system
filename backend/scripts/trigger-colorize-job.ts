import "dotenv/config";
import { QueueEvents } from "bullmq";
import {
  enqueueColorizeServicesJob,
  SERVICE_QUEUE_NAME,
} from "../src/queues/serviceQueue";
import { queueRedisConnection } from "../src/queues/connection";

async function main() {
  const args = process.argv.slice(2);
  const targetBusinessId = args[0] && args[0] !== "all" ? args[0] : undefined;

  console.log("==================================================");
  console.log("🎨 Triggering BullMQ Service Colorization Job");
  console.log("==================================================");
  console.log(
    `Target: ${targetBusinessId ? `Business ID: ${targetBusinessId}` : "All Businesses"}`,
  );

  const queueEvents = new QueueEvents(SERVICE_QUEUE_NAME, {
    connection: queueRedisConnection,
  });

  const job = await enqueueColorizeServicesJob({
    businessId: targetBusinessId,
    forceOverwrite: true,
  });

  console.log(`🚀 Job enqueued successfully! Job ID: ${job.id}`);
  console.log("⏳ Waiting for worker to process job...");

  queueEvents.on("progress", ({ jobId, data }) => {
    if (jobId === job.id) {
      console.log(`📊 Progress: ${data}%`);
    }
  });

  try {
    const result = await job.waitUntilFinished(queueEvents, 60000); // 60s timeout
    console.log("==================================================");
    console.log("🎉 Job Completed Successfully!");
    console.log("Output:", JSON.stringify(result, null, 2));
    console.log("==================================================");
  } catch (err: any) {
    console.error("❌ Job failed or timed out:", err.message);
  } finally {
    await queueEvents.close();
    await queueRedisConnection.quit();
    process.exit(0);
  }
}

main().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});
