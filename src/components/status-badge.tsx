import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

const labels: Record<string, string> = {
  pending_setup: "Pending setup",
  active: "Active",
  delayed: "Delayed",
  offline: "Offline",
  error: "Error",
  disabled: "Disabled",
  pending: "Pending",
  processing: "Processing",
  sent: "Sent",
  retrying: "Retrying",
  failed: "Failed",
  online: "Online",
  test: "Test",
};

const tones: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  sent: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  online: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  pending_setup: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  delayed: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  pending: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  retrying: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  processing: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  test: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  error: "bg-destructive/10 text-destructive",
  failed: "bg-destructive/10 text-destructive",
  offline: "bg-destructive/10 text-destructive",
  disabled: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("border-transparent capitalize", tones[status])}>
      <span className="size-1.5 rounded-full bg-current" />
      {labels[status] ?? status}
    </Badge>
  );
}
