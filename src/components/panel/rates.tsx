"use client";

import { toast } from "sonner";
import { setRate } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Select } from "@/components/ui/form";
import { COMMON_CURRENCIES, type Settings } from "@/lib/domain";
import { ago, num } from "@/lib/format";
import { rateSchema } from "@/lib/schemas";
import { useForm } from "@/lib/use-form";
import { usePanel } from "./context";

export function Rates({ history, rates }: { history: Settings["rate_history"]; rates: Settings["rates"] }) {
  const { business, date } = usePanel();
  const base = business.base_currency;
  const f = useForm({ initial: { currency: Object.keys(rates)[0] ?? (base === "USD" ? "ARS" : "USD"), rate: null as number | null, note: "" }, schema: rateSchema, action: (v) => setRate(v), onSuccess: () => { toast.success("Cotización guardada"); f.reset({ ...f.values, rate: null, note: "" }); } });
  return (
    <section className="surface grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[21rem_minmax(0,1fr)]" aria-labelledby="cot">
      <form onSubmit={f.submit} noValidate className="space-y-4 p-5 sm:p-6">
        <div><h2 id="cot" className="font-display font-semibold">Cotizaciones</h2><p className="mt-1 text-sm text-fg-2">Las cargás vos. Se usan en pedidos nuevos; cada pedido guarda la suya y los anteriores no cambian.</p></div>
        <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
          <Field label="Moneda" error={f.errors.currency}><Select value={f.values.currency} onChange={(e) => f.set({ currency: e.target.value })}>{[...new Set([...Object.keys(rates), ...COMMON_CURRENCIES])].filter((c) => c !== base).map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label={`Valor en ${base}`} error={f.errors.rate}><NumberInput value={f.values.rate} onValue={(rate) => f.set({ rate })} placeholder={rates[f.values.currency] ? `Actual: ${num(rates[f.values.currency], 6)}` : "0"} /></Field>
        </div>
        <Field label="Nota" optional error={f.errors.note}><Input value={f.values.note} onChange={(e) => f.set({ note: e.target.value })} placeholder="De dónde sale el valor" /></Field>
        {f.formError && <p role="alert" className="text-sm text-bad">{f.formError}</p>}
        <Button type="submit" variant="primary" loading={f.pending}>Guardar cotización</Button>
      </form>
      <div className="border-t border-line lg:border-t-0 lg:border-l">
        {history.length === 0 ? <p className="p-6 text-sm text-fg-2">Todavía no cargaste ninguna. Si comprás en dólares y vendés en pesos, empezá por USD.</p> : (
          <ul tabIndex={0} aria-label="Historial de cotizaciones" className="max-h-80 divide-y divide-line overflow-y-auto">
            {history.map((h, i) => (
              <li key={h.id} className="flex items-baseline gap-4 px-5 py-2.5 text-sm sm:px-6">
                <span className="tnum w-44 shrink-0">1 {h.currency} = {num(h.rate, 6)} {base}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-fg-3">{h.note}</span>
                {history.findIndex((x) => x.currency === h.currency) === i && <span className="text-xs text-ok">Vigente</span>}
                <time dateTime={h.created_at} title={date(h.created_at, "full")} className="text-xs text-fg-3" suppressHydrationWarning>{ago(h.created_at)}</time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
