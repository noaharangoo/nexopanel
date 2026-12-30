"use client";

import { MessageCircle, UserPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { inviteMember, removeMember, revokeInvitation, updateMember } from "@/actions/panel";
import { Button, buttonClass } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Switch } from "@/components/ui/form";
import { Avatar } from "@/components/ui/misc";
import { Confirm, Dialog } from "@/components/ui/overlay";
import { Tag } from "@/components/ui/status";
import { DEFAULT_EMPLOYEE, PERMISSIONS, type Invitation, type Permission, type TeamMember } from "@/lib/domain";
import { inviteSchema } from "@/lib/schemas";
import { useAction, useForm } from "@/lib/use-form";
import { whatsappLink } from "@/lib/whatsapp";
import { usePanel } from "./context";
import { CopyButton } from "./order-share";

type Role = "admin" | "employee";

function Access({ role, permissions, onChange }: { role: Role; permissions: Permission[]; onChange: (p: { role?: Role; permissions?: Permission[] }) => void }) {
  return (
    <>
      <Field label="Rol"><Select value={role} onChange={(e) => onChange({ role: e.target.value as Role })}><option value="employee">Empleado, con permisos a elección</option><option value="admin">Administrador, controla todo</option></Select></Field>
      {role === "employee" ? (
        <fieldset><legend className="mb-2 text-sm font-medium">Permisos</legend>
          <div className="divide-y divide-line rounded-lg border border-line">{PERMISSIONS.map((p) => (
            <Checkbox key={p.key} className="px-3.5 py-2.5" checked={permissions.includes(p.key)} onChange={(e) => onChange({ permissions: e.target.checked ? [...permissions, p.key] : permissions.filter((x) => x !== p.key) })}><span className="block leading-tight">{p.label}</span><span className="text-xs text-fg-3">{p.hint}</span></Checkbox>))}</div>
        </fieldset>
      ) : <p className="rounded-lg bg-warn/10 px-3.5 py-2.5 text-sm text-warn">Va a poder ver costos, cambiar la configuración y administrar al equipo.</p>}
    </>
  );
}

export function Team({ members, invitations, me }: { members: TeamMember[]; invitations: Invitation[]; me: string }) {
  const { date, anonymous } = usePanel();
  const { run } = useAction();
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  return (
    <>
      <section className="surface">
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"><div><h2 className="font-display font-semibold">Equipo</h2><p className="text-sm text-fg-2">Cada persona entra con su propia cuenta.</p></div><Button variant="primary" onClick={() => setInviting(true)} disabled={anonymous}><UserPlus /> Invitar</Button></div>
        {anonymous && <p className="border-t border-line px-5 py-3 text-xs text-fg-3 sm:px-6">En la demo no se pueden invitar personas. Con tu cuenta, sí.</p>}
        <ul className="divide-y divide-line border-t border-line">{members.map((m) => (
          <li key={m.user_id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6"><Avatar name={m.name || m.email || "?"} />
            <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-medium">{m.name || "Sin nombre"}{m.user_id === me && <span className="font-normal text-fg-3"> (vos)</span>}</span><span className="block truncate text-xs text-fg-3">{m.email ?? "Sin correo"}</span></span>
            {!m.active && <Tag tone="warn">Suspendido</Tag>}<span className="hidden text-sm text-fg-2 sm:block">{m.role === "admin" ? "Administrador" : `Empleado, ${m.permissions.length} permisos`}</span>
            <Button size="sm" onClick={() => setEditing(m)}>Editar acceso</Button></li>))}</ul>
      </section>
      {invitations.length > 0 && <section className="surface"><h2 className="px-5 py-4 font-display font-semibold sm:px-6">Invitaciones pendientes</h2>
        <ul className="divide-y divide-line border-t border-line">{invitations.map((i) => <li key={i.id} className="flex items-center gap-3 px-5 py-3 text-sm sm:px-6"><span className="min-w-0 flex-1"><span className="block truncate">{i.email}</span><span className="text-xs text-fg-3">{i.expired ? "Vencida" : `Vence el ${date(i.expires_at, "day")}`}</span></span><Button size="sm" variant="ghost" onClick={() => run(() => revokeInvitation(i.id), "Invitación anulada")}>Anular</Button></li>)}</ul></section>}
      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
      {editing && <MemberDialog key={editing.user_id} member={editing} onClose={() => setEditing(null)} onRemove={() => { setRemoving(editing); setEditing(null); }} />}
      <Confirm open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title={`Quitar a ${removing?.name || removing?.email}`} description="Pierde el acceso de inmediato. Lo que hizo sigue figurando en el historial." confirmLabel="Quitar del equipo" onConfirm={async () => { await run(() => removeMember(removing!.user_id), "Persona quitada del equipo"); setRemoving(null); }} />
    </>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { business } = usePanel();
  const [url, setUrl] = useState<string | null>(null);
  const f = useForm({ initial: { email: "", role: "employee" as Role, permissions: DEFAULT_EMPLOYEE }, schema: inviteSchema, action: (v) => inviteMember(v), onSuccess: (d) => setUrl(d.url) });
  if (url) return (
    <Dialog open onOpenChange={(o) => !o && onClose()} size="sm" title="Invitación lista" description={`Compartí este enlace con ${f.values.email}. Vence en 7 días y sólo funciona con ese correo.`} footer={<Button variant="primary" onClick={onClose}>Listo</Button>}>
      <Input readOnly value={url} aria-label="Enlace de invitación" onFocus={(e) => e.target.select()} />
      <div className="mt-3 flex gap-2"><CopyButton text={url} label="Copiar" className="flex-1">Copiar enlace</CopyButton><a className={buttonClass({}, "flex-1")} target="_blank" rel="noopener noreferrer" href={whatsappLink(null, `Te invito a sumarte a ${business.name} en NexoPanel: ${url}`)}><MessageCircle /> Enviar por WhatsApp</a></div>
      <p className="mt-3 text-xs text-fg-3">Por seguridad, no vas a poder verlo de nuevo. Si lo perdés, creá otra invitación.</p>
    </Dialog>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Invitar al equipo" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>Crear invitación</Button></>}>
      <form onSubmit={f.submit} noValidate className="space-y-4"><button type="submit" hidden />
        <Field label="Correo" error={f.errors.email}><Input type="email" autoFocus value={f.values.email} onChange={(e) => f.set({ email: e.target.value })} /></Field>
        <Access role={f.values.role} permissions={f.values.permissions} onChange={f.set} />{f.formError && <p role="alert" className="text-sm text-bad">{f.formError}</p>}
      </form>
    </Dialog>
  );
}

function MemberDialog({ member, onClose, onRemove }: { member: TeamMember; onClose: () => void; onRemove: () => void }) {
  const f = useForm({ initial: { role: member.role as Role, permissions: member.permissions, active: member.active }, action: (v) => updateMember(member.user_id, v), onSuccess: () => { toast.success("Acceso actualizado"); onClose(); } });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={member.name || member.email} description="Los cambios se aplican en su próxima acción." footer={<><Button variant="danger" onClick={onRemove} className="mr-auto">Quitar del equipo</Button><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="primary" loading={f.pending} onClick={() => f.submit()}>Guardar acceso</Button></>}>
      <form onSubmit={f.submit} className="space-y-4"><Access role={f.values.role} permissions={f.values.permissions} onChange={f.set} /><Switch label="Acceso habilitado" hint="Suspendé el acceso sin perder su configuración." checked={f.values.active} onChange={(active) => f.set({ active })} />{f.formError && <p role="alert" className="text-sm text-bad">{f.formError}</p>}</form>
    </Dialog>
  );
}
