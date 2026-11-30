"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { useLiveTick } from "@/components/layout/app-shell";
import { api } from "@/lib/client";
import { formatLatency } from "@/lib/time";
import type { PublicAccount } from "@/types";

type Snapshot = {
  totalAccounts: number;
  active: number;
  pendingSetup: number;
  attention: number;
  disabled: number;
  messagesToday: number;
  deliveredToday: number;
  failedToday: number;
  averageLatencyMs: number | null;
  worker: { status: "online" | "offline" };
  accounts: PublicAccount[];
  recent: Array<{
    id: string;
    profileName: string;
    subject: string | null;
    clientName: string | null;
    receivedAt: string;
    deliveredAt: string | null;
    deliveryStatus: string | null;
  }>;
  activity: Array<{ date: string; count: number }>;
};

export default function OverviewPage() {
  const tick = useLiveTick();
  const [data, setData] = useState<Snapshot | null>(null);

  useEffect(() => {
    void api<Snapshot>("/api/dashboard").then(setData).catch(() => undefined);
  }, [tick]);

  const max = Math.max(1, ...(data?.activity.map((item) => item.count) ?? [1]));
  const stats = [
    ["Total accounts", data?.totalAccounts ?? "—"],
    ["Active", data?.active ?? "—"],
    ["Pending setup", data?.pendingSetup ?? "—"],
    ["Needs attention", data?.attention ?? "—"],
    ["Messages today", data?.messagesToday ?? "—"],
    ["Delivered", data?.deliveredToday ?? "—"],
    ["Failed", data?.failedToday ?? "—"],
    ["Average latency", data ? formatLatency(data.averageLatencyMs) : "—"],
    ["Worker", data?.worker.status ?? "—"],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground">Apps Script heartbeats, Telegram delivery, and the accounts behind each Upwork profile.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([label, value]) => (
          <Card key={String(label)} size="sm">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-semibold capitalize">{value}</CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Message activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex h-40 items-end gap-2">
              {(data?.activity ?? []).map((item) => (
                <div key={item.date} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-28 w-full items-end">
                    <div
                      className="w-full rounded-md bg-foreground/80"
                      style={{ height: `${Math.max(6, (item.count / max) * 100)}%` }}
                      title={`${item.count} messages`}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{item.date.slice(5)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Profiles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.accounts ?? []).length === 0 && <p className="text-sm text-muted-foreground">No accounts yet.</p>}
            {data?.accounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{account.profileName}</p>
                  <p className="truncate text-xs text-muted-foreground">{account.gmailAddress}</p>
                </div>
                <StatusBadge status={account.healthStatus} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Recent notifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {(data?.recent ?? []).length === 0 && <p className="text-sm text-muted-foreground">No notifications yet.</p>}
          {data?.recent.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0 last:pb-0">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.clientName || item.subject || "Upwork message"}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {item.profileName} · {new Date(item.receivedAt).toLocaleString()}
                </p>
              </div>
              <StatusBadge status={item.deliveryStatus || "pending"} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
