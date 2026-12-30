"use client";

import { BadgeCheck, Ellipsis, Pencil, RotateCcw, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { changeStatus, registerRefund, revertPayment, verifyPayment } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { Dialog, Menu, MenuItem, MenuSeparator } from "@/components/ui/overlay";
import { STATUS_STYLE } from "@/components/ui/status";
import { STATUS_ACTION, STATUS_LABEL, type OrderDetail, type OrderStatus } from "@/lib/domain";
import { useAction, useForm } from "@/lib/use-form";
import { usePanel } from "./context";
import { toast } from "sonner";

const NOTE_HINT: Partial<Record<OrderStatus, { label: string; required?: boolean }>> = {
  review: { label: "Qué hay que revisar", required: true },
  cancelled: { label: "Motivo de la cancelación" },
};

export function OrderActions({ order }: { order: OrderDetail }) {
  const { can, isAdmin, money } = usePanel();
  const { run, pending } = useAction();
  const [dialog, setDialog] = useState<"verify" | "revert" | "refund" | OrderStatus | null>(null);
  const close = () => setDialog(null);

  const canVerify = can("payments.verify") && order.payment_status === "pending" && ["pending_payment", "review"].includes(order.status);
  const next = can("orders.status") ? order.next : [];
  const move = (status: OrderStatus, note?: string) => run(() => changeStatus({ id: order.id, status, expected: order.status, note }), `${order.code}: ${STATUS_LABEL[status].toLowerCase()}`);
  const direct = next.filter((n) => !NOTE_HINT[n]);
  const primary = canVerify && order.status === "pending_payment" ? null : direct.includes("processing") && order.status === "paid" ? "processing" : direct.includes("delivered") ? "delivered" : direct[0];
  const secondary = next.filter((n) => n !== primary);
  const canRefund = can("payments.verify") && order.payment_status === "verified";
  const noteTarget = dialog && dialog in STATUS_LABEL ? (dialog as OrderStatus) : null;
  const hasMenu = secondary.length > 0 || canRefund || (isAdmin && order.payment_status === "verified") || can("orders.edit");

  return (
    <>
      {canVerify && <Button variant="primary" onClick={() => setDialog("verify")}><BadgeCheck /> Verificar pago</Button>}
      {primary && <Button variant={canVerify ? "secondary" : "primary"} loading={pending} onClick={() => move(primary)}>{STATUS_ACTION[primary]}</Button>}
      {can("orders.edit") && <Link href={`/panel/pedidos/${order.id}/editar`} className="hidden h-9 items-center gap-2 rounded-lg border border-line-2 bg-raised px-3.5 text-sm font-medium hover:bg-hover sm:inline-flex"><Pencil className="size-4" /> Editar</Link>}
      {hasMenu && (
        <Menu trigger={<Button size="icon" aria-label="Más acciones"><Ellipsis /></Button>}>
          {can("orders.edit") && <MenuItem asChild><Link href={`/panel/pedidos/${order.id}/editar`}><Pencil /> Editar</Link></MenuItem>}
          {secondary.map((n) => { const I = STATUS_STYLE[n].icon; return <MenuItem key={n} danger={n === "cancelled"} onSelect={() => (NOTE_HINT[n] ? setDialog(n) : move(n))}><I /> {STATUS_ACTION[n]}</MenuItem>; })}
          {order.payment_status === "verified" && (canRefund || isAdmin) && <MenuSeparator />}
          {canRefund && <MenuItem onSelect={() => setDialog("refund")}><Undo2 /> Registrar devolución</MenuItem>}
          {isAdmin && order.payment_status === "verified" && <MenuItem onSelect={() => setDialog("revert")}><RotateCcw /> Revertir verificación</MenuItem>}
        </Menu>
      )}

      {dialog === "verify" && <VerifyDialog order={order} total={money(order.sale_total)} onClose={close} />}
      {noteTarget && <NoteDialog title={STATUS_ACTION[noteTarget]} field={NOTE_HINT[noteTarget]?.label ?? "Observación"} required={NOTE_HINT[noteTarget]?.required}
        description={noteTarget === "cancelled" ? (order.payment_status === "verified" ? "El pago figura verificado: después de cancelar, registrá la devolución cuando la hagas." : "El comprador verá el pedido como cancelado en su seguimiento.") : "El equipo recibe un aviso y el pedido queda detenido hasta que lo resuelvan."}
        confirm={STATUS_ACTION[noteTarget]} danger={noteTarget === "cancelled"} onClose={close} onSubmit={(note) => changeStatus({ id: order.id, status: noteTarget, expected: order.status, note })} done={`${order.code}: ${STATUS_LABEL[noteTarget].toLowerCase()}`} />}
      {dialog === "refund" && <NoteDialog title="Registrar devolución" field="Cómo devolviste el dinero" required description={`NexoPanel no mueve dinero. Usalo sólo si ya devolviste ${money(order.sale_total)} por fuera. El pedido queda cancelado y deja de sumar en tus ventas.`} confirm="Registrar devolución" onClose={close} onSubmit={(note) => registerRefund({ id: order.id, note })} done="Devolución registrada" />}
      {dialog === "revert" && <NoteDialog title="Revertir verificación" field="Motivo" required description="Para corregir un pago marcado por error. Queda en el historial con tu nombre." confirm="Revertir" danger onClose={close} onSubmit={(note) => revertPayment({ id: order.id, note })} done="Verificación revertida" />}
    </>
  );
}

function VerifyDialog({ order, total, onClose }: { order: OrderDetail; total: string; onClose: () => void }) {
  const f = useForm({
    initial: { reference: "", confirm: false }, action: (v) => verifyPayment({ id: order.id, expected: order.status, ...v }),
    onSuccess: () => { toast.success(`Pago de ${order.code} verificado`); onClose(); },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="sm" title="Verificar pago" description={`${order.code}, ${order.customer_name}`}
      footer={<><Button variant="ghost" onClick={onClose}>Volver</Button><Button variant="primary" loading={f.pending} disabled={!f.values.confirm} onClick={() => f.submit()}>Confirmar pago</Button></>}>
      <form onSubmit={f.submit} className="space-y-5">
        <p className="rounded-lg bg-raised px-4 py-3 text-sm text-fg-2">Tenés que haber recibido <strong className="block font-display text-2xl font-semibold text-fg">{total}</strong>{order.payment_method_name && `por ${order.payment_method_name}`}</p>
        <Field label="Referencia del pago" optional error={f.errors.reference} hint="Número de operación o de comprobante. No guardes datos de tarjetas."><Input value={f.values.reference} onChange={(e) => f.set({ reference: e.target.value })} /></Field>
        <Checkbox checked={f.values.confirm} onChange={(e) => f.set({ confirm: e.target.checked })}>Entré a mi cuenta y comprobé que el dinero está acreditado. Un comprobante en imagen no alcanza.</Checkbox>
        {f.formError && <p role="alert" className="text-sm text-bad">{f.formError}</p>}
      </form>
    </Dialog>
  );
}

function NoteDialog({ title, description, field, required, confirm, danger, onClose, onSubmit, done }: {
  title: string; description: string; field: string; required?: boolean; confirm: string; danger?: boolean; onClose: () => void; onSubmit: (note: string) => ReturnType<typeof changeStatus>; done: string;
}) {
  const [missing, setMissing] = useState(false);
  const f = useForm({ initial: { note: "" }, action: (v) => onSubmit(v.note), onSuccess: () => { toast.success(done); onClose(); } });
  const submit = (e?: React.FormEvent) => { e?.preventDefault(); if (required && !f.values.note.trim()) return setMissing(true); f.submit(); };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="sm" title={title} description={description}
      footer={<><Button variant="ghost" onClick={onClose}>Volver</Button><Button variant={danger ? "danger" : "primary"} loading={f.pending} onClick={() => submit()}>{confirm}</Button></>}>
      <form onSubmit={submit}>
        <Field label={field} optional={!required} error={missing ? "Este dato es obligatorio" : f.errors.note}><Textarea rows={3} value={f.values.note} onChange={(e) => { setMissing(false); f.set({ note: e.target.value }); }} /></Field>
        {f.formError && <p role="alert" className="mt-3 text-sm text-bad">{f.formError}</p>}
      </form>
    </Dialog>
  );
}
