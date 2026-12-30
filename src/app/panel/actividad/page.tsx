import { Activity as ActivityIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Filters } from "@/components/panel/filters";
import { NoAccess } from "@/components/panel/no-access";
import { Avatar, Empty, PageHeader, Pagination } from "@/components/ui/misc";
import type { Activity } from "@/lib/domain";
import { date } from "@/lib/format";
import { readParams, withParams, type SearchParams } from "@/lib/utils";
import { call } from "@/server/action";
import { requirePanel } from "@/server/session";

export const metadata: Metadata = { title: "Actividad" };
const ENTITIES = { order: "Pedidos", product: "Productos", customer: "Clientes", supplier: "Proveedores", exchange_rate: "Cotizaciones", member: "Equipo", business: "Negocio" };
const HREF: Record<string, string> = { order: "/panel/pedidos/", customer: "/panel/clientes/", supplier: "/panel/proveedores/" };

export default async function ActivityPage({ searchParams }: { searchParams: SearchParams }) {
  const s = await requirePanel();
  if (!s.can("activity.view")) return <NoAccess section="la actividad del equipo" />;
  const p = await readParams(searchParams);
  const page = Math.max(1, Math.trunc(Number(p.pagina)) || 1);
  const list = await call<{ total: number; rows: Activity[] }>(s, "list_activity", { p_filters: { q: p.q, entity: p.tipo, page } });
  return (
    <>
      <PageHeader title="Actividad" description="Quién hizo qué y cuándo. Este registro no se puede editar ni borrar." />
      <div className="surface">
        <Filters params={p} placeholder="Persona, número de pedido o acción" defs={[{ key: "tipo", label: "Todo", options: Object.entries(ENTITIES).map(([value, label]) => ({ value, label })) }]} />
        {list.rows.length === 0 ? <div className="border-t border-line"><Empty icon={ActivityIcon} title="Sin actividad para mostrar" /></div> : (
          <ul className="divide-y divide-line border-t border-line">
            {list.rows.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5">
                <Avatar name={a.actor_name ?? "Sistema"} className="size-7" />
                <span className="min-w-0 flex-1"><span className="block truncate">{HREF[a.entity] && a.entity_id && a.action !== "delete" ? <Link href={HREF[a.entity] + a.entity_id} className="hover:underline">{a.summary}</Link> : a.summary}</span><span className="block text-xs text-fg-3 sm:hidden">{a.actor_name}</span></span>
                <span className="hidden w-36 truncate text-fg-3 sm:block">{a.actor_name}</span><time dateTime={a.created_at} className="tnum shrink-0 text-xs text-fg-3">{date(a.created_at, s.business.timezone)}</time>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={page} size={40} total={list.total} href={(n) => withParams("/panel/actividad", { q: p.q, tipo: p.tipo, pagina: n > 1 ? n : undefined })} />
      </div>
    </>
  );
}
