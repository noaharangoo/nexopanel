import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/panel/no-access";
import { OrderForm } from "@/components/panel/order-form";
import { PageHeader } from "@/components/ui/misc";
import type { FormOptions, OrderDetail } from "@/lib/domain";
import { UUID } from "@/lib/utils";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Editar pedido" };

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePanel();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  if (!s.can("orders.edit") || !s.can("orders.view")) return <NoAccess section="editar pedidos" />;
  const [order, options] = await Promise.all([call<OrderDetail | null>(s, "get_order", { p_id: id }), call<FormOptions>(s, "form_options")]);
  if (!order) notFound();
  return (
    <>
      <PageHeader title={`Editar ${order.code}`} back={{ href: `/panel/pedidos/${id}`, label: order.code }} />
      <OrderForm options={options} order={order} now={order.ordered_at} />
    </>
  );
}
