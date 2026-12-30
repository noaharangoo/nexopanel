import { Check, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { OrderLine } from "@/components/panel/order-row";
import { PeriodPicker } from "@/components/panel/period-picker";
import { TrendChart, type MetricTab } from "@/components/panel/trend-chart";
import { ButtonLink } from "@/components/ui/button";
import { Empty, PageHeader } from "@/components/ui/misc";
import { STATUS_STYLE } from "@/components/ui/status";
import type { Dashboard, OrderList, OrderStatus } from "@/lib/domain";
import { margin } from "@/lib/finance";
import { localDay, money, num, percent } from "@/lib/format";
import { delta, resolvePeriod } from "@/lib/period";
import { cn, readParams, type SearchParams } from "@/lib/utils";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Inicio" };

const sign = (d: number | null) => (d === null ? null : `${d >= 0 ? "+" : ""}${percent(d, Math.abs(d) >= 100 ? 0 : 1)}`);

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  const currency = s.business.base_currency;
  const first = (s.user.name || "").split(" ")[0];
  if (!s.can("orders.view")) {
    return <><PageHeader title={first ? `Hola, ${first}` : "Inicio"} /><div className="surface"><Empty title="Tu acceso no incluye el panel de ventas">Usá el menú para ir a las secciones habilitadas, o pedile acceso a un administrador.</Empty></div></>;
  }
  const period = resolvePeriod(await readParams(searchParams), s.business.timezone);
  const [d, latest] = await Promise.all([
    call<Dashboard>(s, "get_dashboard", { p_from: period.from, p_to: period.to, p_bucket: period.bucket }),
    call<OrderList>(s, "list_orders", { p_filters: { size: 7 } }),
  ]);
  const { current: c, previous: p, queue: q } = d;
  const tab = (key: MetricTab["key"], label: string, value: string, a: number | null, b: number | null): MetricTab => {
    const x = delta(a, b);
    return { key, label, short: { sales: "Ventas", profit: "Ganancia neta", orders: "Cobrados" }[key], value, delta: sign(x), up: x === null ? null : x >= 0 };
  };
  const tabs = [
    tab("sales", "Ventas", money(Math.round(c.sales), currency, 0), c.sales, p.sales),
    ...(d.finance ? [tab("profit", "Ganancia neta estimada", money(Math.round(c.profit ?? 0), currency, 0), c.profit, p.profit)] : []),
    tab("orders", "Pedidos cobrados", num(c.sold), c.sold, p.sold),
  ];
  const work: { status: OrderStatus; label: string; n: number; href: string }[] = [
    { status: "pending_payment", label: "Pendientes de pago", n: q.pending_payment, href: "/panel/pedidos?estado=pending_payment" },
    { status: "paid", label: "Pagados, por procesar", n: q.paid, href: "/panel/pedidos?estado=paid" },
    { status: "processing", label: "En proceso", n: q.processing, href: "/panel/pedidos?estado=processing" },
    { status: "review", label: "Requieren revisión", n: q.review, href: "/panel/pedidos?estado=review" },
    ...(q.refund ? [{ status: "cancelled" as const, label: "Cancelados con devolución pendiente", n: q.refund, href: "/panel/pedidos?estado=cancelled&pago=verified" }] : []),
  ];
  const open = work.reduce((a, w) => a + w.n, 0);
  const maxProduct = Math.max(1, ...d.top_products.map((t) => t.sales));

  if (latest.total === 0) {
    const [products, customers] = await Promise.all([call<unknown[]>(s, "list_products"), call<{ total: number }>(s, "list_customers", { p_filters: { size: 1 } })]);
    const steps = [
      { done: products.length > 0, title: "Cargá tu primer producto", text: "Con su costo y su precio, el margen se calcula solo.", href: "/panel/productos?nuevo=1", cta: "Agregar producto", show: s.can("products.manage") },
      { done: customers.total > 0, title: "Sumá un cliente", text: "O hacelo directamente mientras cargás el pedido.", href: "/panel/clientes?nuevo=1", cta: "Agregar cliente", show: s.can("customers.manage") },
      { done: false, title: "Registrá tu primer pedido", text: "Desde ese momento, este panel muestra tus números reales.", href: "/panel/pedidos/nuevo", cta: "Crear pedido", show: s.can("orders.create") },
    ].filter((x) => x.show);
    return (
      <>
        <PageHeader title={first ? `Te damos la bienvenida, ${first}` : "Primeros pasos"} description={`${s.business.name} está listo. Faltan estos pasos para ver tus primeros números.`} />
        <ol className="surface divide-y divide-line">
          {steps.map((x) => (
            <li key={x.title} className="flex flex-wrap items-center gap-4 p-5">
              <span className={cn("grid size-6 place-items-center rounded-full border-2", x.done ? "border-violet bg-violet text-ink" : "border-line-2")}>{x.done && <Check className="size-3.5" strokeWidth={3} />}</span>
              <span className="min-w-52 flex-1"><span className={cn("block font-medium", x.done && "text-fg-3 line-through")}>{x.title}</span><span className="text-sm text-fg-2">{x.text}</span></span>
              {!x.done && <ButtonLink href={x.href}>{x.cta}</ButtonLink>}
            </li>
          ))}
        </ol>
      </>
    );
  }

  return (
    <>
      <PageHeader title={first ? `Hola, ${first}` : "Inicio"} description={open ? `Hay ${open} ${open === 1 ? "pedido que espera" : "pedidos que esperan"} una acción.` : "No quedan pedidos por atender."} actions={<PeriodPicker key={period.key + period.from + period.to} period={period} today={localDay(s.business.timezone)} />} />

      <div className="surface overflow-hidden xl:grid xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 xl:border-r xl:border-line"><TrendChart tabs={tabs} series={d.series} bucket={period.bucket} currency={currency} /></div>
        <section aria-labelledby="cola" className="border-t border-line xl:border-t-0">
          <h2 id="cola" className="px-5 pt-5 font-display text-sm font-semibold">Por atender</h2>
          <ul className="mt-2 px-2.5 pb-3">
            {work.map((w) => {
              const st = STATUS_STYLE[w.status];
              return (
                <li key={w.label}>
                  <Link href={w.href} className="flex items-center gap-3 rounded-lg px-2.5 py-2.5 transition-colors hover:bg-raised">
                    <st.icon className={cn("size-4 shrink-0", w.n ? st.text : "text-fg-3/60")} aria-hidden />
                    <span className={cn("flex-1 text-sm", w.n ? "text-fg" : "text-fg-3")}>{w.label}</span>
                    <span className={cn("tnum font-display text-base font-semibold", !w.n && "text-fg-3")}>{w.n}</span>
                    <ChevronRight className="size-3.5 text-fg-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
          <dl className="grid grid-cols-2 border-t border-line text-sm">
            {[
              ["Completados", num(c.delivered), "en el período"],
              ["Clientes", num(d.customers_total), `${num(c.customers)} con pedidos`],
              ["Venta promedio", c.sold ? money(Math.round(c.sales / c.sold), currency, 0) : "—", "por pedido"],
              d.finance ? ["Margen", percent(margin(c.profit ?? 0, c.sales)), "sobre ventas"] : ["Pedidos creados", num(c.orders), "en el período"],
            ].map(([k, v, h], i) => (
              <div key={k} className={cn("px-5 py-3.5", i % 2 === 0 && "border-r border-line", i > 1 && "border-t border-line")}>
                <dt className="text-xs text-fg-3">{k}</dt><dd className="mt-0.5 font-display text-lg leading-tight font-semibold">{v}</dd><dd className="text-2xs text-fg-3">{h}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="surface min-w-0">
          <div className="flex h-13 items-center justify-between px-5"><h2 className="font-display text-sm font-semibold">Productos más vendidos</h2><Link href="/panel/productos" className="text-xs text-fg-3 hover:text-fg">Ver catálogo</Link></div>
          {d.top_products.length === 0 ? <Empty title="Sin ventas en este período">Probá con un rango más amplio.</Empty> : (
            <ol className="space-y-4 px-5 pb-5">
              {d.top_products.map((t) => (
                <li key={t.name + t.category}>
                  <div className="flex items-baseline justify-between gap-4 text-sm"><span className="min-w-0 truncate">{t.name} <span className="text-xs text-fg-3">{t.category}</span></span><span className="tnum shrink-0">{money(Math.round(t.sales), currency, 0)}</span></div>
                  <div className="mt-1.5 flex items-center gap-3"><span className="h-1.5 flex-1"><span className="block h-full min-w-1 rounded-r-full bg-violet" style={{ width: `${(t.sales / maxProduct) * 100}%` }} /></span><span className="tnum w-28 shrink-0 text-right text-xs text-fg-3">{num(t.units)} u.{t.profit !== null && `, gana ${percent(margin(t.profit, t.sales), 0)}`}</span></div>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="surface min-w-0 overflow-hidden">
          <div className="flex h-13 items-center justify-between px-5"><h2 className="font-display text-sm font-semibold">Últimas operaciones</h2><Link href="/panel/pedidos" className="text-xs text-fg-3 hover:text-fg">Ver todos</Link></div>
          <div className="divide-y divide-line border-t border-line">{latest.rows.map((o) => <OrderLine key={o.id} order={o} currency={currency} />)}</div>
        </section>
      </div>
      {d.finance && (
        <p className="mt-5 text-xs text-fg-3">
          Se cuentan los pedidos con pago verificado y no cancelados. La ganancia es estimada: venta menos costo del proveedor y comisiones registradas, con la cotización guardada en cada pedido.
          Acumulado histórico: {money(Math.round(d.all_time.profit ?? 0), currency, 0)} en {num(d.all_time.orders)} pedidos.
        </p>
      )}
    </>
  );
}
