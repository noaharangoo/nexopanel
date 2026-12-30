import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Renueva la sesión de Supabase y corta temprano las visitas anónimas al panel.
 * Es sólo una verificación optimista: cada página y acción vuelve a validar la
 * sesión, y la base de datos valida pertenencia y permisos en cada consulta.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  let signedIn = request.cookies.has("nx_session");

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookieOptions: { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims);
  }

  if (!signedIn && request.nextUrl.pathname.startsWith("/panel")) {
    return NextResponse.redirect(new URL("/ingresar", request.url));
  }
  return response;
}

export const config = { matcher: ["/panel/:path*", "/empezar", "/ingresar", "/registro", "/invitacion/:path*", "/auth/:path*"] };
