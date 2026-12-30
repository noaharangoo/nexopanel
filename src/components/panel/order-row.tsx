import Link from "next/link";
import { StatusBadge } from "@/components/ui/status";
import type { OrderRow } from "@/lib/domain";
import { ago, money } from "@/lib/format";

/** Fila compacta de pedido para listas cortas y para la vista móvil. */
export function OrderLine({ order, currency }: { order: Pick<OrderRow, "id" | "code" | "product_name" | "quantity" | "status" | "sale_total" | "ordered_at"> & { customer_name?: string }; currency: string }) {
  return (
    <Link href={`/panel/pedidos/${order.id}`} className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-raised/50 sm:px-5">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{order.quantity > 1 && <span className="tnum text-fg-2">{order.quantity} × </span>}{order.product_name}</span>
        <span className="block truncate text-xs text-fg-3"><span className="tnum">{order.code}</span>{order.customer_name && `, ${order.customer_name}`}, <time dateTime={order.ordered_at} suppressHydrationWarning>{ago(order.ordered_at)}</time></span>
      </span>
      <span className="flex flex-col items-end gap-1"><span className="tnum text-sm">{money(order.sale_total, currency)}</span><StatusBadge status={order.status} plain /></span>
    </Link>
  );
}
