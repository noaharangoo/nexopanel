import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isLocal, siteUrl } from "@/server/config";
import { safeNext } from "@/lib/utils";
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
  }
  return NextResponse.redirect(new URL("/ingresar?error=enlace", siteUrl));
}
