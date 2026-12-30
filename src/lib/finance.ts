/**
 * Réplica exacta de app.compute() (SQL). Acá sólo alimenta vistas previas:
 * el importe que se guarda siempre lo calcula la base de datos.
 */
export interface FinanceInput {
  quantity: number;
  unitPrice: number;
  saleRate: number;
  unitCost: number;
  costRate: number;
  feePercent: number;
  feeFixed: number;
}

/** Redondeo a centavos, mitad hacia afuera, igual que numeric en Postgres. */
export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const [m, e = "0"] = Math.abs(n).toPrecision(15).split("e");
  return (Math.sign(n) * Number(`${Math.round(Number(`${m}e${Number(e) + 2}`))}e-2`)) || 0;
}

export function computeFinance(i: FinanceInput) {
  const saleTotal = round2(i.unitPrice * i.quantity * i.saleRate);
  const costTotal = round2(i.unitCost * i.quantity * i.costRate);
  const feeTotal = round2(round2((saleTotal * i.feePercent) / 100) + round2(i.feeFixed));
  const profit = round2(saleTotal - costTotal - feeTotal);
  return { saleTotal, costTotal, feeTotal, profit, margin: margin(profit, saleTotal) };
}

/** Margen sobre el precio de venta, en %. null si no hubo venta. */
export const margin = (profit: number, sale: number) => (sale > 0 ? (profit / sale) * 100 : null);

/**
 * Precio unitario (en moneda de venta) para alcanzar un margen objetivo.
 * null si la comisión más el margen se llevan todo el precio.
 */
export function priceForMargin(i: Omit<FinanceInput, "unitPrice">, targetMargin: number): number | null {
  const keep = 1 - i.feePercent / 100 - targetMargin / 100;
  if (keep <= 0 || i.saleRate <= 0 || i.quantity <= 0) return null;
  const total = (i.unitCost * i.quantity * i.costRate + i.feeFixed) / keep;
  return Math.ceil((total / i.quantity / i.saleRate) * 100 - 1e-6) / 100;
}

/** Interpreta números escritos a la argentina ("1.250,50") o en formato plano ("1250.5"). */
export function parseNumber(raw: string): number | null {
  let s = raw.trim().replace(/[\s$]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?\d*\.?\d+$|^-?\d+\.$/.test(s) ? Number(s) : null;
}
