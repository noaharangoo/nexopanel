"use client";

import { Command } from "cmdk";
import { LoaderCircle, Package, Plus, ReceiptText, Search, Truck, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog as RDialog } from "radix-ui";
import { useEffect, useState } from "react";
import { search } from "@/actions/panel";
import { StatusBadge } from "@/components/ui/status";
import type { SearchResults } from "@/lib/domain";
import { prettyPhone } from "@/lib/whatsapp";
import { usePanel } from "./context";
import { NAV, NAV_SECONDARY } from "./nav";

const heading = "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-fg-3";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const { can } = usePanel();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; data: SearchResults | null; error?: string } | null>(null);
  const term = q.trim();
  const active = term.length >= 2;

  useEffect(() => {
    if (!open || !active) return;
    let live = true;
    const t = setTimeout(async () => {
      const r = await search(term);
      if (live) setFound(r.ok ? { q: term, data: r.data } : { q: term, data: null, error: r.error });
    }, 180);
    return () => { live = false; clearTimeout(t); };
  }, [term, active, open]);

  const loading = active && found?.q !== term;
  const data = active ? found?.data : null;
  const go = (href: string) => { onOpenChange(false); setQ(""); router.push(href); };
  const matches = (label: string) => !term || label.toLowerCase().includes(term.toLowerCase());
  const pages = [...NAV, ...NAV_SECONDARY].filter((n) => (!n.permission || can(n.permission)) && matches(n.label));
  const actions = [
    can("orders.create") && { label: "Nuevo pedido", href: "/panel/pedidos/nuevo" },
    can("products.manage") && { label: "Nuevo producto", href: "/panel/productos?nuevo=1" },
    can("customers.manage") && { label: "Nuevo cliente", href: "/panel/clientes?nuevo=1" },
  ].filter((a): a is { label: string; href: string } => !!a && matches(a.label));

  return (
    <RDialog.Root open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setQ(""); }}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] data-[state=open]:animate-fade" />
        <RDialog.Content aria-describedby={undefined} className="fixed inset-x-3 top-[max(0.75rem,8vh)] z-50 mx-auto max-w-xl overflow-hidden rounded-2xl bg-panel shadow-pop outline-none data-[state=open]:animate-pop">
          <RDialog.Title className="sr-only">Búsqueda global</RDialog.Title>
          <Command shouldFilter={false} loop label="Búsqueda global">
            <div className="flex items-center gap-3 border-b border-line px-4">
              {loading ? <LoaderCircle className="size-4 animate-spin text-fg-3" /> : <Search className="size-4 text-fg-3" />}
              <Command.Input autoFocus value={q} onValueChange={setQ} placeholder="Número de pedido, cliente, ID de jugador, producto" className="h-13 w-full bg-transparent text-base outline-none placeholder:text-fg-3" />
            </div>
            <Command.List className="max-h-[min(26rem,60vh)] overflow-y-auto p-2 [&_svg]:size-4 [&_svg]:text-fg-3">
              {!loading && <Command.Empty className="px-4 py-10 text-center text-sm text-fg-2">{found?.error && active ? found.error : <>No hay resultados para “{term}”.</>}</Command.Empty>}
              {!!data?.orders.length && <Command.Group heading="Pedidos" className={heading}>{data.orders.map((o) => (
                <Command.Item key={o.id} value={`o${o.id}`} onSelect={() => go(`/panel/pedidos/${o.id}`)} className="menu-item"><ReceiptText /><span className="tnum text-fg">{o.code}</span><span className="min-w-0 flex-1 truncate">{o.product_name}, {o.customer_name}</span><StatusBadge status={o.status} plain className="[&_svg]:text-current" /></Command.Item>))}</Command.Group>}
              {!!data?.customers.length && <Command.Group heading="Clientes" className={heading}>{data.customers.map((c) => (
                <Command.Item key={c.id} value={`c${c.id}`} onSelect={() => go(`/panel/clientes/${c.id}`)} className="menu-item"><User /><span className="flex-1 truncate">{c.name}</span><span className="tnum text-xs text-fg-3">{prettyPhone(c.phone)}</span></Command.Item>))}</Command.Group>}
              {!!data?.products.length && <Command.Group heading="Productos" className={heading}>{data.products.map((p) => (
                <Command.Item key={p.id} value={`p${p.id}`} onSelect={() => go(`/panel/productos?q=${encodeURIComponent(p.name)}`)} className="menu-item"><Package /><span className="flex-1 truncate">{p.name}</span>{!p.active && <span className="text-xs text-fg-3">Inactivo</span>}</Command.Item>))}</Command.Group>}
              {!!data?.suppliers.length && <Command.Group heading="Proveedores" className={heading}>{data.suppliers.map((s) => (
                <Command.Item key={s.id} value={`s${s.id}`} onSelect={() => go(`/panel/proveedores/${s.id}`)} className="menu-item"><Truck />{s.name}</Command.Item>))}</Command.Group>}
              {!!actions.length && <Command.Group heading="Acciones" className={heading}>{actions.map((a) => <Command.Item key={a.href} value={a.href} onSelect={() => go(a.href)} className="menu-item"><Plus />{a.label}</Command.Item>)}</Command.Group>}
              {!!pages.length && <Command.Group heading="Ir a" className={heading}>{pages.map((n) => <Command.Item key={n.href} value={n.href} onSelect={() => go(n.href)} className="menu-item"><n.icon />{n.label}</Command.Item>)}</Command.Group>}
            </Command.List>
          </Command>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}
