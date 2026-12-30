"use client";

import { toast } from "sonner";
import { updateBusiness } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/form";
import { COMMON_CURRENCIES, type Business } from "@/lib/domain";
import { businessSettingsSchema } from "@/lib/schemas";
import { useForm } from "@/lib/use-form";

const ZONES = ["America/Argentina/Buenos_Aires", "America/Montevideo", "America/Santiago", "America/Asuncion", "America/La_Paz", "America/Sao_Paulo", "America/Lima", "America/Bogota", "America/Caracas", "America/Mexico_City", "America/New_York", "Europe/Madrid", "UTC"];

export function BusinessForm({ business: b, currencyLocked }: { business: Business; currencyLocked: boolean }) {
  const f = useForm({
    initial: { name: b.name, base_currency: b.base_currency, timezone: b.timezone, whatsapp_phone: b.whatsapp_phone ?? "", order_prefix: b.order_prefix, tracking_contact: b.tracking_contact, tracking_message: b.tracking_message ?? "" },
    schema: businessSettingsSchema, action: (v) => updateBusiness(v), onSuccess: () => { toast.success("Configuración guardada"); },
  });
  const { values: v, set, errors } = f;
  return (
    <form onSubmit={f.submit} noValidate className="surface divide-y divide-line">
      <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
        <h2 className="font-display font-semibold sm:col-span-2">Datos del negocio</h2>
        <Field label="Nombre" error={errors.name} className="sm:col-span-2"><Input value={v.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Moneda base" error={errors.base_currency} hint={currencyLocked ? "Fija: ya hay pedidos registrados." : "Todos los totales se muestran en esta moneda."}><Select value={v.base_currency} disabled={currencyLocked} onChange={(e) => set({ base_currency: e.target.value })}>{[...new Set([b.base_currency, ...COMMON_CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Prefijo de pedidos" error={errors.order_prefix} hint={`Así: ${v.order_prefix.toUpperCase() || "NX"}-1234`}><Input value={v.order_prefix} maxLength={6} onChange={(e) => set({ order_prefix: e.target.value })} className="uppercase" /></Field>
        <Field label="Zona horaria" hint="Define a qué día pertenece cada venta." className="sm:col-span-2"><Select value={v.timezone} onChange={(e) => set({ timezone: e.target.value })}>{[...new Set([b.timezone, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace("America/Argentina/", "").replace(/^\w+\//, "").replace(/_/g, " ")}</option>)}</Select></Field>
      </div>
      <div className="grid gap-4 p-5 sm:p-6">
        <h2 className="font-display font-semibold">Página de seguimiento</h2>
        <Field label="WhatsApp del negocio" optional error={errors.whatsapp_phone} hint="Con código de país, por ejemplo 54 9 11 2345 6789"><Input inputMode="tel" value={v.whatsapp_phone} onChange={(e) => set({ whatsapp_phone: e.target.value })} /></Field>
        <Switch label="Mostrar botón de contacto al comprador" hint="Usa el WhatsApp de arriba. Si está apagado, tu número no aparece." checked={v.tracking_contact} onChange={(tracking_contact) => set({ tracking_contact })} />
        <Field label="Mensaje para el comprador" optional error={errors.tracking_message} hint={`${v.tracking_message.length} de 280`}><Textarea rows={2} maxLength={280} value={v.tracking_message} onChange={(e) => set({ tracking_message: e.target.value })} placeholder="Ej.: entregamos todos los días de 9 a 23 h" /></Field>
      </div>
      <div className="flex items-center justify-end gap-4 px-5 py-3.5 sm:px-6">{f.formError && <p role="alert" className="text-sm text-bad">{f.formError}</p>}<Button type="submit" variant="primary" loading={f.pending}>Guardar cambios</Button></div>
    </form>
  );
}
