import type { TemplateKey } from "./domain";

export const TEMPLATE_INFO: Record<TemplateKey, { title: string; hint: string; body: string }> = {
  confirmation: {
    title: "Confirmación", hint: "Al registrar el pedido",
    body: "Hola {cliente}, registramos tu pedido {pedido} en {negocio}.\n\n{producto}\nTotal: {total}\n\nSeguí el estado acá: {seguimiento}",
  },
  payment: {
    title: "Recordatorio de pago", hint: "Mientras falta el pago",
    body: "Hola {cliente}, tu pedido {pedido} ({producto}) está reservado.\n\nTotal a pagar: {total} por {medio}. Cuando envíes el comprobante lo revisamos y lo procesamos.",
  },
  status: {
    title: "Estado del pedido", hint: "Ante cualquier cambio",
    body: "Hola {cliente}, novedades de tu pedido {pedido}: {estado}.\n\nPodés ver el detalle acá: {seguimiento}",
  },
  delivery: {
    title: "Entrega", hint: "Cuando ya entregaste",
    body: "Hola {cliente}, entregamos tu pedido {pedido}: {producto}.\n\n¿Lo recibiste bien? Cualquier cosa, respondé este mensaje. Gracias por comprar en {negocio}.",
  },
};
export const TEMPLATE_KEYS = Object.keys(TEMPLATE_INFO) as TemplateKey[];

export const TEMPLATE_VARS = {
  cliente: "Nombre del cliente", pedido: "Número de operación", producto: "Producto y cantidad", total: "Total a pagar", estado: "Estado actual",
  medio: "Medio de pago", id: "ID de jugador", seguimiento: "Enlace de seguimiento", negocio: "Nombre de tu negocio",
} as const;
export type TemplateVars = Record<keyof typeof TEMPLATE_VARS, string>;

/** Reemplaza {variables}; deja a la vista las que no existen para que se noten. */
export const renderTemplate = (body: string, vars: TemplateVars) =>
  body.replace(/\{(\w+)\}/g, (m, k: string) => (Object.hasOwn(vars, k) ? vars[k as keyof TemplateVars] : m));

/** Enlace oficial "click to chat". Sin teléfono, WhatsApp pide elegir el contacto. */
export const whatsappLink = (phone: string | null | undefined, message: string) =>
  `https://wa.me/${phone?.replace(/\D/g, "") ?? ""}?text=${encodeURIComponent(message)}`;

/** Presenta un teléfono guardado como dígitos. */
export function prettyPhone(p: string | null | undefined): string {
  if (!p) return "";
  const ar = /^549(\d{2})(\d{4})(\d{4})$/.exec(p);
  return ar ? `+54 9 ${ar[1]} ${ar[2]}-${ar[3]}` : `+${p}`;
}
