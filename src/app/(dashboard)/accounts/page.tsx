"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/status-badge";
import { useLiveTick } from "@/components/layout/app-shell";
import { api } from "@/lib/client";
import type { PublicAccount } from "@/types";

type FormState = {
  profileName: string;
  gmailAddress: string;
  upworkProfileUrl: string;
  color: string;
  notes: string;
  telegramChannelId: string;
  enabled: boolean;
};

type ScriptBundle = {
  account: PublicAccount;
  apiKey: string;
  script: string;
  instructions: string[];
  webhookUrl: string;
};

const emptyForm: FormState = {
  profileName: "",
  gmailAddress: "",
  upworkProfileUrl: "",
  color: "#0f766e",
  notes: "",
  telegramChannelId: "",
  enabled: true,
};

export default function AccountsPage() {
  const tick = useLiveTick();
  const [accounts, setAccounts] = useState<PublicAccount[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PublicAccount | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [pending, setPending] = useState(false);
  const [bundle, setBundle] = useState<ScriptBundle | null>(null);
  const [setupAccount, setSetupAccount] = useState<PublicAccount | null>(null);
  const [savedKey, setSavedKey] = useState("");

  async function load() {
    const data = await api<{ accounts: PublicAccount[] }>("/api/accounts");
    setAccounts(data.accounts);
  }

  useEffect(() => {
    void api<{ accounts: PublicAccount[] }>("/api/accounts")
      .then((data) => setAccounts(data.accounts))
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not load accounts"));
  }, [tick]);

  function edit(account: PublicAccount) {
    setEditing(account);
    setForm({
      profileName: account.profileName,
      gmailAddress: account.gmailAddress,
      upworkProfileUrl: account.upworkProfileUrl ?? "",
      color: account.color ?? "#0f766e",
      notes: account.notes ?? "",
      telegramChannelId: account.telegramChannelId ?? "",
      enabled: account.enabled,
    });
    setOpen(true);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      if (editing) {
        await api(`/api/accounts/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
        setOpen(false);
        toast.success("Account updated");
      } else {
        const created = await api<{ account: PublicAccount; apiKey: string }>("/api/accounts", {
          method: "POST",
          body: JSON.stringify(form),
        });
        const script = await api<Omit<ScriptBundle, "account" | "apiKey">>(`/api/accounts/${created.account.id}/script`, {
          method: "POST",
          body: JSON.stringify({ apiKey: created.apiKey }),
        });
        setOpen(false);
        setBundle({ ...created, ...script });
        toast.success("Account added. Copy the API key now.");
      }
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the account");
    } finally {
      setPending(false);
    }
  }

  async function remove(account: PublicAccount) {
    if (!window.confirm(`Delete ${account.profileName}? Notification history for this account will be removed.`)) return;
    try {
      await api(`/api/accounts/${account.id}`, { method: "DELETE" });
      toast.success("Account deleted");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete the account");
    }
  }

  async function sendSample(account: PublicAccount) {
    try {
      await api(`/api/accounts/${account.id}/test-sample`, { method: "POST" });
      toast.success("Sample sent to Telegram");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the sample");
    }
  }

  async function useSavedKey(event: FormEvent) {
    event.preventDefault();
    if (!setupAccount) return;
    setPending(true);
    try {
      const script = await api<Omit<ScriptBundle, "account" | "apiKey">>(`/api/accounts/${setupAccount.id}/script`, {
        method: "POST",
        body: JSON.stringify({ apiKey: savedKey }),
      });
      setBundle({ account: setupAccount, apiKey: savedKey, ...script });
      setSetupAccount(null);
      setSavedKey("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not build the script");
    } finally {
      setPending(false);
    }
  }

  async function rotate(account: PublicAccount) {
    if (!window.confirm("Rotating the key stops the current Google Apps Script until you paste the new script.")) return;
    try {
      const rotated = await api<ScriptBundle>(`/api/accounts/${account.id}/rotate-key`, { method: "POST" });
      setSetupAccount(null);
      setBundle(rotated);
      toast.success("API key rotated. Copy it now.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not rotate the key");
    }
  }

  async function copy(value: string, label: string) {
    await navigator.clipboard.writeText(value);
    toast.success(label);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Accounts</h1>
          <p className="text-sm text-muted-foreground">One Gmail account for each Upwork profile. The Apps Script calls this app. No Gmail password is stored.</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setForm(emptyForm);
            setOpen(true);
          }}
        >
          Add account
        </Button>
      </div>
      <div className="grid gap-3">
        {accounts.length === 0 && <Card><CardContent className="py-8 text-sm text-muted-foreground">No accounts yet.</CardContent></Card>}
        {accounts.map((account) => (
          <Card key={account.id}>
            <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: account.color || "#0f766e" }} />
                  <p className="font-medium">{account.profileName}</p>
                  <StatusBadge status={account.healthStatus} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{account.gmailAddress}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {account.apiKeyPrefix ? `Key ${account.apiKeyPrefix}…` : "No API key"}
                  {" · "}
                  Heartbeat {account.lastHeartbeatAt ? new Date(account.lastHeartbeatAt).toLocaleString() : "never"}
                  {" · "}
                  Last mail {account.lastNotificationAt ? new Date(account.lastNotificationAt).toLocaleString() : "never"}
                </p>
                {account.lastError && <p className="mt-1 text-xs text-destructive">{account.lastError}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => { setSavedKey(""); setSetupAccount(account); }}>Setup script</Button>
                <Button size="sm" variant="outline" onClick={() => void sendSample(account)}>Send sample</Button>
                <Button size="sm" variant="outline" onClick={() => edit(account)}>Edit</Button>
                <Button size="sm" variant="destructive" onClick={() => void remove(account)}>Delete</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit account" : "Add account"}</DialogTitle>
            <DialogDescription>The profile name is what Telegram shows. Gmail credentials stay in that Google account.</DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={save}>
            <Field label="Upwork profile name" value={form.profileName} onChange={(value) => setForm({ ...form, profileName: value })} required />
            <Field label="Gmail address" type="email" value={form.gmailAddress} onChange={(value) => setForm({ ...form, gmailAddress: value })} required />
            <Field label="Upwork profile URL" value={form.upworkProfileUrl} onChange={(value) => setForm({ ...form, upworkProfileUrl: value })} />
            <div className="space-y-2">
              <Label>Profile color</Label>
              <Input type="color" value={form.color} onChange={(event) => setForm({ ...form, color: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </div>
            <Field label="Telegram channel override" value={form.telegramChannelId} onChange={(value) => setForm({ ...form, telegramChannelId: value })} />
            <div className="flex items-center justify-between">
              <Label>Enable notifications</Label>
              <Switch checked={form.enabled} onCheckedChange={(checked) => setForm({ ...form, enabled: checked })} />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(setupAccount)} onOpenChange={(next) => { if (!next) setSetupAccount(null); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Google Apps Script</DialogTitle>
            <DialogDescription>
              {setupAccount ? `${setupAccount.profileName} · ${setupAccount.gmailAddress}` : ""}
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={useSavedKey}>
            <div className="space-y-2">
              <Label htmlFor="saved-key">Saved API key</Label>
              <Input id="saved-key" type="password" autoComplete="off" value={savedKey} onChange={(event) => setSavedKey(event.target.value)} placeholder="Paste the key you saved earlier" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setupAccount && void rotate(setupAccount)}>Rotate key</Button>
              <Button type="submit" disabled={pending || savedKey.length < 20}>{pending ? "Building…" : "Build script"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(bundle)} onOpenChange={(next) => { if (!next) setBundle(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Install the script</DialogTitle>
            <DialogDescription>
              {bundle ? `${bundle.account.profileName} · ${bundle.account.gmailAddress}` : ""}
            </DialogDescription>
          </DialogHeader>
          {bundle && (
            <div className="space-y-4">
              {bundle.webhookUrl.startsWith("http://") && (
                <p className="text-sm text-destructive">Google Apps Script cannot call {bundle.webhookUrl}. Start a Cloudflare tunnel, set WEBHOOK_PUBLIC_URL, and generate this script again.</p>
              )}
              <div className="space-y-2">
                <Label>API key</Label>
                <p className="text-xs text-muted-foreground">Shown only now. The database stores a hash.</p>
                <div className="flex gap-2">
                  <Input readOnly value={bundle.apiKey} />
                  <Button type="button" variant="outline" onClick={() => void copy(bundle.apiKey, "API key copied")}>Copy</Button>
                </div>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {bundle.instructions.map((step) => <li key={step}>{step}</li>)}
              </ol>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Script for {bundle.webhookUrl}</Label>
                  <Button type="button" variant="outline" size="sm" onClick={() => void copy(bundle.script, "Script copied")}>Copy Google Apps Script</Button>
                </div>
                <Textarea readOnly className="min-h-64 font-mono text-xs" value={bundle.script} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} required={required} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
