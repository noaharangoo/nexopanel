import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NewContactButton } from "@/components/panel/contact-dialogs";
import { Filters } from "@/components/panel/filters";
import { Avatar, Empty, PageHeader, Pagination } from "@/components/ui/misc";
import type { CustomerRow } from "@/lib/domain";
import { ago, money, num } from "@/lib/format";
import { readParams, withParams, type SearchParams } from "@/lib/utils";
import { prettyPhone } from "@/lib/whatsapp";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Clientes" };

export default async function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  const p = await readParams(searchParams);
  const page = Math.max(1, Math.trunc(Number(p.pagina)) || 1);
  const list = await call<{ total: number; rows: CustomerRow[] }>(s, "list_customers", { p_filters: { q: p.q, sort: p.orden, page, size: 25 } });
  const manage = s.can("customers.manage");
  const orders = s.can("orders.view");
  const c = s.business.base_currency;
  return (
    <>
      <PageHeader title="Clientes" description={list.total ? `${num(list.total)} en total` : undefined} actions={manage && <NewContactButton key={p.nuevo} kind="customer" openNew={p.nuevo === "1"} />} />
      <div className="surface">
        <Filters params={p} placeholder="Nombre, teléfono, correo o ID" defs={orders ? [{ key: "orden", label: "Última actividad", options: [{ value: "total", label: "Mayor compra" }, { value: "orders", label: "Más pedidos" }, { value: "name", label: "Nombre" }] }] : []} />
        {list.rows.length === 0 ? <div className="border-t border-line"><Empty icon={Users} title={p.q ? "Nadie coincide con la búsqueda" : "Todavía no hay clientes"}>{p.q ? "Probá con otra parte del nombre o del teléfono." : "Se agregan solos al cargar un pedido, o podés crearlos desde acá."}</Empty></div> : (
          <div className="border-t border-line">
            <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_6rem_8rem_8rem] gap-4 px-5 py-2.5 text-xs text-fg-3 md:grid"><span>Cliente</span><span>WhatsApp</span>{orders && <><span className="text-right">Operaciones</span><span className="text-right">Total comprado</span><span className="text-right">Última operación</span></>}</div>
            {list.rows.map((x) => (
              <Link key={x.id} href={`/panel/clientes/${x.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-t border-line px-4 py-3 text-sm transition-colors first:border-t-0 hover:bg-raised/50 md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_6rem_8rem_8rem] md:px-5 md:first:border-t">
                <span className="flex min-w-0 items-center gap-3"><Avatar name={x.name} /><span className="min-w-0"><span className="block truncate font-medium">{x.name}</span><span className="tnum block truncate text-xs text-fg-3">{x.player_id ? `ID ${x.player_id}` : x.email ?? "Sin ID guardado"}</span></span></span>
                <span className="tnum hidden truncate text-fg-2 md:block">{prettyPhone(x.phone) || "Sin teléfono"}</span>
                {orders && <><span className="tnum hidden text-right md:block">{num(x.orders)}</span><span className="tnum text-right">{money(x.total, c)}<span className="block text-xs text-fg-3 md:hidden">{num(x.orders)} {x.orders === 1 ? "pedido" : "pedidos"}</span></span><span className="hidden text-right text-xs text-fg-3 md:block" suppressHydrationWarning>{x.last_order ? ago(x.last_order) : "Sin pedidos"}</span></>}
              </Link>
            ))}
          </div>
        )}
        <Pagination page={page} size={25} total={list.total} href={(n) => withParams("/panel/clientes", { q: p.q, orden: p.orden, pagina: n > 1 ? n : undefined })} />
      </div>
    </>
  );
}
