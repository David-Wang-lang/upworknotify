"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLiveTick } from "@/components/layout/app-shell";
import { api } from "@/lib/client";
import { formatLatency } from "@/lib/time";
import type { PublicAccount } from "@/types";

type Row = {
  id: string;
  profileName: string;
  clientName: string | null;
  projectTitle: string | null;
  subject: string | null;
  isTest: boolean;
  receivedAt: string;
  deliveredAt: string | null;
  deliveryStatus: string | null;
};

export default function NotificationsPage() {
  const tick = useLiveTick();
  const [rows, setRows] = useState<Row[]>([]);
  const [accounts, setAccounts] = useState<PublicAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [accountId, setAccountId] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (accountId) params.set("accountId", accountId);
    if (status) params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (q) params.set("q", q);
    void api<{ rows: Row[]; total: number }>(`/api/notifications?${params}`).then((data) => {
      setRows(data.rows);
      setTotal(data.total);
    });
  }, [tick, page, accountId, status, from, to, q]);

  useEffect(() => {
    void api<{ accounts: PublicAccount[] }>("/api/accounts").then((data) => setAccounts(data.accounts));
  }, []);

  async function retry(id: string) {
    try {
      await api(`/api/notifications/${id}/retry`, { method: "POST" });
      toast.success("Retry queued");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Retry failed");
    }
  }

  const pages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
        <p className="text-sm text-muted-foreground">History of Upwork emails and Telegram delivery.</p>
      </div>
      <div className="grid gap-2 md:grid-cols-5">
        <Input placeholder="Search" value={q} onChange={(event) => { setPage(1); setQ(event.target.value); }} />
        <select className="h-8 rounded-lg border bg-background px-2 text-sm" value={accountId} onChange={(event) => { setPage(1); setAccountId(event.target.value); }}>
          <option value="">All profiles</option>
          {accounts.map((account) => <option key={account.id} value={account.id}>{account.profileName}</option>)}
        </select>
        <select className="h-8 rounded-lg border bg-background px-2 text-sm" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}>
          <option value="">All statuses</option>
          {["pending", "processing", "sent", "retrying", "failed"].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <Input type="date" value={from} onChange={(event) => { setPage(1); setFrom(event.target.value); }} />
        <Input type="date" value={to} onChange={(event) => { setPage(1); setTo(event.target.value); }} />
      </div>
      <div className="rounded-xl bg-card ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Profile</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Received</TableHead>
              <TableHead>Latency</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={8} className="text-muted-foreground">No notifications match these filters.</TableCell></TableRow>
            )}
            {rows.map((row) => {
              const latency = row.deliveredAt ? new Date(row.deliveredAt).getTime() - new Date(row.receivedAt).getTime() : null;
              return (
                <TableRow key={row.id}>
                  <TableCell>{row.profileName}</TableCell>
                  <TableCell>{row.clientName || "—"}</TableCell>
                  <TableCell className="max-w-40 truncate">{row.projectTitle || "—"}</TableCell>
                  <TableCell className="max-w-52 truncate">
                    <span className="inline-flex items-center gap-2">
                      {row.isTest && <StatusBadge status="test" />}
                      <span className="truncate">{row.subject || "—"}</span>
                    </span>
                  </TableCell>
                  <TableCell>{new Date(row.receivedAt).toLocaleString()}</TableCell>
                  <TableCell>{formatLatency(latency)}</TableCell>
                  <TableCell><StatusBadge status={row.deliveryStatus || "pending"} /></TableCell>
                  <TableCell>
                    {row.deliveryStatus === "failed" || row.deliveryStatus === "retrying" ? (
                      <Button size="sm" variant="outline" onClick={() => void retry(row.id)}>Retry</Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} notifications</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
          <span className="self-center">{page} / {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
