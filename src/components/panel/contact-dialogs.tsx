"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { remove, saveCustomer, saveSupplier } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Confirm, Dialog } from "@/components/ui/overlay";
import { SUPPLIER_STATUS, type CustomerRow, type SupplierRow, type SupplierStatus } from "@/lib/domain";
import { customerSchema, supplierSchema } from "@/lib/schemas";
import { useAction, useForm } from "@/lib/use-form";

type CustomerFields = Pick<CustomerRow, "id" | "name" | "phone" | "email" | "player_id" | "notes">;
type SupplierFields = Pick<SupplierRow, "id" | "name" | "contact_name" | "phone" | "email" | "notes" | "status">;

function CustomerDialog({ customer, onClose }: { customer?: CustomerFields; onClose: () => void }) {
  const router = useRouter();
  const f = useForm({
    initial: { name: customer?.name ?? "", phone: customer?.phone ?? "", email: customer?.email ?? "", player_id: customer?.player_id ?? "", notes: customer?.notes ?? "" },
    schema: customerSchema, action: (v) => saveCustomer(customer?.id ?? null, v),
    onSuccess: (d) => { toast.success(customer ? "Cliente guardado" : "Cliente creado"); onClose(); if (!customer) router.push(`/panel/clientes/${d.id}`); },
  });
  const bind = (k: "name" | "phone" | "email" | "player_id" | "notes") => ({ value: f.values[k], onChange: (e: { target: { value: string } }) => f.set({ [k]: e.target.value }) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={customer ? "Editar cliente" : "Nuevo cliente"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>{customer ? "Guardar cliente" : "Crear cliente"}</Button></>}>
      <form onSubmit={f.submit} noValidate className="grid gap-4 sm:grid-cols-2"><button type="submit" hidden />
        <Field label="Nombre o alias" error={f.errors.name} className="sm:col-span-2"><Input autoFocus {...bind("name")} /></Field>
        <Field label="WhatsApp" optional error={f.errors.phone} hint="Con código de país"><Input inputMode="tel" placeholder="54 9 11 2345 6789" {...bind("phone")} /></Field>
        <Field label="ID de jugador habitual" optional error={f.errors.player_id}><Input autoComplete="off" {...bind("player_id")} /></Field>
        <Field label="Correo" optional error={f.errors.email} className="sm:col-span-2"><Input type="email" {...bind("email")} /></Field>
        <Field label="Notas" optional error={f.errors.notes} hint="No guardes contraseñas ni datos de acceso a cuentas." className="sm:col-span-2"><Textarea rows={3} {...bind("notes")} /></Field>
        {f.formError && <p role="alert" className="text-sm text-bad sm:col-span-2">{f.formError}</p>}
      </form>
    </Dialog>
  );
}

function SupplierDialog({ supplier, onClose }: { supplier?: SupplierFields; onClose: () => void }) {
  const router = useRouter();
  const f = useForm({
    initial: { name: supplier?.name ?? "", contact_name: supplier?.contact_name ?? "", phone: supplier?.phone ?? "", email: supplier?.email ?? "", notes: supplier?.notes ?? "", status: supplier?.status ?? ("active" as SupplierStatus) },
    schema: supplierSchema, action: (v) => saveSupplier(supplier?.id ?? null, v),
    onSuccess: (d) => { toast.success(supplier ? "Proveedor guardado" : "Proveedor creado"); onClose(); if (!supplier) router.push(`/panel/proveedores/${d.id}`); },
  });
  const bind = (k: "name" | "contact_name" | "phone" | "email" | "notes") => ({ value: f.values[k], onChange: (e: { target: { value: string } }) => f.set({ [k]: e.target.value }) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={supplier ? "Editar proveedor" : "Nuevo proveedor"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>{supplier ? "Guardar proveedor" : "Crear proveedor"}</Button></>}>
      <form onSubmit={f.submit} noValidate className="grid gap-4 sm:grid-cols-2"><button type="submit" hidden />
        <Field label="Nombre" error={f.errors.name}><Input autoFocus {...bind("name")} /></Field>
        <Field label="Estado"><Select value={f.values.status} onChange={(e) => f.set({ status: e.target.value as SupplierStatus })}>{Object.entries(SUPPLIER_STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Persona de contacto" optional error={f.errors.contact_name}><Input {...bind("contact_name")} /></Field>
        <Field label="WhatsApp" optional error={f.errors.phone}><Input inputMode="tel" placeholder="54 9 11 2345 6789" {...bind("phone")} /></Field>
        <Field label="Correo" optional error={f.errors.email} className="sm:col-span-2"><Input type="email" {...bind("email")} /></Field>
        <Field label="Notas" optional error={f.errors.notes} hint="Horarios, demoras, condiciones. No guardes usuarios ni contraseñas del proveedor." className="sm:col-span-2"><Textarea rows={3} {...bind("notes")} /></Field>
        {f.formError && <p role="alert" className="text-sm text-bad sm:col-span-2">{f.formError}</p>}
      </form>
    </Dialog>
  );
}

export function NewContactButton({ kind, openNew = false }: { kind: "customer" | "supplier"; openNew?: boolean }) {
  const [open, setOpen] = useState(openNew);
  const router = useRouter();
  const path = usePathname();
  const close = () => { setOpen(false); if (openNew) router.replace(path, { scroll: false }); };
  return <><Button variant="primary" onClick={() => setOpen(true)}><Plus /> {kind === "customer" ? "Nuevo cliente" : "Nuevo proveedor"}</Button>{open && (kind === "customer" ? <CustomerDialog onClose={close} /> : <SupplierDialog onClose={close} />)}</>;
}

export function ContactActions(props: { kind: "customer"; item: CustomerFields } | { kind: "supplier"; item: SupplierFields }) {
  const router = useRouter();
  const { run } = useAction();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const customer = props.kind === "customer";
  return (
    <>
      <Button onClick={() => setEdit(true)}><Pencil /> Editar</Button>
      <Button variant="ghost" size="icon" aria-label={customer ? "Eliminar cliente" : "Eliminar proveedor"} onClick={() => setDel(true)}><Trash2 /></Button>
      {edit && (props.kind === "customer" ? <CustomerDialog customer={props.item} onClose={() => setEdit(false)} /> : <SupplierDialog supplier={props.item} onClose={() => setEdit(false)} />)}
      <Confirm open={del} onOpenChange={setDel} title={`Eliminar a ${props.item.name}`} confirmLabel={customer ? "Eliminar cliente" : "Eliminar proveedor"}
        description={customer ? "Se borran sus datos de contacto y notas. Sus pedidos se conservan con el nombre, para que tus números no cambien." : "Se borran sus datos y sus costos. Los productos quedan sin proveedor y los pedidos conservan el historial."}
        onConfirm={async () => { if (await run(() => remove(props.kind, props.item.id), customer ? "Cliente eliminado" : "Proveedor eliminado")) router.push(customer ? "/panel/clientes" : "/panel/proveedores"); setDel(false); }} />
    </>
  );
}
