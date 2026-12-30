import { z } from "zod";
import { ORDER_STATUSES, PERMISSIONS } from "./domain";

/** Validación compartida: el formulario la usa al instante y el servidor la repite. */
const text = (max: number) => z.string().trim().max(max, `Hasta ${max} caracteres`);
const required = (msg: string, max: number) => text(max).min(1, msg);
const optional = (max: number) => text(max).nullish().transform((v) => v || null);
const uuid = z.uuid("Referencia inválida");
const optionalId = z.union([uuid, z.literal("")]).nullish().transform((v) => v || null);
const amount = (msg = "Ingresá un número válido") => z.number({ error: msg }).min(0, "No puede ser negativo").max(1e11, "Es demasiado grande");
const optionalAmount = amount().nullish();
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3,5}$/, "Usá el código, por ejemplo USD");
const phone = z.string().trim().nullish().transform((v) => v?.replace(/\D/g, "") || null)
  .refine((v) => !v || (v.length >= 8 && v.length <= 15), "Incluí código de país y área, por ejemplo 54 9 11 2345 6789");
const optionalEmail = z.union([z.literal(""), z.email("Correo inválido").max(160)]).nullish().transform((v) => v || null);
export const permissions = z.array(z.enum(PERMISSIONS.map((p) => p.key) as [string, ...string[]]));

export const email = z.string().trim().toLowerCase().pipe(z.email("Escribí un correo válido").max(160));
export const password = z.string().min(10, "Usá al menos 10 caracteres").max(72, "Hasta 72 caracteres");
export const signUpSchema = z.object({ name: required("Escribí tu nombre", 80), email, password });
export const signInSchema = z.object({ email, password: z.string().min(1, "Escribí tu contraseña").max(200) });

export const businessSchema = z.object({ name: text(80).min(2, "Al menos 2 caracteres"), currency, phone });
export const businessSettingsSchema = z.object({
  name: text(80).min(2, "Al menos 2 caracteres"), base_currency: currency, timezone: z.string().min(1).max(60), whatsapp_phone: phone,
  order_prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,6}$/, "De 1 a 6 letras o números"),
  tracking_contact: z.boolean(), tracking_message: optional(280),
});

export const productSchema = z.object({
  name: required("El producto necesita un nombre", 120), description: optional(1000), image_url: optional(500),
  category_id: uuid.or(z.literal("")).refine((v) => v !== "", "Elegí una categoría"), supplier_id: optionalId,
  price_amount: amount("Ingresá el precio de venta"), price_currency: currency, cost_amount: optionalAmount, cost_currency: currency.nullish(), active: z.boolean(),
});
export const customerSchema = z.object({
  name: required("Escribí un nombre o alias", 80), phone, email: optionalEmail, player_id: optional(60), notes: optional(2000),
});
export const supplierSchema = z.object({
  name: required("El proveedor necesita un nombre", 80), contact_name: optional(80), phone, email: optionalEmail, notes: optional(2000), status: z.enum(["active", "paused", "blocked"]),
});
export const offerSchema = z.object({
  product_id: uuid.or(z.literal("")).refine((v) => v !== "", "Elegí un producto"), cost: amount("Ingresá el costo"), currency, available: z.boolean(), main: z.boolean(),
});
export const categorySchema = z.object({
  name: required("Escribí un nombre", 60), kind: z.enum(["game", "credits", "giftcard", "service", "other"]), requires_player_id: z.boolean(), player_id_label: required("Escribí cómo se llama ese dato", 40),
});
export const paymentMethodSchema = z.object({
  name: required("Escribí un nombre", 60), fee_percent: amount().max(100, "Hasta 100 %"), fee_fixed: amount(), active: z.boolean(),
});
export const rateSchema = z.object({
  currency, rate: z.number({ error: "Ingresá la cotización" }).positive("Debe ser mayor que cero").max(1e9, "Es demasiado grande"), note: optional(120),
});
export const orderSchema = z.object({
  request_id: uuid.nullish(), customer_id: optionalId, customer_name: optional(80), customer_phone: phone,
  product_id: optionalId, product_name: optional(120), category_id: optionalId, player_id: optional(60), supplier_id: optionalId,
  quantity: z.number({ error: "Ingresá la cantidad" }).int("Sin decimales").min(1, "Al menos 1").max(10000, "Hasta 10.000"),
  unit_price: amount("Ingresá el precio de venta"), sale_currency: currency, sale_rate: z.number().positive("Debe ser mayor que cero").nullish(),
  unit_cost: optionalAmount, cost_currency: currency.nullish(), cost_rate: z.number().positive("Debe ser mayor que cero").nullish(),
  payment_method_id: optionalId, fee_percent: amount().max(100, "Hasta 100 %").nullish(), fee_fixed: optionalAmount,
  ordered_at: z.iso.datetime({ offset: true, message: "Fecha inválida" }).nullish(), note: optional(1000),
}).superRefine((d, ctx) => {
  if (!d.customer_id && !d.customer_name) ctx.addIssue({ code: "custom", path: ["customer_id"], message: "Elegí un cliente o escribí uno nuevo" });
  if (!d.product_id && !d.product_name) ctx.addIssue({ code: "custom", path: ["product_id"], message: "Elegí un producto" });
  if (!d.product_id && !d.category_id) ctx.addIssue({ code: "custom", path: ["category_id"], message: "Elegí una categoría" });
});
export const statusSchema = z.enum(ORDER_STATUSES);
export const inviteSchema = z.object({ email, role: z.enum(["admin", "employee"]), permissions });

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of error.issues) out[String(i.path[0] ?? "form")] ??= i.message;
  return out;
}
