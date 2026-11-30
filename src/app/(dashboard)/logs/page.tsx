"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLiveTick } from "@/components/layout/app-shell";
import { api } from "@/lib/client";

type LogRow = {
  id: string;
  level: string;
  service: string;
  accountId: string | null;
  message: string;
  createdAt: string;
};

export default function LogsPage() {
  const tick = useLiveTick();
  const [rows, setRows] = useState<LogRow[]>([]);
  const [level, setLevel] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ pageSize: "80" });
    if (level) params.set("level", level);
    if (q) params.set("q", q);
    void api<{ rows: LogRow[] }>(`/api/logs?${params}`).then((data) => setRows(data.rows));
  }, [tick, level, q]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Logs</h1>
        <p className="text-sm text-muted-foreground">Connection, parser, and delivery events. Credentials are not stored here.</p>
      </div>
      <div className="flex gap-2">
        <Input placeholder="Search" value={q} onChange={(event) => setQ(event.target.value)} />
        <select className="h-8 rounded-lg border bg-background px-2 text-sm" value={level} onChange={(event) => setLevel(event.target.value)}>
          <option value="">All levels</option>
          {["info", "warn", "error"].map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </div>
      <div className="rounded-xl bg-card ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time</TableHead>
              <TableHead>Level</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Message</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground">No log events yet.</TableCell></TableRow>}
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap">{new Date(row.createdAt).toLocaleString()}</TableCell>
                <TableCell>{row.level}</TableCell>
                <TableCell>{row.service}</TableCell>
                <TableCell>{row.message}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
