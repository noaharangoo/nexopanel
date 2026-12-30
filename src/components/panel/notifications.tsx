"use client";

import { BadgeCheck, Bell, Clock, Coins, ReceiptText, TriangleAlert, UserPlus, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useCallback, useEffect, useState } from "react";
import { loadNotifications, markRead } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import type { Notification } from "@/lib/domain";
import { ago } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePanel } from "./context";

const ICON: Record<string, LucideIcon> = { order: ReceiptText, payment: BadgeCheck, review: TriangleAlert, reminder: Clock, rate: Coins, team: UserPlus };

export function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const router = useRouter();
  const { business } = usePanel();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ unread: number; rows: Notification[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const r = await loadNotifications();
    if (r.ok) { setData(r.data); setError(null); } else setError(r.error);
  }, []);
  // Al entrar, al volver a la pestaña y cada dos minutos mientras está visible.
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") void refresh(); };
    const first = setTimeout(tick, 400);
    const every = setInterval(tick, 120_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearTimeout(first); clearInterval(every); document.removeEventListener("visibilitychange", tick); };
  }, [refresh, business.id]);

  const unread = data?.unread ?? initialUnread;
  const read = (id: number | null) => {
    setData((d) => d && { unread: id === null ? 0 : Math.max(0, d.unread - (d.rows.find((n) => n.id === id)?.read_at ? 0 : 1)), rows: d.rows.map((n) => (id === null || n.id === id ? { ...n, read_at: n.read_at ?? new Date().toISOString() } : n)) });
    void markRead(id);
  };

  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) void refresh(); }}>
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notificaciones, ${unread} sin leer` : "Notificaciones"}>
          <Bell />
          {unread > 0 && <span className="tnum absolute top-0.5 right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-violet-strong px-1 text-[0.625rem] leading-none font-semibold text-white">{unread > 9 ? "9+" : unread}</span>}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={12} className="z-50 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl bg-raised shadow-pop outline-none data-[state=open]:animate-pop">
          <div className="flex h-12 items-center justify-between border-b border-line pr-2 pl-4">
            <p className="font-display text-sm font-semibold">Notificaciones</p>
            {unread > 0 && <Button variant="ghost" size="sm" onClick={() => read(null)}>Marcar todo como leído</Button>}
          </div>
          <div className="max-h-[min(26rem,60vh)] overflow-y-auto">
            {error && <p className="p-4 text-sm text-bad">{error}</p>}
            {!data && !error && <div className="space-y-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 bg-hover" />)}</div>}
            {data?.rows.length === 0 && <p className="px-6 py-10 text-center text-sm text-fg-2">Todo al día. Acá vas a ver pedidos nuevos, revisiones y pagos demorados.</p>}
            {data?.rows.map((n) => {
              const Icon = ICON[n.type] ?? Bell;
              return (
                <button key={n.id} type="button" onClick={() => { read(n.id); setOpen(false); if (n.href) router.push(n.href); }} className="flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-hover">
                  <Icon className={cn("mt-0.5 size-4 shrink-0", n.type === "review" ? "text-bad" : n.type === "reminder" || n.type === "rate" ? "text-warn" : "text-violet-fg", n.read_at && "opacity-50")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm", n.read_at ? "text-fg-2" : "font-medium")}>{n.title}</span>
                    {n.body && <span className="mt-0.5 line-clamp-2 block text-xs text-fg-3">{n.body}</span>}
                    <span className="mt-1 block text-2xs text-fg-3">{ago(n.created_at)}</span>
                  </span>
                  {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-violet" aria-label="Sin leer" />}
                </button>
              );
            })}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
