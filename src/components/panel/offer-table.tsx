"use client";

import { Ellipsis, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { remove, saveOffer } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, NumberInput, Select, Switch } from "@/components/ui/form";
import { Empty } from "@/components/ui/misc";
import { Dialog, Menu, MenuItem, MenuSeparator } from "@/components/ui/overlay";
import { Tag } from "@/components/ui/status";
import { COMMON_CURRENCIES, type Rates, type SupplierDetail } from "@/lib/domain";
import { margin } from "@/lib/finance";
import { money, percent } from "@/lib/format";
import { offerSchema } from "@/lib/schemas";
import { useAction, useForm } from "@/lib/use-form";
import { usePanel } from "./context";

type Offer = SupplierDetail["offers"][number];

export function OfferTable({ supplierId, offers, products, rates }: { supplierId: string; offers: Offer[]; products: { id: string; name: string; category_name: string }[]; rates: Rates }) {
  const { business, can, date } = usePanel();
  const { run } = useAction();
  const manage = can("suppliers.manage");
  const base = business.base_currency;
  const [editing, setEditing] = useState<Offer | "new" | null>(null);
  const toBase = (n: number, c: string) => (c === base ? n : rates[c] ? n * rates[c] : null);
  return (
    <section className="surface">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5"><h2 className="font-display text-sm font-semibold">Productos y costos</h2>{manage && <Button size="sm" onClick={() => setEditing("new")}><Plus /> Agregar costo</Button>}</div>
      {offers.length === 0 ? <div className="border-t border-line"><Empty title="Sin costos cargados">Agregá qué productos te vende y a cuánto, para comparar con otros proveedores.</Empty></div> : (
        <ul className="divide-y divide-line border-t border-line">
          {offers.map((o) => {
            const cost = toBase(o.cost_amount, o.cost_currency), price = toBase(o.price_amount, o.price_currency);
            const m = cost !== null && price !== null ? margin(price - cost, price) : null;
            return (
              <li key={o.id} className="flex items-center gap-4 px-4 py-3 text-sm sm:px-5">
                <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="truncate font-medium">{o.product_name}</span>{o.is_main && <Tag tone="violet">Principal</Tag>}{!o.available && <Tag tone="warn">Sin stock</Tag>}</span><span className="block text-xs text-fg-3">{o.category_name}, actualizado el {date(o.updated_at, "day")}</span></span>
                <span className="tnum text-right">{money(o.cost_amount, o.cost_currency)}<span className="block text-xs text-fg-3">{m === null ? "Falta cotización" : `margen ${percent(m)}`}</span></span>
                {manage && <Menu trigger={<Button variant="ghost" size="icon-sm" aria-label={`Acciones de ${o.product_name}`}><Ellipsis /></Button>}>
                  <MenuItem onSelect={() => setEditing(o)}><Pencil /> Editar costo</MenuItem>
                  {!o.is_main && <MenuItem onSelect={() => run(() => saveOffer(supplierId, { product_id: o.product_id, cost: o.cost_amount, currency: o.cost_currency, available: true, main: true }), "Ahora es el proveedor principal")}><Star /> Usar como principal</MenuItem>}
                  {!o.is_main && <><MenuSeparator /><MenuItem danger onSelect={() => run(() => remove("offer", o.id), "Costo quitado")}><Trash2 /> Quitar</MenuItem></>}
                </Menu>}
              </li>
            );
          })}
        </ul>
      )}
      {editing && <OfferDialog key={editing === "new" ? "n" : editing.id} supplierId={supplierId} offer={editing === "new" ? null : editing} products={products.filter((p) => editing !== "new" || !offers.some((o) => o.product_id === p.id))} currencies={[...new Set([base, ...Object.keys(rates), ...COMMON_CURRENCIES])]} onClose={() => setEditing(null)} />}
    </section>
  );
}

function OfferDialog({ supplierId, offer, products, currencies, onClose }: { supplierId: string; offer: Offer | null; products: { id: string; name: string; category_name: string }[]; currencies: string[]; onClose: () => void }) {
  const f = useForm({
    initial: { product_id: offer?.product_id ?? null as string | null, cost: (offer?.cost_amount ?? null) as number | null, currency: offer?.cost_currency ?? currencies[0], available: offer?.available ?? true, main: offer?.is_main ?? false },
    schema: offerSchema, action: (v) => saveOffer(supplierId, v), onSuccess: () => { toast.success("Costo guardado"); onClose(); },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="sm" title={offer ? offer.product_name : "Agregar costo"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>Guardar costo</Button></>}>
      <form onSubmit={f.submit} noValidate className="grid grid-cols-3 gap-4"><button type="submit" hidden />
        {!offer && <Field label="Producto" error={f.errors.product_id} className="col-span-3"><Combobox value={f.values.product_id} onChange={(product_id) => f.set({ product_id })} options={products.map((p) => ({ value: p.id, label: p.name, group: p.category_name }))} placeholder="Elegir" empty="Ya cargaste todos tus productos" /></Field>}
        <Field label="Costo" error={f.errors.cost} className="col-span-2"><NumberInput value={f.values.cost} onValue={(cost) => f.set({ cost })} /></Field>
        <Field label="Moneda"><Select value={f.values.currency} onChange={(e) => f.set({ currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <div className="col-span-3 space-y-4"><Switch label="Tiene stock" checked={f.values.available} onChange={(available) => f.set({ available })} />
          <Switch label="Proveedor principal de este producto" hint="Su costo pasa a ser el del catálogo. Los pedidos anteriores no cambian." checked={f.values.main} disabled={offer?.is_main} onChange={(main) => f.set({ main })} /></div>
        {f.formError && <p role="alert" className="col-span-3 text-sm text-bad">{f.formError}</p>}
      </form>
    </Dialog>
  );
}
