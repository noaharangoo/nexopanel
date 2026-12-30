import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthTitle, DemoButton, SignInForm } from "@/components/public/auth-forms";
import { readParams, withParams, type SearchParams } from "@/lib/utils";
import { isEphemeral, isLocal } from "@/server/config";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Ingresar" };

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const p = await readParams(searchParams);
  if (await getSession()) redirect("/panel");
  return (
    <>
      <AuthTitle title="Ingresá a tu panel" />
      {p.error === "enlace" && <p role="alert" className="mb-4 rounded-lg bg-warn/10 px-3 py-2.5 text-sm text-warn">El enlace venció o ya fue usado. Ingresá o pedí uno nuevo.</p>}
      {isEphemeral ? <p className="rounded-lg bg-raised px-4 py-3 text-sm text-fg-2">Este servidor sólo ofrece la demo. Para usar cuentas propias hay que conectar Supabase.</p> : <SignInForm next={p.next} canReset={!isLocal} />}
      <div className="mt-6 space-y-3 text-center text-sm text-fg-2">
        {!isEphemeral && <p>¿Todavía no tenés cuenta? <Link href={withParams("/registro", { next: p.next })} className="text-fg underline underline-offset-4">Creá una</Link></p>}
        <DemoButton variant="ghost">Entrar a la demo sin cuenta</DemoButton>
      </div>
    </>
  );
}
