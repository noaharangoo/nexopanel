"use server";

import { z } from "zod";
import type { FormOptions, Notification, SearchResults } from "@/lib/domain";
import {
  businessSettingsSchema, categorySchema, customerSchema, inviteSchema, offerSchema, orderSchema, paymentMethodSchema, permissions,
  productSchema, rateSchema, statusSchema, supplierSchema,
} from "@/lib/schemas";
import { siteUrl } from "@/server/config";
import { call, mutate, safely } from "@/server/action";
import { requirePanel } from "@/server/session";
import { storeImage } from "@/server/uploads";

const id = z.uuid();
const ids = z.object({ id });
const maybeId = id.nullable();
const withId = <S extends z.ZodType>(schema: S) => z.object({ id: maybeId, data: schema });
/** Reubica los errores de { data: {...} } para que apunten al campo del formulario. */
async function save<S extends z.ZodType>(fn: string, rowId: string | null, schema: S, input: unknown) {
  return mutate(schema, input, (data, s) => call(s, fn, { p_id: maybeId.parse(rowId), p_data: data }));
}

// ---------------------------------------------------------------- pedidos
export async function createOrder(input: unknown) {
  return mutate(orderSchema, input, (data, s) => call<{ id: string; code: string }>(s, "create_order", { p_data: data }));
}
export async function updateOrder(orderId: string, input: unknown) {
  return mutate(orderSchema, input, (data, s) => call<{ id: string; code: string }>(s, "update_order", { p_id: id.parse(orderId), p_data: data }));
}
export async function changeStatus(input: { id: string; status: string; expected: string; note?: string }) {
  return mutate(z.object({ id, status: statusSchema, expected: statusSchema, note: z.string().trim().max(1000).optional() }), input,
    (d, s) => call<{ status: string }>(s, "change_order_status", { p_id: d.id, p_status: d.status, p_expected: d.expected, p_note: d.note ?? null }));
}
export async function verifyPayment(input: { id: string; expected: string; reference: string; confirm: boolean }) {
  return mutate(z.object({ id, expected: statusSchema, reference: z.string().trim().max(160, "Hasta 160 caracteres"), confirm: z.literal(true, { error: "Marcá la confirmación para continuar" }) }), input,
    (d, s) => call<{ status: string }>(s, "verify_payment", { p_id: d.id, p_reference: d.reference, p_confirm: d.confirm, p_expected: d.expected }));
}
const reason = z.object({ id, note: z.string().trim().min(1, "Este dato es obligatorio").max(500, "Hasta 500 caracteres") });
export async function revertPayment(input: { id: string; note: string }) {
  return mutate(reason, input, (d, s) => call<{ status: string }>(s, "revert_payment", { p_id: d.id, p_reason: d.note }));
}
export async function registerRefund(input: { id: string; note: string }) {
  return mutate(reason, input, (d, s) => call<{ status: string }>(s, "register_refund", { p_id: d.id, p_note: d.note }));
}
export async function addNote(input: { id: string; note: string }) {
  return mutate(z.object({ id, note: z.string().trim().min(1, "Escribí la observación").max(1000, "Hasta 1000 caracteres") }), input,
    (d, s) => call(s, "add_order_note", { p_id: d.id, p_note: d.note }));
}
export async function rotateTracking(orderId: string) {
  return mutate(ids, { id: orderId }, (d, s) => call<{ token: string }>(s, "rotate_tracking", { p_id: d.id }));
}

// ---------------------------------------------------------------- productos
export async function saveProduct(rowId: string | null, input: unknown) {
  return save("save_product", rowId, productSchema, input);
}
export async function duplicateProduct(rowId: string) {
  return mutate(ids, { id: rowId }, (d, s) => call(s, "duplicate_product", { p_id: d.id }));
}
export async function setProductActive(rowId: string, active: boolean) {
  return mutate(z.object({ id, active: z.boolean() }), { id: rowId, active }, (d, s) => call(s, "set_product_active", { p_id: d.id, p_active: d.active }));
}
export async function uploadImage(form: FormData) {
  return safely(async () => ({ url: await storeImage(await requirePanel(), form.get("file")) }));
}

// ---------------------------------------------------------------- clientes, proveedores y configuración
export async function saveCustomer(rowId: string | null, input: unknown) {
  return save("save_customer", rowId, customerSchema, input);
}
export async function saveSupplier(rowId: string | null, input: unknown) {
  return save("save_supplier", rowId, supplierSchema, input);
}
export async function saveOffer(supplierId: string, input: unknown) {
  return mutate(offerSchema, input, (d, s) => call(s, "save_offer", {
    p_supplier: id.parse(supplierId), p_product: d.product_id, p_cost: d.cost, p_currency: d.currency, p_available: d.available, p_main: d.main,
  }));
}
export async function saveCategory(rowId: string | null, input: unknown) {
  return save("save_category", rowId, categorySchema, input);
}
export async function savePaymentMethod(rowId: string | null, input: unknown) {
  return save("save_payment_method", rowId, paymentMethodSchema, input);
}
const deletable = {
  product: "delete_product", customer: "delete_customer", supplier: "delete_supplier", category: "delete_category", payment_method: "delete_payment_method", offer: "delete_offer",
} as const;
export type Deletable = keyof typeof deletable;
export async function remove(entity: Deletable, rowId: string) {
  return mutate(withId(z.enum(Object.keys(deletable) as [Deletable, ...Deletable[]])), { id: rowId, data: entity },
    (d, s) => call(s, deletable[d.data as Deletable], { p_id: d.id }));
}
export async function setRate(input: unknown) {
  return mutate(rateSchema, input, (d, s) => call(s, "set_exchange_rate", { p_currency: d.currency, p_rate: d.rate, p_note: d.note }));
}
export async function saveTemplate(key: string, body: string) {
  return mutate(z.object({ key: z.enum(["confirmation", "payment", "status", "delivery"]), body: z.string().trim().max(1000, "Hasta 1000 caracteres") }), { key, body },
    (d, s) => call(s, "save_template", { p_key: d.key, p_body: d.body }));
}
export async function updateBusiness(input: unknown) {
  return mutate(businessSettingsSchema, input, (data, s) => call(s, "update_business", { p_data: data }));
}
export async function updateProfile(input: unknown) {
  return mutate(z.object({ name: z.string().trim().min(1, "Escribí tu nombre").max(80, "Hasta 80 caracteres") }), input, async (d) => {
    const { rpc } = await import("@/server/db");
    return rpc<{ ok: true }>("update_profile", { p_name: d.name });
  });
}

// ---------------------------------------------------------------- equipo
export async function inviteMember(input: unknown) {
  return mutate(inviteSchema, input, async (d, s) => {
    const { token } = await call<{ token: string }>(s, "create_invitation", { p_email: d.email, p_role: d.role, p_permissions: d.permissions });
    return { url: `${siteUrl}/invitacion/${token}` };
  });
}
export async function revokeInvitation(rowId: string) {
  return mutate(ids, { id: rowId }, (d, s) => call(s, "revoke_invitation", { p_id: d.id }));
}
export async function updateMember(userId: string, input: unknown) {
  return mutate(z.object({ role: z.enum(["admin", "employee"]), permissions, active: z.boolean() }), input,
    (d, s) => call(s, "update_member", { p_user: id.parse(userId), p_role: d.role, p_permissions: d.permissions, p_active: d.active }));
}
export async function removeMember(userId: string) {
  return mutate(ids, { id: userId }, (d, s) => call(s, "remove_member", { p_user: d.id }));
}

// ---------------------------------------------------------------- lecturas bajo demanda
export async function search(q: string) {
  return safely(async () => call<SearchResults>(await requirePanel(), "global_search", { p_q: String(q).slice(0, 80) }));
}
export async function loadNotifications() {
  return safely(async () => call<{ unread: number; rows: Notification[] }>(await requirePanel(), "list_notifications"));
}
export async function markRead(notificationId: number | null) {
  return mutate(z.object({ id: z.number().int().positive().nullable() }), { id: notificationId }, (d, s) => call(s, "mark_notifications_read", { p_id: d.id }));
}
export async function loadFormOptions() {
  return safely(async () => call<FormOptions>(await requirePanel(), "form_options"));
}
