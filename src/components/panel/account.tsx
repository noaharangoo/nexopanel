"use client";

import { toast } from "sonner";
import { changePassword, signOut } from "@/actions/auth";
import { updateProfile } from "@/actions/panel";
import { Button } from "@/components/ui/button";
import { Field, Input, PasswordInput } from "@/components/ui/form";
import { useForm } from "@/lib/use-form";
import { usePanel } from "./context";

export function Account({ name }: { name: string }) {
  const { email, anonymous } = usePanel();
  const p = useForm({ initial: { name }, action: (v) => updateProfile(v), onSuccess: () => { toast.success("Nombre actualizado"); } });
  const w = useForm({ initial: { current: "", password: "" }, action: (v) => changePassword(v), onSuccess: () => { toast.success("Contraseña cambiada"); w.reset(); } });
  return (
    <>
      <form onSubmit={p.submit} noValidate className="surface space-y-4 p-5 sm:p-6">
        <h2 className="font-display font-semibold">Tu perfil</h2>
        <Field label="Nombre" error={p.errors.name ?? p.formError ?? undefined} hint="Aparece en el historial de cada pedido."><Input value={p.values.name} onChange={(e) => p.set({ name: e.target.value })} autoComplete="name" /></Field>
        {email && <Field label="Correo"><Input value={email} disabled /></Field>}
        <Button type="submit" loading={p.pending} disabled={p.values.name === name}>Guardar nombre</Button>
      </form>
      {anonymous ? (
        <section className="surface p-5 sm:p-6"><h2 className="font-display font-semibold">Estás en la demo</h2><p className="mt-1 text-sm text-fg-2">Esta sesión es temporal. Con una cuenta propia empezás de cero, con tus datos guardados.</p><Button variant="primary" className="mt-4" onClick={() => signOut("/registro")}>Crear mi cuenta</Button></section>
      ) : (
        <form onSubmit={w.submit} noValidate className="surface space-y-4 p-5 sm:p-6">
          <h2 className="font-display font-semibold">Contraseña</h2><input type="text" name="username" autoComplete="username" defaultValue={email ?? ""} hidden />
          <Field label="Contraseña actual" error={w.errors.current}><PasswordInput value={w.values.current} onChange={(e) => w.set({ current: e.target.value })} autoComplete="current-password" /></Field>
          <Field label="Contraseña nueva" error={w.errors.password} hint="Al menos 10 caracteres."><PasswordInput value={w.values.password} onChange={(e) => w.set({ password: e.target.value })} autoComplete="new-password" /></Field>
          {w.formError && <p role="alert" className="text-sm text-bad">{w.formError}</p>}
          <Button type="submit" loading={w.pending}>Cambiar contraseña</Button>
        </form>
      )}
    </>
  );
}
