import { randomUUID } from "node:crypto";
import { insertLog, type LogLevel } from "@/db/repositories/logs";
import { logger } from "@/lib/logger";
import { redact, redactString } from "@/lib/redact";

export function recordLog(input: {
  level: LogLevel;
  service: string;
  accountId?: string | null;
  message: string;
  metadata?: Record<string, unknown>;
}) {
  const message = redactString(input.message).slice(0, 1000);
  const metadata = input.metadata ? JSON.stringify(redact(input.metadata)).slice(0, 4000) : undefined;
  const payload = { service: input.service, accountId: input.accountId, ...(input.metadata ? { metadata: redact(input.metadata) } : {}) };
  logger[input.level](payload, message);
  if (input.level === "debug") return;
  try {
    insertLog({
      id: randomUUID(),
      level: input.level,
      service: input.service,
      accountId: input.accountId,
      message,
      metadata,
    });
  } catch (error) {
    logger.error({ err: error instanceof Error ? error.message : "log write failed" }, "Failed to persist system log");
  }
}
