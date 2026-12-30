import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactActions } from "@/components/panel/contact-dialogs";
import { NoAccess } from "@/components/panel/no-access";
import { OfferTable } from "@/components/panel/offer-table";
import { buttonClass } from "@/components/ui/button";
import { Fact, PageHeader } from "@/components/ui/misc";
import { Tag } from "@/components/ui/status";
import { SUPPLIER_STATUS, type Product, type Settings, type SupplierDetail } from "@/lib/domain";
import { date, money, num } from "@/lib/format";
import { UUID } from "@/lib/utils";
import { prettyPhone } from "@/lib/whatsapp";
import { call } from "@/server/action";
import { connectorLabel } from "@/server/connectors";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Proveedor" };

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePanel();
  if (!s.can("suppliers.view")) return <NoAccess section="los proveedores" />;
  const { id } = await params;
  const x = UUID.test(id) ? await call<SupplierDetail | null>(s, "get_supplier", { p_id: id }) : null;
  if (!x) notFound();
  const finance = s.can("finance.view");
  const [products, settings] = await Promise.all([call<Product[]>(s, "list_products"), call<Settings>(s, "get_settings")]);
  const { base_currency: base, timezone: tz } = s.business;
  return (
    <>
      <PageHeader back={{ href: "/panel/proveedores", label: "Proveedores" }} title={<span className="flex flex-wrap items-center gap-3">{x.name}<Tag tone={x.status === "active" ? "ok" : x.status === "paused" ? "warn" : "bad"}>{SUPPLIER_STATUS[x.status]}</Tag></span>} actions={<>
        {x.phone && <a href={`https://wa.me/${x.phone}`} target="_blank" rel="noopener noreferrer" className={buttonClass({})}><MessageCircle /> WhatsApp</a>}
        {s.can("suppliers.manage") && <ContactActions kind="supplier" item={x} />}
      </>} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="surface space-y-4 p-5">
          {finance && <dl className="grid grid-cols-2 gap-4 border-b border-line pb-5">
            <div><dt className="text-xs text-fg-3">Le compraste</dt><dd className="mt-0.5 font-display text-lg font-semibold">{money(Math.round(x.stats.cost_total), base, 0)}</dd></div>
            <div><dt className="text-xs text-fg-3">Pedidos</dt><dd className="mt-0.5 font-display text-lg font-semibold">{num(x.stats.orders)}</dd></div>
          </dl>}
          <dl className="space-y-4">
          <Fact label="Contacto">{x.contact_name ?? "Sin nombre"}</Fact><Fact label="WhatsApp">{prettyPhone(x.phone) || "Sin teléfono"}</Fact><Fact label="Correo">{x.email ?? "Sin correo"}</Fact>
          {finance && x.stats.last_order && <Fact label="Último pedido">{date(x.stats.last_order, tz, "full")}</Fact>}
          <Fact label="Notas"><span className="whitespace-pre-wrap">{x.notes ?? "Sin notas"}</span></Fact>
          <Fact label="Conexión">{connectorLabel(x.connector)}<span className="mt-0.5 block text-xs text-fg-3">Le comprás por tu cuenta y registrás el resultado acá.</span></Fact>
          </dl>
        </div>
        {finance ? <OfferTable supplierId={x.id} offers={x.offers} products={products} rates={settings.rates} /> : <div className="surface p-5 text-sm text-fg-2">Los costos sólo los ve quien tiene el permiso “Ver costos y ganancias”.</div>}
      </div>
    </>
  );
}
