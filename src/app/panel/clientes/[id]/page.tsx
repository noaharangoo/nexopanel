import { MessageCircle, Plus } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactActions } from "@/components/panel/contact-dialogs";
import { OrderLine } from "@/components/panel/order-row";
import { buttonClass, ButtonLink } from "@/components/ui/button";
import { Empty, Fact, PageHeader } from "@/components/ui/misc";
import type { CustomerDetail } from "@/lib/domain";
import { date, money, num } from "@/lib/format";
import { UUID } from "@/lib/utils";
import { prettyPhone } from "@/lib/whatsapp";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Cliente" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePanel();
  const { id } = await params;
  const c = UUID.test(id) ? await call<CustomerDetail | null>(s, "get_customer", { p_id: id }) : null;
  if (!c) notFound();
  const { base_currency: base, timezone: tz } = s.business;
  const orders = s.can("orders.view");
  return (
    <>
      <PageHeader back={{ href: "/panel/clientes", label: "Clientes" }} title={c.name} description={`Cliente desde el ${date(c.stats.first_order ?? c.created_at, tz, "day")}`} actions={<>
        {s.can("orders.create") && <ButtonLink variant="primary" href={`/panel/pedidos/nuevo?cliente=${c.id}`}><Plus /> Nuevo pedido</ButtonLink>}
        {c.phone && <a href={`https://wa.me/${c.phone}`} target="_blank" rel="noopener noreferrer" className={buttonClass({})}><MessageCircle /> WhatsApp</a>}
        {s.can("customers.manage") && <ContactActions kind="customer" item={c} />}
      </>} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <section className="surface">
          {orders && <dl className="grid grid-cols-2 gap-4 border-b border-line p-5">
            <div><dt className="text-xs text-fg-3">Total comprado</dt><dd className="mt-0.5 font-display text-xl font-semibold">{money(c.stats.total, base)}</dd></div>
            <div><dt className="text-xs text-fg-3">Operaciones</dt><dd className="mt-0.5 font-display text-xl font-semibold">{num(c.stats.orders)}</dd></div>
            <Fact label="Última operación" className="col-span-2">{c.stats.last_order ? date(c.stats.last_order, tz, "full") : "Todavía ninguna"}</Fact>
            {c.favorites.length > 0 && <Fact label="Lo que más compra" className="col-span-2">{c.favorites.map((f) => `${f.name} (${f.orders})`).join(", ")}</Fact>}
          </dl>}
          <dl className="space-y-4 p-5">
            <Fact label="WhatsApp">{prettyPhone(c.phone) || "Sin teléfono"}</Fact><Fact label="ID de jugador habitual">{c.player_id ?? "Sin guardar"}</Fact>
            <Fact label="Correo">{c.email ?? "Sin correo"}</Fact><Fact label="Notas"><span className="whitespace-pre-wrap">{c.notes ?? "Sin notas"}</span></Fact>
          </dl>
        </section>
        {orders && <section className="surface overflow-hidden"><h2 className="px-5 py-4 font-display text-sm font-semibold">Historial de compras</h2>
          <div className="divide-y divide-line border-t border-line">{c.orders.length ? c.orders.map((o) => <OrderLine key={o.id} order={o} currency={base} />) : <Empty title="Sin compras todavía">Los pedidos que cargues para este cliente aparecen acá.</Empty>}</div>
          {c.stats.orders > c.orders.length && <p className="border-t border-line px-5 py-3 text-xs text-fg-3">Se muestran las últimas {c.orders.length} operaciones.</p>}
        </section>}
      </div>
    </>
  );
}
