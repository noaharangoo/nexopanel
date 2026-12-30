import type { Metadata } from "next";
import Link from "next/link";
import { AcceptInvitation, AuthTitle, SignOutLink, SignUpForm } from "@/components/public/auth-forms";
import { ButtonLink } from "@/components/ui/button";
import { rpc } from "@/server/db";
import { getSession } from "@/server/session";

export const metadata: Metadata = { title: "Invitación", robots: { index: false } };

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = /^[0-9a-f]{64}$/.test(token);
  const invite = valid ? await rpc<{ business: string; email: string; role: string } | null>("get_invitation", { p_token: token }) : null;
  if (!invite) return <><AuthTitle title="Esta invitación ya no sirve">Venció, fue anulada o ya se usó. Pedí una nueva a quien te invitó.</AuthTitle><ButtonLink href="/ingresar">Ingresar</ButtonLink></>;
  const s = await getSession();
  const here = `/invitacion/${token}`;
  return (
    <>
      <AuthTitle title={`Sumate a ${invite.business}`}>Te invitaron como {invite.role === "admin" ? "administrador" : "empleado"} con el correo {invite.email}.</AuthTitle>
      {!s ? <><SignUpForm next={here} email={invite.email} /><p className="mt-6 text-center text-sm text-fg-2">¿Ya tenés cuenta con ese correo? <Link href={`/ingresar?next=${encodeURIComponent(here)}`} className="text-fg underline underline-offset-4">Ingresá</Link></p></>
        : s.user.email === invite.email ? <AcceptInvitation token={token} />
          : <p className="surface p-5 text-sm text-fg-2">Ahora estás con {s.user.email ?? "una sesión de demostración"}. <SignOutLink>Cerrá esa sesión</SignOutLink> y volvé a abrir el enlace.</p>}
    </>
  );
}
