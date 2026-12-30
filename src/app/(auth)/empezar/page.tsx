import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthTitle, BusinessSetupForm, SignOutLink } from "@/components/public/auth-forms";
import { readParams, type SearchParams } from "@/lib/utils";
import { getSession, getUser } from "@/server/session";

export const metadata: Metadata = { title: "Tu negocio" };

export default async function StartPage({ searchParams }: { searchParams: SearchParams }) {
  const [p, s, user] = await Promise.all([readParams(searchParams), getSession(), getUser()]);
  if (!s) redirect("/ingresar");
  if (s.business && (p.nuevo !== "1" || user?.anonymous)) redirect("/panel");
  return (
    <>
      <AuthTitle title={s.business ? "Creá otro negocio" : "Contanos de tu negocio"}>{s.business ? "Tiene sus propios datos, separados del resto." : "Con esto armamos tu panel."}</AuthTitle>
      <BusinessSetupForm />
      <p className="mt-6 text-center text-sm text-fg-3">{s.business ? <Link href="/panel" className="underline underline-offset-4 hover:text-fg">Volver a {s.business.name}</Link> : <>Entraste como {s.user.email}. <SignOutLink>Salir</SignOutLink></>}</p>
    </>
  );
}
