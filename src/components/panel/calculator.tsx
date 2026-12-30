"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, NumberInput, Select } from "@/components/ui/form";
import { COMMON_CURRENCIES, type FormOptions } from "@/lib/domain";
import { computeFinance, priceForMargin } from "@/lib/finance";
import { money, num, percent } from "@/lib/format";
import { cn, withParams } from "@/lib/utils";
import { usePanel } from "./context";

interface Line { id: number; label: string; sale: number; profit: number }

export function Calculator({ options }: { options: FormOptions }) {
  const { business, can } = usePanel();
  const base = business.base_currency;
  const finance = can("finance.view");
  const [v, setV] = useState({ product_id: null as string | null, quantity: 1 as number | null, cost: null as number | null, costCurrency: options.rates.USD ? "USD" : base, costRate: (options.rates.USD ?? 1) as number | null,
    price: null as number | null, saleCurrency: base, saleRate: 1 as number | null, method: "", feePercent: 0 as number | null, feeFixed: 0 as number | null, target: 25 as number | null });
  const [lines, setLines] = useState<Line[]>([]);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const rateOf = (c: string) => (c === base ? 1 : options.rates[c] ?? null);
  const currencies = [...new Set([base, ...Object.keys(options.rates), ...COMMON_CURRENCIES])];
  const product = options.products.find((p) => p.id === v.product_id);
  const input = { quantity: v.quantity ?? 0, unitPrice: v.price ?? 0, saleRate: v.saleRate ?? 0, unitCost: v.cost ?? 0, costRate: v.costRate ?? 0, feePercent: v.feePercent ?? 0, feeFixed: v.feeFixed ?? 0 };
  const r = computeFinance(input);
  const ready = v.cost !== null && !!v.costRate && !!v.saleRate && !!v.quantity;
  const breakEven = ready ? priceForMargin(input, 0) : null;
  const suggested = ready && v.target !== null ? priceForMargin(input, v.target) : null;
  const total = lines.reduce((a, l) => ({ sale: a.sale + l.sale, profit: a.profit + l.profit }), { sale: 0, profit: 0 });
  const share = (n: number) => (r.saleTotal > 0 ? Math.max(0, Math.min(100, (n / r.saleTotal) * 100)) : 0);

  return (
    <div className="surface grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid grid-cols-2 content-start gap-4 p-5 sm:grid-cols-6 sm:p-6">
        <Field label="Partir de un producto" optional className="col-span-2 sm:col-span-4">
          <Combobox value={v.product_id} placeholder="Escribir los valores a mano" clearable="Escribir los valores a mano" options={options.products.map((p) => ({ value: p.id, label: p.name, hint: money(p.price_amount, p.price_currency), group: options.categories.find((c) => c.id === p.category_id)?.name }))}
            onChange={(id) => { const p = options.products.find((x) => x.id === id); set(p ? { product_id: id, price: p.price_amount, saleCurrency: p.price_currency, saleRate: rateOf(p.price_currency), ...(p.cost_amount !== null ? { cost: p.cost_amount, costCurrency: p.cost_currency ?? base, costRate: rateOf(p.cost_currency ?? base) } : {}) } : { product_id: null }); }} />
        </Field>
        <Field label="Cantidad" className="sm:col-span-2"><NumberInput value={v.quantity} onValue={(quantity) => set({ quantity })} /></Field>
        <Field label="Costo del proveedor" className="sm:col-span-2"><NumberInput value={v.cost} onValue={(cost) => set({ cost })} placeholder="0" /></Field>
        <Field label="Moneda del costo" className="sm:col-span-2"><Select value={v.costCurrency} onChange={(e) => set({ costCurrency: e.target.value, costRate: rateOf(e.target.value) })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Cotización" className="sm:col-span-2" hint={v.costCurrency !== base ? `1 ${v.costCurrency} en ${base}` : undefined}><NumberInput value={v.costRate} disabled={v.costCurrency === base} onValue={(costRate) => set({ costRate })} /></Field>
        <Field label="Precio de venta" className="sm:col-span-2"><NumberInput value={v.price} onValue={(price) => set({ price })} placeholder="0" /></Field>
        <Field label="Moneda de venta" className="sm:col-span-2"><Select value={v.saleCurrency} onChange={(e) => set({ saleCurrency: e.target.value, saleRate: rateOf(e.target.value) })}>{currencies.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Cotización" className="sm:col-span-2" hint={v.saleCurrency !== base ? `1 ${v.saleCurrency} en ${base}` : undefined}><NumberInput value={v.saleRate} disabled={v.saleCurrency === base} onValue={(saleRate) => set({ saleRate })} /></Field>
        <Field label="Medio de pago" className="sm:col-span-2"><Select value={v.method} onChange={(e) => { const m = options.payment_methods.find((x) => x.id === e.target.value); set({ method: e.target.value, feePercent: m?.fee_percent ?? 0, feeFixed: m?.fee_fixed ?? 0 }); }}><option value="">Sin comisión</option>{options.payment_methods.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></Field>
        <Field label="Comisión" className="sm:col-span-2"><NumberInput suffix="%" value={v.feePercent} onValue={(feePercent) => set({ feePercent })} /></Field>
        <Field label="Comisión fija" className="sm:col-span-2"><NumberInput prefix={base === "ARS" ? "$" : base} value={v.feeFixed} onValue={(feeFixed) => set({ feeFixed })} /></Field>
      </div>

      <div className="min-w-0 border-t border-line p-5 sm:p-6 lg:border-t-0 lg:border-l" aria-live="polite">
        <p className="text-xs text-fg-3">Ganancia estimada</p>
        <p className={cn("mt-0.5 font-display text-4xl font-semibold tracking-[-0.02em]", !ready || !v.price ? "text-fg-3" : r.profit < 0 ? "text-bad" : "text-ok")}>{money(r.profit, base)}</p>
        <p className="mt-1 text-sm text-fg-2">Margen {percent(ready && v.price ? r.margin : null)}</p>
        <div className="mt-5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-raised" aria-hidden><span className="bg-fg-3" style={{ width: `${share(r.costTotal)}%` }} /><span className="bg-warn" style={{ width: `${share(r.feeTotal)}%` }} /><span className="flex-1 bg-profit" hidden={r.profit <= 0} /></div>
        <dl className="tnum mt-4 space-y-2 text-sm">
          {[["Venta", r.saleTotal, "bg-transparent"], ["Costo", r.costTotal, "bg-fg-3"], ["Comisión", r.feeTotal, "bg-warn"]].map(([l, n, c]) => <div key={String(l)} className="flex items-center justify-between"><dt className="flex items-center gap-2 text-fg-2"><span className={cn("size-2 rounded-full", String(c))} />{l}</dt><dd>{money(Number(n), base)}</dd></div>)}
        </dl>
        <dl className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-fg-2">Precio para no perder</dt><dd className="tnum">{breakEven === null ? "—" : money(breakEven, v.saleCurrency)}</dd></div>
          <div className="flex items-center justify-between gap-3"><dt className="flex items-center gap-2 text-fg-2"><label htmlFor="objetivo">Para ganar</label><span className="w-18"><NumberInput id="objetivo" suffix="%" value={v.target} onValue={(target) => set({ target })} className="h-8" /></span></dt>
            <dd className="tnum">{suggested === null ? "—" : <button type="button" className="text-violet-fg underline-offset-4 hover:underline" onClick={() => set({ price: suggested })}>{money(suggested, v.saleCurrency)}</button>}</dd></div>
        </dl>
        <div className="mt-5 flex gap-2">
          <Button className="flex-1" disabled={!ready || !v.price} onClick={() => setLines((l) => [...l, { id: Date.now(), label: `${num(v.quantity ?? 1)} × ${product?.name ?? "Operación"}`, sale: r.saleTotal, profit: r.profit }])}><Plus /> Acumular</Button>
          {can("orders.create") && <ButtonLink variant="primary" className="flex-1" href={withParams("/panel/pedidos/nuevo", { producto: v.product_id, precio: v.price, cantidad: v.quantity, medio: v.method, ...(finance ? { costo: v.cost, moneda: v.costCurrency, cotizacion: v.costRate } : {}) })}>Crear pedido</ButtonLink>}
        </div>
      </div>

      {lines.length > 0 && (
        <div className="border-t border-line lg:col-span-2">
          <div className="flex items-center justify-between px-5 py-3 sm:px-6"><h2 className="font-display text-sm font-semibold">Ganancia acumulada de esta simulación</h2><Button size="sm" variant="ghost" onClick={() => setLines([])}>Vaciar</Button></div>
          <ul className="tnum px-5 text-sm sm:px-6">
            {lines.map((l) => <li key={l.id} className="flex items-center gap-4 border-t border-line py-2"><span className="min-w-0 flex-1 truncate">{l.label}</span><span className="text-fg-3">{money(l.sale, base)}</span><span className={cn("w-28 text-right", l.profit < 0 ? "text-bad" : "text-ok")}>{money(l.profit, base)}</span><Button variant="ghost" size="icon-sm" aria-label="Quitar" onClick={() => setLines((x) => x.filter((y) => y.id !== l.id))}><Trash2 /></Button></li>)}
            <li className="flex items-center gap-4 border-t border-line-2 py-3 font-semibold"><span className="flex-1">Total, margen {percent(total.sale ? (total.profit / total.sale) * 100 : null)}</span><span className="text-fg-2">{money(total.sale, base)}</span><span className={cn("w-28 text-right", total.profit < 0 ? "text-bad" : "text-ok")}>{money(total.profit, base)}</span><span className="w-8" /></li>
          </ul>
        </div>
      )}
    </div>
  );
}
