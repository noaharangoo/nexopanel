import { BadgeCheck, CircleCheck, CircleDashed, CircleSlash, Loader, TriangleAlert, type LucideIcon } from "lucide-react";
import { STATUS_LABEL, type OrderStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

export const STATUS_STYLE: Record<OrderStatus, { icon: LucideIcon; text: string; bg: string }> = {
  pending_payment: { icon: CircleDashed, text: "text-warn", bg: "bg-warn/10" },
  paid: { icon: BadgeCheck, text: "text-info", bg: "bg-info/10" },
  processing: { icon: Loader, text: "text-violet-fg", bg: "bg-violet-soft" },
  delivered: { icon: CircleCheck, text: "text-ok", bg: "bg-ok/10" },
  cancelled: { icon: CircleSlash, text: "text-fg-3", bg: "bg-fg-3/10" },
  review: { icon: TriangleAlert, text: "text-bad", bg: "bg-bad/10" },
};

export function StatusBadge({ status, className, plain }: { status: OrderStatus; className?: string; plain?: boolean }) {
  const s = STATUS_STYLE[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap", s.text, !plain && cn("rounded-md px-2 py-1", s.bg), className)}>
      <s.icon className="size-3.5 shrink-0" aria-hidden />{STATUS_LABEL[status]}
    </span>
  );
}

const tones = { neutral: "bg-hover text-fg-2", ok: "bg-ok/10 text-ok", warn: "bg-warn/10 text-warn", bad: "bg-bad/10 text-bad", violet: "bg-violet-soft text-violet-fg" };
export function Tag({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: keyof typeof tones; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>{children}</span>;
}

const PATH: OrderStatus[] = ["pending_payment", "paid", "processing", "delivered"];
const SHORT: Partial<Record<OrderStatus, string>> = { pending_payment: "Pedido", paid: "Pago", processing: "En proceso", delivered: "Entregado" };

/**
 * El recorrido de una operación: elemento propio de NexoPanel, el mismo en el
 * detalle, en la página que ve el comprador y en la portada.
 */
export function OrderTrack({ status, reached, times, className }: { status: OrderStatus; reached?: number; times?: Partial<Record<OrderStatus, string>>; className?: string }) {
  const stopped = status === "cancelled" || status === "review";
  const at = reached ?? Math.max(0, PATH.indexOf(status));
  return (
    <ol className={cn("flex", className)} aria-label="Recorrido del pedido">
      {PATH.map((step, i) => {
        const done = i < at || (i === at && status === "delivered");
        const here = i === at && !done;
        return (
          <li key={step} className="relative min-w-0 flex-1 last:flex-none last:min-w-16" aria-current={i === at ? "step" : undefined}>
            {i < PATH.length - 1 && (
              <span className="absolute top-[7px] right-0 left-4 h-0.5 overflow-hidden rounded-full bg-line-2">
                <span className={cn("block h-full origin-left transition-transform duration-500", stopped ? "bg-fg-3" : "bg-violet", i < at ? "scale-x-100" : "scale-x-0")} />
              </span>
            )}
            <span className={cn("relative block size-4 rounded-full border-2 transition-colors duration-500",
              done ? (stopped ? "border-fg-3 bg-fg-3" : "border-violet bg-violet") : here ? (status === "review" ? "border-bad bg-bad/30" : status === "cancelled" ? "border-fg-3 bg-fg-3/30" : "border-violet bg-violet/30 ring-4 ring-violet/15") : "border-line-2 bg-panel")}>
              {done && <svg viewBox="0 0 12 12" className="size-full" aria-hidden><path d="M3 6.2 5.1 8.2 9 4" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
            <span className={cn("mt-2 block truncate pr-2 text-xs", i <= at ? "text-fg" : "text-fg-3")}>{SHORT[step]}</span>
            {times?.[step] && <span className="tnum block truncate pr-2 text-2xs text-fg-3">{times[step]}</span>}
          </li>
        );
      })}
    </ol>
  );
}
