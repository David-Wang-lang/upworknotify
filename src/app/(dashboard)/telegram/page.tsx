"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/client";
import type { PublicAccount } from "@/types";

export default function TelegramPage() {
  const [channelId, setChannelId] = useState("");
  const [botToken, setBotToken] = useState("");
  const [tokenSet, setTokenSet] = useState(false);
  const [accountId, setAccountId] = useState("");
  const [accounts, setAccounts] = useState<PublicAccount[]>([]);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void api<{ channelId: string; botTokenSet: boolean }>("/api/telegram/settings").then((data) => {
      setChannelId(data.channelId);
      setTokenSet(data.botTokenSet);
    });
    void api<{ accounts: PublicAccount[] }>("/api/accounts").then((data) => setAccounts(data.accounts));
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    try {
      await api("/api/telegram/settings", {
        method: "PUT",
        body: JSON.stringify({ channelId, botToken }),
      });
      setBotToken("");
      setTokenSet(true);
      toast.success("Telegram settings saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    } finally {
      setPending(false);
    }
  }

  async function run(url: string, body?: unknown, success = "Done") {
    try {
      const result = await api<{ ok?: boolean; error?: string; botUsername?: string; chatTitle?: string }>(url, {
        method: "POST",
        body: body ? JSON.stringify(body) : "{}",
      });
      if (result.botUsername) toast.success(`Connected as @${result.botUsername} in ${result.chatTitle}`);
      else toast.success(success);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Telegram request failed");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Telegram</h1>
        <p className="text-sm text-muted-foreground">One global destination, with an optional channel override on each account.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Bot and channel</CardTitle>
          <CardDescription>{tokenSet ? "A bot token is saved. Leave the field blank to keep it." : "Paste the bot token from BotFather."}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={save}>
            <div className="space-y-2">
              <Label htmlFor="token">Bot token</Label>
              <Input id="token" type="password" autoComplete="off" value={botToken} placeholder={tokenSet ? "Saved" : ""} onChange={(event) => setBotToken(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="channel">Channel ID</Label>
              <Input id="channel" value={channelId} onChange={(event) => setChannelId(event.target.value)} required />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>Save settings</Button>
              <Button type="button" variant="outline" onClick={() => void run("/api/telegram/check", {}, "Setup looks good")}>Check setup</Button>
              <Button type="button" variant="outline" onClick={() => void run("/api/telegram/test", { mode: "sample", accountId }, "Sample sent")}>Test sample</Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sample-account">Sample profile</Label>
              <select id="sample-account" className="h-8 w-full rounded-lg border bg-background px-2 text-sm" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
                <option value="">Generic sample</option>
                {accounts.map((account) => <option key={account.id} value={account.id}>{account.profileName}</option>)}
              </select>
              <p className="text-xs text-muted-foreground">Test latest runs from the Google Apps Script in that Gmail account. It does not move the script cursor.</p>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
