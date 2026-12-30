/** Reglas de reservas de alojamiento. Las fechas son AAAA-MM-DD y la salida no ocupa la noche. */
export type Unit = { id: string; name: string; sleeps: number; price: number; detail: string };
export type BookingStatus = "pendiente" | "confirmada" | "cancelada" | "bloqueo";
export type Booking = { id: number; unit: string; from: string; to: string; guest: string; phone: string; people: number; total: number; status: BookingStatus };

const DAY = 86_400_000;
const toDay = (d: string) => Date.parse(`${d}T00:00:00Z`) / DAY;

export const addDays = (d: string, n: number) => new Date((toDay(d) + n) * DAY).toISOString().slice(0, 10);
export const nights = (from: string, to: string) => {
  const n = toDay(to) - toDay(from);
  return Number.isFinite(n) ? n : 0;
};
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(now);

/** Sólo una reserva confirmada o un bloqueo ocupan la unidad: un pedido pendiente no saca lugar. */
const takes = (b: Booking) => b.status === "confirmada" || b.status === "bloqueo";
export const clash = (bookings: Booking[], unit: string, from: string, to: string, except?: number) =>
  bookings.find((b) => b.id !== except && b.unit === unit && takes(b) && b.from < to && from < b.to);

export function searchError(from: string, to: string, now: string): string | null {
  if (!from || !to) return "Elegí la fecha de llegada y la de salida.";
  if (from < now) return "La llegada no puede ser una fecha pasada.";
  if (nights(from, to) < 1) return "La salida tiene que ser después de la llegada.";
  if (nights(from, to) > 60) return "Para estadías de más de 60 noches, consultá por mensaje.";
  return null;
}

/** Porcentaje de noches ocupadas por reservas confirmadas en los próximos días. */
export function occupancy(units: Unit[], bookings: Booking[], from: string, days: number): number {
  const end = addDays(from, days);
  const taken = bookings.filter((b) => b.status === "confirmada")
    .reduce((sum, b) => sum + Math.max(0, nights(b.from < from ? from : b.from, b.to > end ? end : b.to)), 0);
  return units.length ? Math.round((taken / (units.length * days)) * 100) : 0;
}
