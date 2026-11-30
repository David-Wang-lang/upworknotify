"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { Bell, LayoutDashboard, Moon, ScrollText, Send, Settings, Sun, Users } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/client";

const links = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/accounts", label: "Accounts", icon: Users },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/telegram", label: "Telegram", icon: Send },
  { href: "/logs", label: "Logs", icon: ScrollText },
  { href: "/settings", label: "Settings", icon: Settings },
];

type LiveState = {
  worker: "online" | "offline";
  tick: number;
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [live, setLive] = useState<LiveState>({ worker: "offline", tick: 0 });

  useEffect(() => {
    const source = new EventSource("/api/events");
    let previous = "";
    source.onmessage = (event) => {
      const payload = JSON.parse(event.data) as { worker?: "online" | "offline" };
      setLive((current) => ({
        worker: payload.worker === "online" ? "online" : "offline",
        tick: event.data === previous ? current.tick : current.tick + 1,
      }));
      previous = event.data;
    };
    return () => source.close();
  }, []);

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r bg-card px-3 py-4">
        <div className="px-2 pb-6">
          <p className="text-sm font-semibold tracking-tight">Upwork Notify</p>
          <p className="text-xs text-muted-foreground">Notification management</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {links.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm ${active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <Icon className="size-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-3 border-t px-2 pt-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            Worker
            <StatusBadge status={live.worker} />
          </div>
          <Button variant="outline" className="w-full" onClick={() => void logout()}>
            Log out
          </Button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-end border-b bg-card px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle color theme"
          >
            <Sun className="size-4 dark:hidden" />
            <Moon className="hidden size-4 dark:block" />
          </Button>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6" data-tick={live.tick}>
          <LiveTickContext.Provider value={live.tick}>{children}</LiveTickContext.Provider>
        </main>
      </div>
    </div>
  );
}

const LiveTickContext = createContext(0);

export function useLiveTick() {
  return useContext(LiveTickContext);
}
