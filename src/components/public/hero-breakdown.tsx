"use client";

import { useState } from "react";
import { computeFinance } from "@/lib/finance";
import { money, num, percent } from "@/lib/format";
import { cn } from "@/lib/utils";

const PRICE = 7990, COST = 4.35, FEE = 1.8;

/** La cuenta que hace NexoPanel en cada pedido, con la misma función que usa la aplicación. */
export function HeroBreakdown() {
  const [rate, setRate] = useState(1480);
  const r = computeFinance({ quantity: 1, unitPrice: PRICE, saleRate: 1, unitCost: COST, costRate: rate, feePercent: FEE, feeFixed: 0 });
  const loss = r.profit < 0;
  const w = (n: number) => `${Math.max(0, Math.min(100, (n / PRICE) * 100))}%`;
  return (
    <div className="surface p-5 shadow-[0_40px_120px_-40px_rgb(106_71_240/0.45)] sm:p-7">
      <div className="flex items-baseline justify-between gap-4"><p className="font-display text-lg font-semibold">520 diamantes</p><p className="text-xs text-fg-3">Ejemplo ilustrativo</p></div>
      <dl className="tnum mt-5 space-y-3 text-[0.9375rem]">
        <div className="flex justify-between gap-4"><dt className="text-fg-2">Lo vendiste a</dt><dd>{money(PRICE)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-fg-2">Costo del proveedor <span className="block text-xs text-fg-3 sm:inline">{money(COST, "USD")} a {num(rate)}</span></dt><dd>{money(-r.costTotal)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-fg-2">Comisión de cobro <span className="text-xs text-fg-3">{percent(FEE)}</span></dt><dd>{money(-r.feeTotal)}</dd></div>
      </dl>
      <div className="mt-5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-raised" aria-hidden>
        <span className="bg-fg-3/70 transition-[width] duration-150" style={{ width: w(r.costTotal) }} /><span className="bg-warn transition-[width] duration-150" style={{ width: w(r.feeTotal) }} /><span className={cn("flex-1", loss ? "bg-bad" : "bg-violet")} />
      </div>
      <div className="mt-6 flex items-end justify-between gap-4 border-t border-line pt-5" aria-live="polite">
        <div><p className="text-sm text-fg-2">{loss ? "Perdiste" : "Te quedó"}</p><p className={cn("font-display text-4xl leading-tight font-semibold tracking-[-0.03em] sm:text-5xl", loss ? "text-bad" : "text-fg")}>{money(Math.abs(r.profit))}</p></div>
        <p className="tnum pb-1.5 text-sm text-fg-2">margen {percent(r.margin)}</p>
      </div>
      <label className="mt-6 block rounded-xl bg-raised p-4">
        <span className="flex justify-between text-sm"><span>Mové el dólar</span><span className="tnum font-medium">1 USD = {money(rate)}</span></span>
        <input type="range" min={1300} max={1900} step={10} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="range mt-3 block" />
      </label>
    </div>
  );
}
