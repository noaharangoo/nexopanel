import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthTitle, DemoButton, SignUpForm } from "@/components/public/auth-forms";
import { readParams, withParams, type SearchParams } from "@/lib/utils";
import { isEphemeral, isLocal } from "@/server/config";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function SignUpPage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  if (await getSession()) redirect("/panel");
  if (isEphemeral) return <><AuthTitle title="Las cuentas todavía no están habilitadas">Este servidor sólo ofrece la demo. Para registrar negocios reales hay que conectar Supabase.</AuthTitle><DemoButton variant="primary" size="lg" className="w-full">Probar la demo</DemoButton></>;
  return (
    <>
      <AuthTitle title="Creá tu cuenta">En dos pasos tenés tu negocio listo para cargar el primer pedido.</AuthTitle>
      <SignUpForm next={p.next} />
      {isLocal && <p className="mt-4 text-xs text-fg-3">Esta instalación guarda las cuentas en su propio servidor. Para producción, conectá Supabase.</p>}
      <p className="mt-6 text-center text-sm text-fg-2">¿Ya tenés cuenta? <Link href={withParams("/ingresar", { next: p.next })} className="text-fg underline underline-offset-4">Ingresá</Link></p>
    </>
  );
}
