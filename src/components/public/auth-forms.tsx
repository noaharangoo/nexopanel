"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";
import { acceptInvitation, createBusiness, requestPasswordReset, setNewPassword, signIn, signOut, signUp, startDemo } from "@/actions/auth";
import { Button, type ButtonStyle } from "@/components/ui/button";
import { Field, Input, PasswordInput, Select } from "@/components/ui/form";
import { COMMON_CURRENCIES } from "@/lib/domain";
import { businessSchema, signInSchema, signUpSchema } from "@/lib/schemas";
import { useForm } from "@/lib/use-form";

const FormError = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="rounded-lg bg-bad/10 px-3 py-2.5 text-sm text-bad">{children}</p> : null);
export const AuthTitle = ({ title, children }: { title: string; children?: ReactNode }) => <div className="mb-7"><h1 className="font-display text-2xl font-semibold tracking-[-0.02em]">{title}</h1>{children && <p className="mt-2 text-sm text-fg-2">{children}</p>}</div>;

export function DemoButton({ children = "Probar la demo", className, ...style }: ButtonStyle & { children?: ReactNode; className?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="relative inline-flex flex-col">
      <Button {...style} className={className} loading={pending} onClick={() => start(async () => { const r = await startDemo(); if (r && !r.ok) setError(r.error); })}>{pending ? "Preparando la demo" : children}</Button>
      {error && <span role="alert" className="mt-2 max-w-72 text-sm text-bad">{error}</span>}
    </span>
  );
}

export function SignInForm({ next, canReset }: { next?: string; canReset: boolean }) {
  const f = useForm({ initial: { email: "", password: "" }, schema: signInSchema, action: (v) => signIn(v, next) });
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <Field label="Correo" error={f.errors.email}><Input type="email" autoComplete="email" autoFocus value={f.values.email} onChange={(e) => f.set({ email: e.target.value })} /></Field>
      <Field label="Contraseña" error={f.errors.password} action={canReset && <Link href="/recuperar" className="text-xs text-fg-3 hover:text-fg">La olvidé</Link>}><PasswordInput autoComplete="current-password" value={f.values.password} onChange={(e) => f.set({ password: e.target.value })} /></Field>
      <FormError>{f.formError}</FormError>
      <Button type="submit" variant="primary" size="lg" loading={f.pending} className="w-full">Ingresar</Button>
    </form>
  );
}

export function SignUpForm({ next, email }: { next?: string; email?: string }) {
  const [sent, setSent] = useState(false);
  const f = useForm({ initial: { name: "", email: email ?? "", password: "" }, schema: signUpSchema, action: (v) => signUp(v, next), onSuccess: () => setSent(true) });
  if (sent) return <div className="surface p-6"><MailCheck className="size-6 text-violet-fg" strokeWidth={1.6} /><p className="mt-4 font-display font-semibold">Revisá tu correo</p><p className="mt-1 text-sm text-fg-2">Enviamos un enlace a {f.values.email}. Abrilo para activar la cuenta. Si no aparece, mirá en spam.</p></div>;
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <Field label="Tu nombre" error={f.errors.name}><Input autoComplete="name" autoFocus value={f.values.name} onChange={(e) => f.set({ name: e.target.value })} /></Field>
      <Field label="Correo" error={f.errors.email}><Input type="email" autoComplete="email" readOnly={!!email} value={f.values.email} onChange={(e) => f.set({ email: e.target.value })} /></Field>
      <Field label="Contraseña" error={f.errors.password} hint="Al menos 10 caracteres. No uses la de tus cuentas de juego."><PasswordInput autoComplete="new-password" value={f.values.password} onChange={(e) => f.set({ password: e.target.value })} /></Field>
      <FormError>{f.formError}</FormError>
      <Button type="submit" variant="primary" size="lg" loading={f.pending} className="w-full">Crear cuenta</Button>
    </form>
  );
}

export function RecoverForm() {
  const [sent, setSent] = useState(false);
  const f = useForm({ initial: { email: "" }, action: (v) => requestPasswordReset(v), onSuccess: () => setSent(true) });
  if (sent) return <p className="surface p-6 text-sm text-fg-2">Si {f.values.email} tiene una cuenta, le enviamos un enlace para elegir otra contraseña.</p>;
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <Field label="Correo" error={f.errors.email}><Input type="email" autoComplete="email" autoFocus value={f.values.email} onChange={(e) => f.set({ email: e.target.value })} /></Field>
      <FormError>{f.formError}</FormError><Button type="submit" variant="primary" size="lg" loading={f.pending} className="w-full">Enviar enlace</Button>
    </form>
  );
}

export function NewPasswordForm() {
  const f = useForm({ initial: { password: "" }, action: (v) => setNewPassword(v) });
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <Field label="Contraseña nueva" error={f.errors.password} hint="Al menos 10 caracteres."><PasswordInput autoComplete="new-password" autoFocus value={f.values.password} onChange={(e) => f.set({ password: e.target.value })} /></Field>
      <FormError>{f.formError}</FormError><Button type="submit" variant="primary" size="lg" loading={f.pending} className="w-full">Guardar y entrar</Button>
    </form>
  );
}

export function BusinessSetupForm() {
  const f = useForm({ initial: { name: "", currency: "ARS", phone: "" }, schema: businessSchema, action: (v) => createBusiness(v) });
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <Field label="Nombre del negocio" error={f.errors.name} hint="Lo ve el comprador en el seguimiento."><Input autoFocus value={f.values.name} onChange={(e) => f.set({ name: e.target.value })} /></Field>
      <Field label="Moneda en la que llevás tus números" error={f.errors.currency}><Select value={f.values.currency} onChange={(e) => f.set({ currency: e.target.value })}>{COMMON_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
      <Field label="WhatsApp del negocio" optional error={f.errors.phone} hint="Con código de país. Podés sumarlo después."><Input inputMode="tel" placeholder="54 9 11 2345 6789" value={f.values.phone} onChange={(e) => f.set({ phone: e.target.value })} /></Field>
      <FormError>{f.formError}</FormError>
      <Button type="submit" variant="primary" size="lg" loading={f.pending} className="w-full">Abrir mi panel</Button>
      <p className="text-center text-xs text-fg-3">Empezás con categorías y medios de pago de ejemplo. Los cambiás cuando quieras.</p>
    </form>
  );
}

export function SignOutLink({ children }: { children: ReactNode }) {
  return <button type="button" onClick={() => signOut()} className="underline underline-offset-4 hover:text-fg">{children}</button>;
}

export function AcceptInvitation({ token }: { token: string }) {
  const f = useForm({ initial: {}, action: () => acceptInvitation(token) });
  return <form onSubmit={f.submit} className="space-y-4"><FormError>{f.formError}</FormError><Button type="submit" variant="primary" size="lg" loading={f.pending} className="w-full">Sumarme al equipo</Button></form>;
}
