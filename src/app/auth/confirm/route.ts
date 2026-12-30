import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isLocal, siteUrl } from "@/server/config";
import { safeNext, withParams } from "@/lib/utils";
import { supabase } from "@/server/supabase";

/** Destino de los correos de Supabase: confirmación de cuenta y cambio de contraseña. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const target = safeNext(q.get("next"));
  if (!isLocal) {
    const client = await supabase();
    const code = q.get("code");
    const hash = q.get("token_hash");
    const type = q.get("type") as EmailOtpType | null;
    const { error } = code
      ? await client.auth.exchangeCodeForSession(code)
      : hash && type ? await client.auth.verifyOtp({ token_hash: hash, type }) : { error: new Error("sin código") };
    if (!error) return NextResponse.redirect(new URL(target, siteUrl));
    // Supabase sólo agrega "code" después de validar el correo. Si el canje falla es
    // porque el enlace se abrió en otro navegador (por ejemplo, el de la app de correo).
    if (code) {
      const recovery = target === "/nueva-clave";
      return NextResponse.redirect(new URL(withParams("/ingresar", { aviso: recovery ? "navegador" : "confirmado", next: recovery ? undefined : target }), siteUrl));
    }
  }
  return NextResponse.redirect(new URL("/ingresar?aviso=enlace", siteUrl));
}
