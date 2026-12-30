"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { remove, saveCategory, savePaymentMethod } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Select, Switch } from "@/components/ui/form";
import { Confirm, Dialog } from "@/components/ui/overlay";
import { Tag } from "@/components/ui/status";
import { CATEGORY_KINDS, type Category, type CategoryKind, type PaymentMethod } from "@/lib/domain";
import { num, percent } from "@/lib/format";
import { categorySchema, paymentMethodSchema } from "@/lib/schemas";
import { useAction, useForm } from "@/lib/use-form";
import { usePanel } from "./context";

export function CatalogSettings({ categories, methods }: { categories: Category[]; methods: PaymentMethod[] }) {
  const { isAdmin, money } = usePanel();
  const { run } = useAction();
  const [category, setCategory] = useState<Category | "new" | null>(null);
  const [method, setMethod] = useState<PaymentMethod | "new" | null>(null);
  const [deleting, setDeleting] = useState<{ kind: "category" | "payment_method"; id: string; name: string } | null>(null);
  const row = "flex items-center gap-3 px-5 py-3 text-sm sm:px-6";
  return (
    <>
      <section className="surface">
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"><div><h2 className="font-display font-semibold">Categorías</h2><p className="text-sm text-fg-2">Adaptalas a tu rubro. Cada una define si hace falta un ID para entregar.</p></div><Button onClick={() => setCategory("new")}><Plus /> Agregar</Button></div>
        <ul className="divide-y divide-line border-t border-line">{categories.map((c) => (
          <li key={c.id} className={row}><span className="min-w-0 flex-1"><span className="block font-medium">{c.name}</span><span className="block text-xs text-fg-3">{num(c.products)} {c.products === 1 ? "producto" : "productos"}{c.requires_player_id && `, pide ${c.player_id_label}`}</span></span>
            <Button variant="ghost" size="icon-sm" aria-label={`Editar ${c.name}`} onClick={() => setCategory(c)}><Pencil /></Button><Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${c.name}`} onClick={() => setDeleting({ kind: "category", id: c.id, name: c.name })}><Trash2 /></Button></li>))}</ul>
      </section>
      {isAdmin && <section className="surface">
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"><div><h2 className="font-display font-semibold">Medios de pago</h2><p className="text-sm text-fg-2">La comisión se descuenta de la ganancia de cada pedido.</p></div><Button onClick={() => setMethod("new")}><Plus /> Agregar</Button></div>
        <ul className="divide-y divide-line border-t border-line">{methods.map((m) => (
          <li key={m.id} className={row}><span className="min-w-0 flex-1"><span className="font-medium">{m.name}</span> {!m.active && <Tag>Inactivo</Tag>}<span className="tnum block text-xs text-fg-3">{m.fee_percent || m.fee_fixed ? [m.fee_percent > 0 && percent(m.fee_percent, 3), m.fee_fixed > 0 && money(m.fee_fixed)].filter(Boolean).join(" + ") : "Sin comisión"}</span></span>
            <Button variant="ghost" size="icon-sm" aria-label={`Editar ${m.name}`} onClick={() => setMethod(m)}><Pencil /></Button><Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${m.name}`} onClick={() => setDeleting({ kind: "payment_method", id: m.id, name: m.name })}><Trash2 /></Button></li>))}</ul>
      </section>}
      {category && <CategoryDialog key={category === "new" ? "n" : category.id} category={category === "new" ? null : category} onClose={() => setCategory(null)} />}
      {method && <MethodDialog key={method === "new" ? "n" : method.id} method={method === "new" ? null : method} onClose={() => setMethod(null)} />}
      <Confirm open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Eliminar ${deleting?.name}`} description={deleting?.kind === "category" ? "Sólo se puede eliminar si no tiene productos. Los pedidos anteriores conservan el nombre." : "Los pedidos anteriores conservan el nombre y la comisión."} confirmLabel="Eliminar" onConfirm={async () => { await run(() => remove(deleting!.kind, deleting!.id), "Eliminado"); setDeleting(null); }} />
    </>
  );
}

function CategoryDialog({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const f = useForm({ initial: { name: category?.name ?? "", kind: category?.kind ?? ("other" as CategoryKind), requires_player_id: category?.requires_player_id ?? false, player_id_label: category?.player_id_label ?? "ID de jugador" }, schema: categorySchema, action: (v) => saveCategory(category?.id ?? null, v), onSuccess: () => { toast.success("Categoría guardada"); onClose(); } });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="sm" title={category ? "Editar categoría" : "Nueva categoría"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>Guardar categoría</Button></>}>
      <form onSubmit={f.submit} noValidate className="space-y-4"><button type="submit" hidden />
        <Field label="Nombre" error={f.errors.name}><Input autoFocus value={f.values.name} onChange={(e) => f.set({ name: e.target.value })} /></Field>
        <Field label="Tipo" hint="Define el ícono de sus productos."><Select value={f.values.kind} onChange={(e) => f.set({ kind: e.target.value as CategoryKind })}>{CATEGORY_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</Select></Field>
        <Switch label="Pedir un ID para entregar" hint="No vas a poder crear el pedido sin ese dato." checked={f.values.requires_player_id} onChange={(requires_player_id) => f.set({ requires_player_id })} />
        {f.values.requires_player_id && <Field label="Cómo se llama ese dato" error={f.errors.player_id_label}><Input value={f.values.player_id_label} onChange={(e) => f.set({ player_id_label: e.target.value })} /></Field>}
        {f.formError && <p role="alert" className="text-sm text-bad">{f.formError}</p>}
      </form>
    </Dialog>
  );
}

function MethodDialog({ method, onClose }: { method: PaymentMethod | null; onClose: () => void }) {
  const { business } = usePanel();
  const f = useForm({ initial: { name: method?.name ?? "", fee_percent: (method?.fee_percent ?? 0) as number | null, fee_fixed: (method?.fee_fixed ?? 0) as number | null, active: method?.active ?? true }, schema: paymentMethodSchema, action: (v) => savePaymentMethod(method?.id ?? null, v), onSuccess: () => { toast.success("Medio de pago guardado"); onClose(); } });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="sm" title={method ? "Editar medio de pago" : "Nuevo medio de pago"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>Guardar medio de pago</Button></>}>
      <form onSubmit={f.submit} noValidate className="grid grid-cols-2 gap-4"><button type="submit" hidden />
        <Field label="Nombre" error={f.errors.name} className="col-span-2"><Input autoFocus value={f.values.name} onChange={(e) => f.set({ name: e.target.value })} /></Field>
        <Field label="Comisión" error={f.errors.fee_percent}><NumberInput suffix="%" value={f.values.fee_percent} onValue={(fee_percent) => f.set({ fee_percent })} /></Field>
        <Field label="Comisión fija" error={f.errors.fee_fixed}><NumberInput prefix={business.base_currency === "ARS" ? "$" : business.base_currency} value={f.values.fee_fixed} onValue={(fee_fixed) => f.set({ fee_fixed })} /></Field>
        <div className="col-span-2"><Switch label="Disponible en pedidos nuevos" checked={f.values.active} onChange={(active) => f.set({ active })} /></div>
        {f.formError && <p role="alert" className="col-span-2 text-sm text-bad">{f.formError}</p>}
      </form>
    </Dialog>
  );
}
