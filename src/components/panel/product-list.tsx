"use client";

import { Copy, Ellipsis, Package, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { duplicateProduct, remove, setProductActive } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Empty, PageHeader, ProductThumb } from "@/components/ui/misc";
import { Confirm, Menu, MenuItem, MenuSeparator } from "@/components/ui/overlay";
import { Tag } from "@/components/ui/status";
import type { Category, Product, Rates } from "@/lib/domain";
import { computeFinance } from "@/lib/finance";
import { money, num, percent } from "@/lib/format";
import { useAction } from "@/lib/use-form";
import { cn } from "@/lib/utils";
import { usePanel } from "./context";
import { ProductDialog } from "./product-dialog";

export function ProductList({ products, categories, suppliers, rates, filters, filtered, openNew }: { products: Product[]; categories: Category[]; suppliers: { id: string; name: string }[]; rates: Rates; filters: ReactNode; filtered: boolean; openNew: boolean }) {
  const { business, can } = usePanel();
  const router = useRouter();
  const path = usePathname();
  const { run } = useAction();
  const manage = can("products.manage");
  const finance = can("finance.view");
  const base = business.base_currency;
  const [editing, setEditing] = useState<Product | "new" | null>(openNew && manage ? "new" : null);
  const [deleting, setDeleting] = useState<Product | null>(null);
  const close = () => { setEditing(null); if (openNew) router.replace(path, { scroll: false }); };

  const marginOf = (p: Product) => {
    const pr = p.price_currency === base ? 1 : rates[p.price_currency];
    const cr = !p.cost_currency || p.cost_currency === base ? 1 : rates[p.cost_currency];
    if (p.cost_amount === null || !pr || !cr) return null;
    return computeFinance({ quantity: 1, unitPrice: p.price_amount, saleRate: pr, unitCost: p.cost_amount, costRate: cr, feePercent: 0, feeFixed: 0 });
  };
  const menu = (p: Product) => manage && (
    <Menu trigger={<Button variant="ghost" size="icon-sm" aria-label={`Acciones de ${p.name}`}><Ellipsis /></Button>}>
      <MenuItem onSelect={() => setEditing(p)}><Pencil /> Editar</MenuItem>
      <MenuItem onSelect={() => run(() => duplicateProduct(p.id), "Copia creada, inactiva hasta que la revises")}><Copy /> Duplicar</MenuItem>
      <MenuItem onSelect={() => run(() => setProductActive(p.id, !p.active), p.active ? "Producto desactivado" : "Producto activado")}><Power /> {p.active ? "Desactivar" : "Activar"}</MenuItem>
      <MenuSeparator /><MenuItem danger onSelect={() => setDeleting(p)}><Trash2 /> Eliminar</MenuItem>
    </Menu>
  );
  const name = (p: Product) => <><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-xs text-fg-3">{p.category_name}{p.supplier_name && `, ${p.supplier_name}`}</span></>;

  return (
    <>
      <PageHeader title="Productos" actions={manage && <Button variant="primary" onClick={() => setEditing("new")}><Plus /> Nuevo producto</Button>} />
      <div className="surface">
        {filters}
        {products.length === 0 ? (
          <div className="border-t border-line"><Empty icon={Package} title={filtered ? "Ningún producto coincide" : "Tu catálogo está vacío"} action={!filtered && manage && <Button variant="primary" onClick={() => setEditing("new")}>Agregar producto</Button>}>{filtered ? "Cambiá los filtros o buscá otra parte del nombre." : "Cargá lo que vendés con su costo y su precio. Los pedidos lo completan solos."}</Empty></div>
        ) : (
          <>
            <ul className="divide-y divide-line border-t border-line md:hidden">
              {products.map((p) => { const m = marginOf(p); return (
                <li key={p.id} className={"flex items-center gap-3 p-4"}>
                  <ProductThumb kind={p.category_kind} image={p.image_url} className={p.active ? undefined : "opacity-40 grayscale"} /><span className={cn("min-w-0 flex-1 text-sm", !p.active && "text-fg-2")}>{name(p)}</span>
                  <span className="text-right"><span className="tnum block text-sm">{money(p.price_amount, p.price_currency)}</span><span className={cn("tnum block text-xs", m && m.profit < 0 ? "text-bad" : "text-fg-3")}>{!p.active ? "Inactivo" : m && `margen ${percent(m.margin, 0)}`}</span></span>{menu(p)}
                </li>); })}
            </ul>
            <div className="hidden overflow-x-auto border-t border-line md:block">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-fg-3"><tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:font-normal [&>th:first-child]:pl-5"><th>Producto</th>{finance && <th className="text-right">Costo</th>}<th className="text-right">Precio</th>{finance && <th className="text-right">Margen</th>}<th className="text-right">Vendidos</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead>
                <tbody>{products.map((p) => { const m = marginOf(p); return (
                  <tr key={p.id} className="border-t border-line hover:bg-raised/50 [&>td]:px-3 [&>td]:py-2.5 [&>td:first-child]:pl-5">
                    <td className="max-w-80"><span className={cn("flex items-center gap-3", !p.active && "text-fg-2")}><ProductThumb kind={p.category_kind} image={p.image_url} className={cn("size-9", !p.active && "opacity-40 grayscale")} /><span className="min-w-0">{manage ? <button type="button" onClick={() => setEditing(p)} className="block max-w-full text-left hover:[&>span:first-child]:underline">{name(p)}</button> : name(p)}</span></span></td>
                    {finance && <td className="tnum text-right whitespace-nowrap text-fg-2">{money(p.cost_amount, p.cost_currency ?? base)}</td>}
                    <td className="tnum text-right whitespace-nowrap">{money(p.price_amount, p.price_currency)}</td>
                    {finance && <td className="tnum text-right whitespace-nowrap">{m ? <><span className={m.profit < 0 ? "text-bad" : "text-fg"}>{percent(m.margin)}</span><span className="block text-xs text-fg-3">{money(m.profit, base)}</span></> : <span className="text-xs text-warn">Falta cotización</span>}</td>}
                    <td className="tnum text-right">{num(p.sold)}</td>
                    <td><Tag tone={p.active ? "ok" : "neutral"}>{p.active ? "Activo" : "Inactivo"}</Tag></td>
                    <td className="w-12 text-right">{menu(p)}</td>
                  </tr>); })}</tbody>
              </table>
            </div>
          </>
        )}
      </div>
      {editing && <ProductDialog key={editing === "new" ? "new" : editing.id} product={editing === "new" ? null : editing} categories={categories} suppliers={suppliers} rates={rates} onClose={close} />}
      <Confirm open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Eliminar ${deleting?.name}`} description="Los pedidos que ya lo incluyen conservan su nombre, costo y precio. Si querés volver a venderlo, conviene desactivarlo." confirmLabel="Eliminar producto"
        onConfirm={async () => { await run(() => remove("product", deleting!.id), "Producto eliminado"); setDeleting(null); }} />
    </>
  );
}
