import type { AccountHealth } from "@/types";

export function accountHealth(input: {
  enabled: boolean;
  lastHeartbeatAt: string | null;
  lastError: string | null;
  delayedAfterMs: number;
  offlineAfterMs: number;
  now?: number;
}): AccountHealth {
  if (!input.enabled) return "disabled";
  if (!input.lastHeartbeatAt) return "pending_setup";
  const age = (input.now ?? Date.now()) - new Date(input.lastHeartbeatAt).getTime();
  if (!Number.isFinite(age)) return "pending_setup";
  const offlineAfter = Math.max(input.offlineAfterMs, input.delayedAfterMs + 1);
  if (age >= offlineAfter) return "offline";
  if (age >= input.delayedAfterMs) return "delayed";
  if (input.lastError) return "error";
  return "active";
}
