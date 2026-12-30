import { Download, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters } from "@/components/panel/filters";
import { NoAccess } from "@/components/panel/no-access";
import { OrderLine } from "@/components/panel/order-row";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { Empty, PageHeader, Pagination } from "@/components/ui/misc";
import { StatusBadge } from "@/components/ui/status";
import { ORDER_STATUSES, PAYMENT_LABEL, STATUS_LABEL, type OrderList, type OrderStatus, type Settings } from "@/lib/domain";
import { date, money, num } from "@/lib/format";
import { cn, readParams, UUID, withParams, type SearchParams } from "@/lib/utils";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Pedidos" };
const SIZE = 25;

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  if (!s.can("orders.view")) return <NoAccess section="los pedidos" />;
  const p = await readParams(searchParams);
  const status = ORDER_STATUSES.includes(p.estado as OrderStatus) ? (p.estado as OrderStatus) : undefined;
  const page = Math.max(1, Math.trunc(Number(p.pagina)) || 1);
  const [list, settings] = await Promise.all([
    call<OrderList>(s, "list_orders", { p_filters: { q: p.q, status, payment: p.pago, category: UUID.test(p.categoria ?? "") ? p.categoria : null, from: p.desde, to: p.hasta, sort: p.orden, page, size: SIZE } }),
    call<Settings>(s, "get_settings"),
  ]);
  const finance = s.can("finance.view");
  const { base_currency: currency, timezone } = s.business;
  const all = Object.values(list.counts).reduce((a, b) => a + b, 0);
  const filtered = Boolean(p.q || status || p.pago || p.categoria || p.desde || p.hasta);
  const tabs: { value?: OrderStatus; label: string; n: number }[] = [{ label: "Todos", n: all }, ...ORDER_STATUSES.map((v) => ({ value: v, label: STATUS_LABEL[v], n: list.counts[v] ?? 0 }))];
  const { pagina: _omit, ...query } = p;
  void _omit;

  return (
    <>
      <PageHeader title="Pedidos" actions={<>
        <a href={withParams("/api/export/pedidos", query)} download className={buttonClass({})}><Download /> Exportar CSV</a>
      </>} />
      <div className="surface">
        <nav aria-label="Estado" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-2 sm:px-3">
          {tabs.map((t) => {
            const on = t.value === status;
            return (
              <Link key={t.label} href={withParams("/panel/pedidos", { ...query, estado: t.value })} scroll={false} aria-current={on ? "page" : undefined}
                className={cn("relative flex h-11 shrink-0 items-center gap-1.5 px-2.5 text-sm transition-colors", on ? "text-fg after:absolute after:inset-x-2.5 after:-bottom-px after:h-0.5 after:bg-violet" : "text-fg-3 hover:text-fg-2")}>
                {t.label}<span className={cn("tnum text-xs", on ? "text-fg-2" : "text-fg-3")}>{num(t.n)}</span>
              </Link>
            );
          })}
        </nav>
        <Filters params={query} placeholder="Número, cliente, producto o ID de jugador" defs={[
          { key: "categoria", label: "Categoría", options: settings.categories.map((c) => ({ value: c.id, label: c.name })) },
          { key: "pago", label: "Pago", options: Object.entries(PAYMENT_LABEL).map(([value, label]) => ({ value, label })) },
          { key: "orden", label: "Más recientes", options: [{ value: "oldest", label: "Más antiguos" }, { value: "total", label: "Mayor importe" }, ...(finance ? [{ value: "profit", label: "Mayor ganancia" }] : [])] },
          { key: "desde", label: "Desde", type: "date" }, { key: "hasta", label: "Hasta", type: "date" },
        ]} />
        {list.rows.length === 0 ? (
          <div className="border-t border-line">
            <Empty icon={ReceiptText} title={filtered ? "Ningún pedido coincide" : "Todavía no hay pedidos"} action={filtered ? <ButtonLink href="/panel/pedidos">Quitar filtros</ButtonLink> : s.can("orders.create") && <ButtonLink href="/panel/pedidos/nuevo" variant="primary">Crear el primero</ButtonLink>}>
              {filtered ? "Probá con otro estado, otras fechas o parte del número." : "Cada venta que registres va a aparecer acá con su estado y su ganancia."}
            </Empty>
          </div>
        ) : (
          <>
            <div className="divide-y divide-line border-t border-line lg:hidden">{list.rows.map((o) => <OrderLine key={o.id} order={o} currency={currency} />)}</div>
            <div className="hidden overflow-x-auto border-t border-line lg:block">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-fg-3"><tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:font-normal [&>th:first-child]:pl-5 [&>th:last-child]:pr-5">
                  <th>Pedido</th><th>Producto</th><th>Cliente</th><th>Estado</th><th>Pago</th><th className="text-right">Total</th>{finance && <th className="text-right">Ganancia</th>}<th className="text-right">Fecha</th>
                </tr></thead>
                <tbody>
                  {list.rows.map((o) => (
                    <tr key={o.id} className="relative border-t border-line transition-colors hover:bg-raised/50 [&>td]:px-3 [&>td]:py-2.5 [&>td:first-child]:pl-5 [&>td:last-child]:pr-5">
                      <td className="tnum font-medium whitespace-nowrap"><Link href={`/panel/pedidos/${o.id}`} className="after:absolute after:inset-0">{o.code}</Link></td>
                      <td className="max-w-60"><span className="block truncate">{o.quantity > 1 && <span className="tnum text-fg-2">{o.quantity} × </span>}{o.product_name}</span><span className="block truncate text-xs text-fg-3">{o.category_name}{o.player_id && <span className="tnum">, ID {o.player_id}</span>}</span></td>
                      <td className="max-w-40 truncate">{o.customer_name}</td>
                      <td><StatusBadge status={o.status} /></td>
                      <td className="text-xs whitespace-nowrap"><span className={cn("block", o.payment_status === "verified" ? "text-fg" : "text-fg-3")}>{PAYMENT_LABEL[o.payment_status]}</span><span className="text-fg-3">{o.payment_method_name ?? "Sin medio"}</span></td>
                      <td className="tnum text-right whitespace-nowrap">{money(o.sale_total, currency)}</td>
                      {finance && <td className={cn("tnum text-right whitespace-nowrap", (o.profit ?? 0) < 0 ? "text-bad" : "text-fg-2")}>{money(o.profit, currency)}</td>}
                      <td className="tnum text-right text-xs whitespace-nowrap text-fg-3">{date(o.ordered_at, timezone)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <Pagination page={page} size={SIZE} total={list.total} href={(n) => withParams("/panel/pedidos", { ...query, pagina: n > 1 ? n : undefined })} />
      </div>
    </>
  );
}
