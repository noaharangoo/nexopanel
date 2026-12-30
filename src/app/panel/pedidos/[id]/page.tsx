import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/panel/no-access";
import { OrderActions } from "@/components/panel/order-actions";
import { CopyButton, TrackingPanel, WhatsAppPanel } from "@/components/panel/order-share";
import { OrderTimeline } from "@/components/panel/order-timeline";
import { Fact, PageHeader } from "@/components/ui/misc";
import { OrderTrack, StatusBadge } from "@/components/ui/status";
import { deliveryLabel, PAYMENT_LABEL, type OrderDetail, type OrderStatus, type Settings } from "@/lib/domain";
import { margin } from "@/lib/finance";
import { date, money, num, percent } from "@/lib/format";
import { cn, UUID } from "@/lib/utils";
import { prettyPhone } from "@/lib/whatsapp";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Pedido" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePanel();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!s.can("orders.view")) return <NoAccess section="los pedidos" />;
  const [o, settings] = await Promise.all([call<OrderDetail | null>(s, "get_order", { p_id: id }), call<Settings>(s, "get_settings")]);
  if (!o) notFound();
  const { base_currency: base, timezone: tz } = s.business;
  const f = o.financials;
  const path: OrderStatus[] = ["pending_payment", "paid", "processing", "delivered"];
  const times: Partial<Record<OrderStatus, string>> = {};
  let reached = 0;
  for (const e of [...o.events].reverse()) {
    if (e.to_status && path.includes(e.to_status)) { times[e.to_status] = date(e.created_at, tz); reached = path.indexOf(e.to_status); }
  }
  if (path.includes(o.status)) reached = path.indexOf(o.status);
  else if (o.payment_status === "pending") reached = 0;

  return (
    <>
      <PageHeader back={{ href: "/panel/pedidos", label: "Pedidos" }}
        title={<span className="flex flex-wrap items-center gap-3"><span className="tnum">{o.code}</span><StatusBadge status={o.status} /></span>}
        description={`Creado el ${date(o.ordered_at, tz, "full")}${o.created_by_name ? ` por ${o.created_by_name}` : ""}`} actions={<OrderActions key={o.updated_at} order={o} />} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <section className="surface">
            <div className="p-5 sm:p-6"><OrderTrack status={o.status} reached={reached} times={times} /></div>
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-line p-5 sm:p-6">
              <div className="min-w-0"><p className="text-xs text-fg-3">{o.category_name}</p><p className="mt-0.5 font-display text-xl leading-snug font-semibold">{o.quantity > 1 && <span className="tnum text-fg-2">{o.quantity} × </span>}{o.product_name}</p></div>
              <div className="sm:text-right"><p className="text-xs text-fg-3">Total</p><p className="mt-0.5 font-display text-xl font-semibold">{money(o.sale_total, base)}</p></div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line p-5 sm:grid-cols-3 sm:p-6">
              <Fact label="Cliente">{o.customer_id ? <Link href={`/panel/clientes/${o.customer_id}`} className="underline decoration-line-2 underline-offset-4 hover:decoration-fg-3">{o.customer_name}</Link> : o.customer_name}</Fact>
              <Fact label="WhatsApp"><span className="tnum">{prettyPhone(o.customer_phone) || "Sin teléfono"}</span></Fact>
              <Fact label={o.player_id_label}>{o.player_id ? <span className="tnum inline-flex items-center gap-1">{o.player_id}<CopyButton text={o.player_id} label={`Copiar ${o.player_id_label}`} className="-my-2" /></span> : "No corresponde"}</Fact>
              <Fact label="Medio de pago">{o.payment_method_name ?? "Sin definir"}</Fact>
              <Fact label="Estado del pago"><span className={cn(o.payment_status === "verified" && "text-ok")}>{PAYMENT_LABEL[o.payment_status]}</span>{o.payment_verified_at && <span className="block text-xs text-fg-3">{date(o.payment_verified_at, tz)}</span>}</Fact>
              <Fact label="Estado de entrega">{deliveryLabel(o.status)}{o.delivered_at && <span className="block text-xs text-fg-3">{date(o.delivered_at, tz)}</span>}</Fact>
              {o.payment_reference && <Fact label="Referencia del pago" className="col-span-2 sm:col-span-3">{o.payment_reference}</Fact>}
            </dl>
          </section>
          {f && (
            <section className="surface p-5 sm:p-6" aria-labelledby="fin">
              <div className="flex items-baseline justify-between gap-4"><h2 id="fin" className="font-display text-sm font-semibold">Ganancia de esta operación</h2><span className="text-xs text-fg-3">Valores guardados al momento del pedido</span></div>
              <dl className="tnum mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-fg-2">Venta <span className="text-xs text-fg-3">{num(o.quantity)} × {money(o.unit_price, o.sale_currency)}{o.sale_currency !== base && ` a ${num(o.sale_rate, 6)}`}</span></dt><dd>{money(o.sale_total, base)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-fg-2">Costo <span className="text-xs text-fg-3">{num(o.quantity)} × {money(f.unit_cost, f.cost_currency)}{f.cost_currency !== base && ` a ${num(f.cost_rate, 6)}`}{f.supplier_name && `, ${f.supplier_name}`}</span></dt><dd>{money(-f.cost_total || 0, base)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-fg-2">Comisión <span className="text-xs text-fg-3">{percent(f.fee_percent, 3)}{f.fee_fixed > 0 && ` + ${money(f.fee_fixed, base)}`}</span></dt><dd>{money(-f.fee_total || 0, base)}</dd></div>
                <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3 font-medium"><dt>Ganancia estimada <span className="ml-1 text-xs font-normal text-fg-3">margen {percent(margin(f.profit, o.sale_total))}</span></dt><dd className={cn("font-display text-lg", f.profit < 0 ? "text-bad" : "text-ok")}>{money(f.profit, base)}</dd></div>
              </dl>
            </section>
          )}
          <OrderTimeline orderId={o.id} events={o.events} />
        </div>
        <div className="space-y-6 xl:sticky xl:top-20">
          <WhatsAppPanel key={o.status + o.tracking_token + o.updated_at} order={o} templates={settings.templates} />
          <TrackingPanel order={o} />
        </div>
      </div>
    </>
  );
}
