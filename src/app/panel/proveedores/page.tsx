import { Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NewContactButton } from "@/components/panel/contact-dialogs";
import { Filters } from "@/components/panel/filters";
import { NoAccess } from "@/components/panel/no-access";
import { Avatar, Empty, PageHeader } from "@/components/ui/misc";
import { Tag } from "@/components/ui/status";
import { SUPPLIER_STATUS, type SupplierRow } from "@/lib/domain";
import { num } from "@/lib/format";
import { readParams, type SearchParams } from "@/lib/utils";
import { prettyPhone } from "@/lib/whatsapp";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Proveedores" };

export default async function SuppliersPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  if (!s.can("suppliers.view")) return <NoAccess section="los proveedores" />;
  const p = await readParams(searchParams);
  const rows = await call<SupplierRow[]>(s, "list_suppliers", { p_filters: { q: p.q, status: p.estado } });
  const finance = s.can("finance.view");
  return (
    <>
      <PageHeader title="Proveedores" actions={s.can("suppliers.manage") && <NewContactButton key={p.nuevo} kind="supplier" openNew={p.nuevo === "1"} />} />
      <div className="surface">
        <Filters params={p} placeholder="Nombre o contacto" defs={[{ key: "estado", label: "Estado", options: Object.entries(SUPPLIER_STATUS).map(([value, label]) => ({ value, label })) }]} />
        {rows.length === 0 ? <div className="border-t border-line"><Empty icon={Truck} title={p.q || p.estado ? "Ningún proveedor coincide" : "Todavía no hay proveedores"}>Registrá a quién le comprás para comparar costos por producto.</Empty></div> : (
          <ul className="divide-y divide-line border-t border-line">
            {rows.map((x) => (
              <li key={x.id}><Link href={`/panel/proveedores/${x.id}`} className="flex items-center gap-4 px-4 py-3.5 text-sm transition-colors hover:bg-raised/50 sm:px-5">
                <Avatar name={x.name} className="rounded-lg" />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.name}</span><span className="block truncate text-xs text-fg-3">{[x.contact_name, prettyPhone(x.phone)].filter(Boolean).join(", ") || "Sin contacto cargado"}</span></span>
                {finance && <span className="tnum hidden w-28 text-right text-fg-2 sm:block">{num(x.offers)} {x.offers === 1 ? "producto" : "productos"}</span>}
                {finance && <span className="tnum hidden w-24 text-right text-fg-2 md:block">{num(x.orders)} {x.orders === 1 ? "pedido" : "pedidos"}</span>}
                <span className="flex w-24 justify-end"><Tag tone={x.status === "active" ? "ok" : x.status === "paused" ? "warn" : "bad"}>{SUPPLIER_STATUS[x.status]}</Tag></span>
              </Link></li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
