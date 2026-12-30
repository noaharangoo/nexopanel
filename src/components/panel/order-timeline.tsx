"use client";

import { BadgeCheck, MessageSquareText, Pencil, Plus, type LucideIcon } from "lucide-react";
import { addNote } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { STATUS_STYLE } from "@/components/ui/status";
import { STATUS_LABEL, type OrderEvent } from "@/lib/domain";
import { useForm } from "@/lib/use-form";
import { cn } from "@/lib/utils";
import { usePanel } from "./context";

const TYPE_ICON: Partial<Record<OrderEvent["type"], LucideIcon>> = { created: Plus, edited: Pencil, note: MessageSquareText, payment: BadgeCheck };

export function OrderTimeline({ orderId, events }: { orderId: string; events: OrderEvent[] }) {
  const { date } = usePanel();
  const f = useForm({ initial: { note: "" }, action: (v) => addNote({ id: orderId, note: v.note }), onSuccess: () => f.reset() });
  return (
    <section className="surface" aria-labelledby="hist">
      <h2 id="hist" className="px-5 pt-5 font-display text-sm font-semibold">Historial y observaciones</h2>
      <form onSubmit={f.submit} className="px-5 pt-3">
        <Textarea aria-label="Nueva observación" placeholder="Agregar una observación para el equipo" rows={2} value={f.values.note} onChange={(e) => f.set({ note: e.target.value })} aria-invalid={!!f.errors.note || undefined} className="min-h-16" />
        <div className="mt-2 flex items-center justify-between gap-3"><span role="alert" className="text-xs text-bad">{f.errors.note ?? f.formError}</span><Button type="submit" size="sm" loading={f.pending} disabled={!f.values.note.trim()}>Agregar</Button></div>
      </form>
      <ol className="px-5 pt-3 pb-5">
        {events.map((e, i) => {
          const st = e.type === "status" && e.to_status ? STATUS_STYLE[e.to_status] : null;
          const Icon = st?.icon ?? TYPE_ICON[e.type] ?? Pencil;
          return (
            <li key={e.id} className="relative flex gap-3.5 pb-5 last:pb-0">
              {i < events.length - 1 && <span className="absolute top-7 bottom-0 left-[0.8125rem] w-px bg-line" />}
              <span className="grid size-[1.6875rem] shrink-0 place-items-center rounded-full bg-raised"><Icon className={cn("size-3.5", st?.text ?? (e.type === "payment" ? "text-info" : "text-fg-3"))} aria-hidden /></span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm">
                  {e.type === "created" && "Pedido creado"}{e.type === "note" && <span className="break-words whitespace-pre-wrap">{e.message}</span>}{e.type === "edited" && "Pedido editado"}
                  {e.type === "status" && e.to_status && STATUS_LABEL[e.to_status]}{e.type === "payment" && e.message}
                </p>
                {e.message && ["status", "edited", "created"].includes(e.type) && <p className="mt-0.5 text-sm break-words text-fg-2">{e.message}</p>}
                <p className="mt-0.5 text-xs text-fg-3">{e.actor_name ?? "Sistema"}, {date(e.created_at)}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
