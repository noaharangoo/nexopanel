"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { businessSchema, email, fieldErrors, password, signInSchema, signUpSchema } from "@/lib/schemas";
import { safeNext, UUID, type ActionResult } from "@/lib/utils";
import { safely } from "@/server/action";
import { isEphemeral, isLocal, secureCookies, siteUrl } from "@/server/config";
import { AppError, rpc } from "@/server/db";
import { localChangePassword, localSignIn, localSignInDemo, localSignOut, localSignUp } from "@/server/local/auth";
import { throttled } from "@/server/rate-limit";
import { BUSINESS_COOKIE, getUser } from "@/server/session";
import { supabase } from "@/server/supabase";

const TOO_MANY = "Demasiados intentos. Esperá unos minutos y probá de nuevo.";
const fail = (error: string, fields?: Record<string, string>): ActionResult<never> => ({ ok: false, error, fields });

function authMessage(code: string | undefined, fallback: string): string {
  const map: Record<string, string> = {
    invalid_credentials: "El correo o la contraseña no coinciden.",
    email_not_confirmed: "Falta confirmar tu correo. Buscá el mensaje que te enviamos.",
    user_already_exists: "Ya existe una cuenta con ese correo. Probá ingresar.",
    weak_password: "Esa contraseña es fácil de adivinar. Probá con otra más larga.",
    same_password: "La nueva contraseña tiene que ser distinta de la actual.",
    over_request_rate_limit: TOO_MANY,
    over_email_send_rate_limit: "Ya enviamos varios correos. Esperá unos minutos antes de pedir otro.",
    anonymous_provider_disabled: "La demo no está habilitada en este servidor. Activá los ingresos anónimos en Supabase Auth.",
    signup_disabled: "Los registros están cerrados en este momento.",
  };
  return (code && map[code]) || fallback;
}

async function setBusiness(id: string) {
  (await cookies()).set(BUSINESS_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/", maxAge: 31536000 });
}

export async function signIn(input: unknown, next?: string): Promise<ActionResult<null>> {
  const p = signInSchema.safeParse(input);
  if (!p.success) return fail("Revisá los campos marcados.", fieldErrors(p.error));
  if (await throttled("signin", 10, 10)) return fail(TOO_MANY);
  const r = await safely(async () => {
    if (isLocal) {
      const error = await localSignIn(p.data.email, p.data.password);
      if (error) throw new AppError(error, "NX401");
    } else {
      const { error } = await (await supabase()).auth.signInWithPassword(p.data);
      if (error) throw new AppError(authMessage(error.code, "No pudimos iniciar sesión. Probá de nuevo."), "NX401");
    }
    return null;
  });
  if (r.ok) redirect(safeNext(next));
  return r;
}

export async function signUp(input: unknown, next?: string): Promise<ActionResult<{ confirm: boolean }>> {
  const p = signUpSchema.safeParse(input);
  if (!p.success) return fail("Revisá los campos marcados.", fieldErrors(p.error));
  if (isEphemeral) return fail("Este servidor sólo ofrece la demo: para crear cuentas hay que conectar Supabase.");
  if (await throttled("signup", 6, 60)) return fail(TOO_MANY);
  const target = next ? safeNext(next) : "/empezar";
  const r = await safely(async () => {
    if (isLocal) {
      const error = await localSignUp(p.data.name, p.data.email, p.data.password);
      if (error) throw new AppError(error, "NX409");
      return { confirm: false };
    }
    const { data, error } = await (await supabase()).auth.signUp({
      email: p.data.email, password: p.data.password,
      options: { data: { full_name: p.data.name }, emailRedirectTo: `${siteUrl}/auth/confirm?next=${encodeURIComponent(target)}` },
    });
    if (error) throw new AppError(authMessage(error.code, "No pudimos crear la cuenta. Probá de nuevo."), "NX400");
    return { confirm: !data.session };
  });
  if (r.ok && !r.data.confirm) redirect(target);
  return r;
}

/** Abre un negocio ficticio, privado para cada visitante. */
export async function startDemo(): Promise<ActionResult<null>> {
  if (await throttled("demo", 8, 60)) return fail(TOO_MANY);
  const r = await safely(async () => {
    if (isLocal) await localSignInDemo();
    else {
      const client = await supabase();
      const { error } = await client.auth.signInAnonymously({ options: { data: { full_name: "Invitado demo" } } });
      if (error) throw new AppError(authMessage(error.code, "No pudimos abrir la demo. Probá de nuevo."), "NX400");
    }
    const { id } = await rpc<{ id: string }>("create_demo_business");
    await setBusiness(id);
    return null;
  });
  if (r.ok) redirect("/panel");
  return r;
}

export async function resetDemo(): Promise<ActionResult<null>> {
  if (!(await getUser())?.anonymous) return fail("Esta acción sólo está disponible en la demo.");
  if (await throttled("demo-reset", 10, 60)) return fail(TOO_MANY);
  const r = await safely(async () => {
    await setBusiness((await rpc<{ id: string }>("create_demo_business")).id);
    return null;
  });
  if (r.ok) redirect("/panel");
  return r;
}

export async function signOut(to: "/" | "/registro" = "/") {
  if (isLocal) await localSignOut();
  else await (await supabase()).auth.signOut({ scope: "local" });
  (await cookies()).delete(BUSINESS_COOKIE);
  redirect(to === "/registro" ? "/registro" : "/");
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult<null>> {
  const p = z.object({ email }).safeParse(input);
  if (!p.success) return fail("Revisá el correo.", fieldErrors(p.error));
  if (isLocal) return fail("Este servidor no tiene envío de correos configurado.");
  if (await throttled("reset", 5, 30)) return fail(TOO_MANY);
  const { error } = await (await supabase()).auth.resetPasswordForEmail(p.data.email, { redirectTo: `${siteUrl}/auth/confirm?next=/nueva-clave` });
  if (error?.code?.startsWith("over_")) return fail(authMessage(error.code, TOO_MANY));
  if (error) console.error("[auth] reset", error.code);
  return { ok: true, data: null }; // misma respuesta exista o no la cuenta
}

export async function setNewPassword(input: unknown): Promise<ActionResult<null>> {
  const p = z.object({ password }).safeParse(input);
  if (!p.success) return fail("Revisá la contraseña.", fieldErrors(p.error));
  if (isLocal || !(await getUser())) return fail("El enlace venció. Pedí uno nuevo.");
  const { error } = await (await supabase()).auth.updateUser({ password: p.data.password });
  if (error) return fail(authMessage(error.code, "No pudimos cambiar la contraseña."));
  redirect("/panel");
}

export async function changePassword(input: unknown): Promise<ActionResult<null>> {
  const p = z.object({ current: z.string().min(1, "Escribí tu contraseña actual").max(200), password }).safeParse(input);
  if (!p.success) return fail("Revisá los campos marcados.", fieldErrors(p.error));
  if (await throttled("password", 8, 15)) return fail(TOO_MANY);
  return safely(async () => {
    const user = await getUser();
    if (!user || user.anonymous) throw new AppError("La demo no tiene contraseña.", "NX403");
    if (isLocal) {
      const error = await localChangePassword(user.id, p.data.current, p.data.password);
      if (error) throw new AppError(error, "NX400");
      return null;
    }
    const client = await supabase();
    const { data } = await client.auth.getUser();
    const check = await client.auth.signInWithPassword({ email: data.user?.email ?? "", password: p.data.current });
    if (check.error) throw new AppError("La contraseña actual no es correcta.", "NX400");
    const { error } = await client.auth.updateUser({ password: p.data.password });
    if (error) throw new AppError(authMessage(error.code, "No pudimos cambiar la contraseña."), "NX400");
    return null;
  });
}

export async function createBusiness(input: unknown): Promise<ActionResult<null>> {
  const p = businessSchema.safeParse(input);
  if (!p.success) return fail("Revisá los campos marcados.", fieldErrors(p.error));
  const r = await safely(async () => {
    const user = await getUser();
    if (!user) throw new AppError("Tu sesión venció. Ingresá de nuevo.", "NX401");
    if (user.anonymous) throw new AppError("Creá una cuenta para abrir tu negocio.", "NX403");
    const { id } = await rpc<{ id: string }>("create_business", { p_name: p.data.name, p_currency: p.data.currency, p_phone: p.data.phone });
    await setBusiness(id);
    return null;
  });
  if (r.ok) redirect("/panel");
  return r;
}

/** La cookie sólo expresa una preferencia: la base ignora negocios ajenos. */
export async function switchBusiness(id: string) {
  if (UUID.test(id)) await setBusiness(id);
  redirect("/panel");
}

export async function acceptInvitation(token: string): Promise<ActionResult<null>> {
  const r = await safely(async () => {
    const { business_id } = await rpc<{ business_id: string }>("accept_invitation", { p_token: String(token) });
    await setBusiness(business_id);
    return null;
  });
  if (r.ok) redirect("/panel");
  return r;
}
