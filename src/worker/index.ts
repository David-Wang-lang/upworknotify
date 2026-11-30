import { closeDb } from "@/db";
import { errorText } from "@/lib/errors";
import { recordLog } from "@/lib/system-log";
import { startDeliveryProcessor } from "@/worker/delivery-processor";
import { startHeartbeat } from "@/worker/heartbeat";
import { startMaintenance } from "@/worker/reconciliation";

async function main() {
  const stopHeartbeat = startHeartbeat();
  const stopDelivery = startDeliveryProcessor();
  const stopMaintenance = startMaintenance();
  recordLog({ level: "info", service: "worker", message: "Worker started" });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    recordLog({ level: "info", service: "worker", message: "Worker shutting down", metadata: { signal } });
    await stopDelivery();
    stopMaintenance();
    stopHeartbeat();
    closeDb();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("uncaughtException", (error) => {
    recordLog({
      level: "error",
      service: "worker",
      message: "Uncaught worker exception",
      metadata: { error: errorText(error) },
    });
  });
}

main().catch((error: unknown) => {
  console.error(errorText(error));
  process.exit(1);
});
