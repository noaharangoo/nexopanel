"use client";

import { CalendarRange } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { bucketLabel } from "@/lib/format";
import { PERIODS, type Period } from "@/lib/period";
import { cn, withParams } from "@/lib/utils";

export function PeriodPicker({ period, today }: { period: Period; today: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const item = "flex h-7 items-center rounded-md px-2.5 text-xs whitespace-nowrap transition-colors";
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-line bg-panel p-0.5" role="group" aria-label="Período">
      {PERIODS.map((p) => <Link key={p.value} href={`/panel?periodo=${p.value}`} scroll={false} aria-current={period.key === p.value ? "true" : undefined} className={cn(item, period.key === p.value ? "bg-hover font-medium text-fg" : "text-fg-2 hover:text-fg")}>{p.label}</Link>)}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger className={cn(item, "gap-1.5", period.key === "rango" ? "bg-hover font-medium text-fg" : "text-fg-2 hover:text-fg")} aria-label="Elegir fechas">
          <CalendarRange className="size-3.5" />{period.key === "rango" && <span className="hidden sm:inline">{bucketLabel(period.from, "day")} al {bucketLabel(period.to, "day")}</span>}
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="end" sideOffset={8} collisionPadding={12} className="z-50 w-72 rounded-xl bg-raised p-4 shadow-pop data-[state=open]:animate-pop">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); setOpen(false); router.push(withParams("/panel", { periodo: "rango", desde: from, hasta: to }), { scroll: false }); }}>
              <Field label="Desde"><Input type="date" required max={today} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field label="Hasta"><Input type="date" required max={today} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
              <Button type="submit" variant="primary" className="w-full">Ver período</Button>
            </form>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
