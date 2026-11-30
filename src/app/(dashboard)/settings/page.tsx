"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/client";

type Settings = {
  heartbeatDelayedAfterMs: number;
  heartbeatOfflineAfterMs: number;
  maxDeliveryAttempts: number;
  logRetentionDays: number;
  notificationRetentionDays: number;
  previewRetentionDays: number;
  previewMaxChars: number;
  senderDomains: string[];
  subjectIncludes: string[];
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    void api<{ settings: Settings }>("/api/settings").then((data) => setSettings(data.settings));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!settings) return;
    try {
      const data = await api<{ settings: Settings }>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({
          ...settings,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      setSettings(data.settings);
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    }
  }

  if (!settings) return <p className="text-sm text-muted-foreground">Loading settings…</p>;

  return (
    <form className="space-y-6" onSubmit={save}>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Monitoring, retention, and the administrator password.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Monitoring</CardTitle>
          <CardDescription>Apps Script runs about once a minute. These thresholds decide when a silent account looks delayed or offline.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <NumberField label="Delayed after (ms)" value={settings.heartbeatDelayedAfterMs} onChange={(value) => setSettings({ ...settings, heartbeatDelayedAfterMs: value })} />
          <NumberField label="Offline after (ms)" value={settings.heartbeatOfflineAfterMs} onChange={(value) => setSettings({ ...settings, heartbeatOfflineAfterMs: value })} />
          <NumberField label="Max delivery attempts" value={settings.maxDeliveryAttempts} onChange={(value) => setSettings({ ...settings, maxDeliveryAttempts: value })} />
          <NumberField label="Preview max characters" value={settings.previewMaxChars} onChange={(value) => setSettings({ ...settings, previewMaxChars: value })} />
          <div className="space-y-2">
            <Label>Sender domains</Label>
            <Input value={settings.senderDomains.join(", ")} onChange={(event) => setSettings({ ...settings, senderDomains: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) })} />
          </div>
          <div className="space-y-2">
            <Label>Subject contains</Label>
            <Input value={settings.subjectIncludes.join(", ")} onChange={(event) => setSettings({ ...settings, subjectIncludes: event.target.value.split(",").map((item) => item.trim()).filter(Boolean) })} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Retention</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <NumberField label="Log days" value={settings.logRetentionDays} onChange={(value) => setSettings({ ...settings, logRetentionDays: value })} />
          <NumberField label="Notification days" value={settings.notificationRetentionDays} onChange={(value) => setSettings({ ...settings, notificationRetentionDays: value })} />
          <NumberField label="Preview days" value={settings.previewRetentionDays} onChange={(value) => setSettings({ ...settings, previewRetentionDays: value })} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Administrator password</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Current password</Label>
            <Input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>New password</Label>
            <Input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </div>
        </CardContent>
      </Card>
      <Button type="submit">Save settings</Button>
    </form>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}
