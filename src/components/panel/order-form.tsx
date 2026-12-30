"use client";

import { ChevronDown, Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { createOrder, updateOrder } from "@/actions/panel";
import { Button, ButtonLink } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, Input, NumberInput, Select, Textarea } from "@/components/ui/form";
import { COMMON_CURRENCIES, type FormOptions, type OrderDetail } from "@/lib/domain";
import { computeFinance } from "@/lib/finance";
import { fromLocalInput, money, percent, toLocalInput } from "@/lib/format";
import { orderSchema } from "@/lib/schemas";
import { useForm } from "@/lib/use-form";
import { cn } from "@/lib/utils";
import { usePanel } from "./context";

export interface OrderPreset { product_id?: string; customer_id?: string; unit_price?: number; unit_cost?: number; cost_currency?: string; cost_rate?: number; quantity?: number; payment_method_id?: string }

export function OrderForm({ options, order, preset, now }: { options: FormOptions; order?: OrderDetail; preset?: OrderPreset; now: string }) {
  const router = useRouter();
  const { business, can, isAdmin } = usePanel();
  const base = business.base_currency;
  const finance = can("finance.view");
  const product0 = options.products.find((p) => p.id === (order ? order.product_id : preset?.product_id));
  const method0 = options.payment_methods.find((m) => m.id === (order ? order.payment_method_id : preset?.payment_method_id));
  const customer0 = options.customers.find((c) => c.id === (order ? order.customer_id : preset?.customer_id));
  const f = order?.financials;
  const rateOf = (c: string | null | undefined) => (!c || c === base ? 1 : options.rates[c] ?? null);
  const [showMore, setShowMore] = useState(Boolean(order));

  const form = useForm({
    initial: {
      request_id: null as string | null,
      customer_id: customer0?.id ?? null, customer_name: order && !customer0 ? order.customer_name : "", customer_phone: "",
      product_id: product0?.id ?? null, product_name: order && !product0 ? order.product_name : "", category_id: order?.category_id ?? product0?.category_id ?? null,
      player_id: order?.player_id ?? customer0?.player_id ?? "", supplier_id: order ? f?.supplier_id ?? null : product0?.supplier_id ?? null,
      quantity: (order?.quantity ?? preset?.quantity ?? 1) as number | null,
      unit_price: (order?.unit_price ?? preset?.unit_price ?? product0?.price_amount ?? null) as number | null,
      sale_currency: order?.sale_currency ?? product0?.price_currency ?? base, sale_rate: (order?.sale_rate ?? rateOf(product0?.price_currency)) as number | null,
      unit_cost: (f?.unit_cost ?? preset?.unit_cost ?? product0?.cost_amount ?? null) as number | null,
      cost_currency: f?.cost_currency ?? preset?.cost_currency ?? product0?.cost_currency ?? base,
      cost_rate: (f?.cost_rate ?? preset?.cost_rate ?? rateOf(preset?.cost_currency ?? product0?.cost_currency)) as number | null,
      payment_method_id: method0?.id ?? null, fee_percent: (f?.fee_percent ?? method0?.fee_percent ?? 0) as number | null, fee_fixed: (f?.fee_fixed ?? method0?.fee_fixed ?? 0) as number | null,
      ordered_at: order?.ordered_at ?? null as string | null, note: "",
    },
    schema: orderSchema,
    action: (v) => {
      // El mismo identificador en cada reintento: la base no duplica el pedido.
      const body = { ...v, request_id: v.request_id ?? (v.request_id = crypto.randomUUID()), ...(finance ? {} : { unit_cost: null, cost_currency: null, cost_rate: null, sale_rate: null, fee_percent: null, fee_fixed: null, supplier_id: null }) };
      return order ? updateOrder(order.id, body) : createOrder(body);
    },
    onSuccess: (d) => { toast.success(order ? `${d.code} actualizado` : `Pedido ${d.code} creado`); router.push(`/panel/pedidos/${d.id}`); },
  });
  const { values: v, set, errors, formError, pending, submit } = form;

  const category = options.categories.find((c) => c.id === v.category_id);
  const product = options.products.find((p) => p.id === v.product_id);
  const calc = computeFinance({ quantity: v.quantity ?? 0, unitPrice: v.unit_price ?? 0, saleRate: v.sale_rate ?? 0, unitCost: v.unit_cost ?? 0, costRate: v.cost_rate ?? 0, feePercent: v.fee_percent ?? 0, feeFixed: v.fee_fixed ?? 0 });
  const locked = Boolean(order && order.payment_status !== "pending" && !isAdmin);
  // un error en la sección plegada tiene que verse
  const expanded = showMore || ["unit_cost", "cost_rate", "fee_percent", "fee_fixed", "ordered_at", "note"].some((k) => errors[k]);
  const missingRate = (v.sale_currency !== base && !v.sale_rate) || (finance && v.cost_currency !== base && !v.cost_rate);
  const playerRequired = category?.requires_player_id;
  const showPlayer = playerRequired || Boolean(v.player_id);

  const pickProduct = (id: string | null) => {
    const p = options.products.find((x) => x.id === id);
    if (!p) return set({ product_id: null });
    set({ product_id: id, product_name: "", category_id: p.category_id, supplier_id: p.supplier_id, unit_price: p.price_amount, sale_currency: p.price_currency, sale_rate: rateOf(p.price_currency),
      unit_cost: p.cost_amount, cost_currency: p.cost_currency ?? base, cost_rate: rateOf(p.cost_currency) });
  };
  const productOptions = useMemo(() => options.products.filter((p) => p.active || p.id === order?.product_id).map((p) => ({
    value: p.id, label: p.name, hint: money(p.price_amount, p.price_currency), group: options.categories.find((c) => c.id === p.category_id)?.name,
  })), [options, order]);
  const customerOptions = useMemo(() => options.customers.map((c) => ({ value: c.id, label: c.name, hint: c.player_id ?? "" })), [options]);
  const currencies = [...new Set([base, v.sale_currency, v.cost_currency, ...Object.keys(options.rates), ...COMMON_CURRENCIES])];

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="surface divide-y divide-line">
        <fieldset className="p-5 sm:p-6">
          <legend className="float-left mb-4 w-full font-display font-semibold">Qué vendés</legend>
          <div className="clear-both grid grid-cols-2 gap-4 sm:grid-cols-6">
            <Field label="Producto" error={errors.product_id} className="col-span-2 sm:col-span-4" hint={!v.product_id && v.product_name ? "Producto fuera de catálogo: completá categoría y precio." : undefined}>
              <Combobox value={v.product_id} onChange={pickProduct} options={productOptions} displayValue={v.product_id ? undefined : v.product_name} placeholder="Elegir del catálogo" searchPlaceholder="Buscar o escribir uno distinto"
                onCreate={(t) => set({ product_id: null, product_name: t, supplier_id: null })} createLabel={(t) => `Usar "${t}" sin catálogo`} empty="No hay productos con ese nombre" />
            </Field>
            <Field label="Cantidad" error={errors.quantity} className="sm:col-span-2"><NumberInput value={v.quantity} onValue={(quantity) => set({ quantity })} /></Field>
            {!v.product_id && v.product_name && <Field label="Categoría" error={errors.category_id} className="col-span-2 sm:col-span-3">
              <Select value={v.category_id ?? ""} onChange={(e) => set({ category_id: e.target.value || null })}><option value="">Elegir</option>{options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            </Field>}
            <Field label="Precio de venta" error={errors.unit_price} hint={(v.quantity ?? 1) > 1 ? "Por unidad" : undefined} className="sm:col-span-3"><NumberInput prefix={v.sale_currency === "ARS" ? "$" : v.sale_currency} value={v.unit_price} disabled={locked} onValue={(unit_price) => set({ unit_price })} /></Field>
            {(v.sale_currency !== base || (finance && showMore)) && <Field label="Moneda de venta" className="sm:col-span-3"><Select value={v.sale_currency} disabled={locked} onChange={(e) => set({ sale_currency: e.target.value, sale_rate: rateOf(e.target.value) })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>}
            {v.sale_currency !== base && <Field label="Cotización de venta" error={errors.sale_rate} hint={`1 ${v.sale_currency} en ${base}`} className="sm:col-span-3"><NumberInput value={v.sale_rate} disabled={!finance || locked} onValue={(sale_rate) => set({ sale_rate })} /></Field>}
          </div>
        </fieldset>

        <fieldset className="p-5 sm:p-6">
          <legend className="float-left mb-4 w-full font-display font-semibold">Para quién</legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            <Field label="Cliente" error={errors.customer_id ?? errors.customer_name} hint={!v.customer_id && v.customer_name ? "Se guarda como cliente nuevo." : undefined}>
              <Combobox value={v.customer_id} options={customerOptions} displayValue={v.customer_id ? undefined : v.customer_name} placeholder="Buscar o agregar" searchPlaceholder="Nombre o alias" empty="Escribí un nombre para agregarlo"
                onChange={(id) => { const c = options.customers.find((x) => x.id === id); set({ customer_id: id, customer_name: "", ...(c?.player_id && !v.player_id ? { player_id: c.player_id } : {}) }); }}
                onCreate={(t) => set({ customer_id: null, customer_name: t })} createLabel={(t) => `Agregar a "${t}"`} />
            </Field>
            {!v.customer_id && v.customer_name && (!order || v.customer_name !== order.customer_name) && <Field label="WhatsApp" optional error={errors.customer_phone}><Input inputMode="tel" placeholder="54 9 11 2345 6789" value={v.customer_phone} onChange={(e) => set({ customer_phone: e.target.value })} /></Field>}
            {showPlayer && <Field label={category?.player_id_label ?? "ID de jugador"} optional={!playerRequired} error={errors.player_id} hint="Nunca pidas ni guardes contraseñas de cuentas de juego."><Input value={v.player_id} onChange={(e) => set({ player_id: e.target.value })} autoComplete="off" className="tnum" /></Field>}
            <Field label="Medio de pago" optional error={errors.payment_method_id}>
              <Select value={v.payment_method_id ?? ""} disabled={locked} onChange={(e) => { const m = options.payment_methods.find((x) => x.id === e.target.value); set({ payment_method_id: m?.id ?? null, fee_percent: m?.fee_percent ?? 0, fee_fixed: m?.fee_fixed ?? 0 }); }}>
                <option value="">Sin definir</option>{options.payment_methods.filter((m) => m.active || m.id === v.payment_method_id).map((m) => <option key={m.id} value={m.id}>{m.name}{m.fee_percent > 0 ? ` (${percent(m.fee_percent)})` : ""}</option>)}
              </Select>
            </Field>
          </div>
          {locked && <p className="mt-4 flex gap-2 text-xs text-fg-3"><Info className="size-4 shrink-0" /> El pago ya fue verificado. Importe y medio de pago sólo los cambia un administrador.</p>}
        </fieldset>

        <div>
          <button type="button" onClick={() => setShowMore(!showMore)} aria-expanded={expanded} className="flex w-full items-center justify-between p-5 text-left font-display font-semibold sm:px-6">
            {finance ? "Costo, proveedor y fecha" : "Fecha y observación"}<ChevronDown className={cn("size-4 text-fg-3 transition-transform", expanded && "rotate-180")} />
          </button>
          {expanded && (
            <div className="grid gap-4 px-5 pb-6 sm:grid-cols-6 sm:px-6">
              {finance && <>
                {can("suppliers.view") && <Field label="Proveedor" optional className="sm:col-span-6"><Select value={v.supplier_id ?? ""} onChange={(e) => set({ supplier_id: e.target.value || null })}><option value="">Sin proveedor</option>{options.suppliers.filter((s) => s.status === "active" || s.id === v.supplier_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
                <Field label="Costo por unidad" error={errors.unit_cost} className="sm:col-span-2"><NumberInput value={v.unit_cost} onValue={(unit_cost) => set({ unit_cost })} /></Field>
                <Field label="Moneda" className="sm:col-span-2"><Select value={v.cost_currency} onChange={(e) => set({ cost_currency: e.target.value, cost_rate: rateOf(e.target.value) })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Cotización" error={errors.cost_rate} className="sm:col-span-2"><NumberInput value={v.cost_rate} disabled={v.cost_currency === base} onValue={(cost_rate) => set({ cost_rate })} /></Field>
                <Field label="Comisión" error={errors.fee_percent} className="sm:col-span-3"><NumberInput suffix="%" value={v.fee_percent} onValue={(fee_percent) => set({ fee_percent })} /></Field>
                <Field label="Comisión fija" error={errors.fee_fixed} className="sm:col-span-3"><NumberInput prefix={base === "ARS" ? "$" : base} value={v.fee_fixed} onValue={(fee_fixed) => set({ fee_fixed })} /></Field>
              </>}
              <Field label="Fecha y hora" error={errors.ordered_at} className="sm:col-span-3"><Input type="datetime-local" value={toLocalInput(v.ordered_at ?? now, business.timezone)} onChange={(e) => set({ ordered_at: fromLocalInput(e.target.value, business.timezone) })} /></Field>
              {!order && <Field label="Observación interna" optional error={errors.note} className="sm:col-span-6"><Textarea rows={3} value={v.note} onChange={(e) => set({ note: e.target.value })} placeholder="Sólo la ve tu equipo" /></Field>}
            </div>
          )}
        </div>
      </div>

      <aside className="surface p-5 lg:sticky lg:top-20" aria-label="Resumen">
        <p className="text-xs text-fg-3">Total a cobrar</p>
        <p className="mt-0.5 font-display text-3xl font-semibold tracking-[-0.02em]">{money(calc.saleTotal, base)}</p>
        <p className="mt-1 truncate text-sm text-fg-2">{(v.quantity ?? 1) > 1 && `${v.quantity} × `}{product?.name || v.product_name || "Elegí un producto"}</p>
        {finance && (
          <dl className="tnum mt-5 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-fg-2">Costo</dt><dd>{money(-calc.costTotal || 0, base)}</dd></div>
            <div className="flex justify-between"><dt className="text-fg-2">Comisión</dt><dd>{money(-calc.feeTotal || 0, base)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 font-medium"><dt>Ganancia estimada</dt><dd className={calc.profit < 0 ? "text-bad" : calc.saleTotal ? "text-ok" : "text-fg-3"}>{money(calc.profit, base)}</dd></div>
            <div className="flex justify-between text-xs text-fg-3"><dt>Margen</dt><dd>{percent(calc.margin)}</dd></div>
          </dl>
        )}
        {finance && calc.saleTotal > 0 && calc.profit < 0 && <p className="mt-4 rounded-lg bg-bad/10 px-3 py-2 text-xs text-bad">Con estos números perdés dinero en la venta.</p>}
        {missingRate && <p className="mt-4 rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">Falta una cotización. {finance ? <>Escribila acá o <Link href="/panel/calculadora" className="underline">cargala para todo el negocio</Link>.</> : "Pedile a un administrador que la cargue."}</p>}
        {formError && <p role="alert" className="mt-4 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{formError}</p>}
        {Object.keys(errors).length > 0 && !formError && <p role="alert" className="mt-4 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">Revisá los campos marcados.</p>}
        <Button type="submit" variant="primary" size="lg" loading={pending} className="mt-5 w-full">{order ? "Guardar cambios" : "Crear pedido"}</Button>
        <ButtonLink href={order ? `/panel/pedidos/${order.id}` : "/panel/pedidos"} variant="ghost" className="mt-2 w-full">Cancelar</ButtonLink>
        {!order && <p className="mt-3 text-center text-xs text-fg-3">Se crea como pendiente de pago.</p>}
      </aside>
    </form>
  );
}
