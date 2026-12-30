import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { secureCookies, supabaseConfig } from "./config";

/** Cliente con la sesión del usuario. RLS se aplica siempre: no existe un cliente con service_role en la app. */
export async function supabase() {
  const jar = await cookies();
  return createServerClient(supabaseConfig!.url, supabaseConfig!.key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Los Server Components no pueden escribir cookies; proxy.ts renueva la sesión.
        }
      },
    },
  });
}
