import { getConfig } from "@/lib/config";
import { recordLog } from "@/lib/system-log";
import { errorText } from "@/lib/errors";
import { processDueDeliveries, waitForDelivery, wakeDelivery } from "@/services/telegram/delivery-service";

export function startDeliveryProcessor() {
  let stopped = false;
  const loop = (async () => {
    while (!stopped) {
      try {
        await processDueDeliveries();
      } catch (error) {
        recordLog({
          level: "error",
          service: "telegram",
          message: "Delivery processor failed",
          metadata: { error: errorText(error) },
        });
      }
      if (stopped) break;
      await waitForDelivery(getConfig().outboxPollIntervalMs);
    }
  })();

  return async () => {
    stopped = true;
    wakeDelivery();
    await loop;
  };
}
