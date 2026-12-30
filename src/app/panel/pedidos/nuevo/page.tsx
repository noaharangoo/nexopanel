import type { Metadata } from "next";
import { NoAccess } from "@/components/panel/no-access";
import { OrderForm } from "@/components/panel/order-form";
import { PageHeader } from "@/components/ui/misc";
import type { FormOptions } from "@/lib/domain";
import { readParams, type SearchParams } from "@/lib/utils";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Nuevo pedido" };

export default async function NewOrderPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  if (!s.can("orders.create")) return <NoAccess section="crear pedidos" />;
  const [p, options] = await Promise.all([readParams(searchParams), call<FormOptions>(s, "form_options")]);
  const n = (v?: string) => (v && Number.isFinite(Number(v)) ? Number(v) : undefined);
  return (
    <>
      <PageHeader title="Nuevo pedido" back={{ href: "/panel/pedidos", label: "Pedidos" }} />
      <OrderForm options={options} now={new Date().toISOString()} preset={{
        product_id: p.producto, customer_id: p.cliente, unit_price: n(p.precio), unit_cost: n(p.costo), cost_currency: p.moneda, cost_rate: n(p.cotizacion), quantity: n(p.cantidad), payment_method_id: p.medio,
      }} />
    </>
  );
}
