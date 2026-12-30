import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Business, Permission, SessionContext } from "@/lib/domain";
import { UUID } from "@/lib/utils";
import { isLocal } from "./config";
import { AppError, rpc } from "./db";
import { localUser } from "./local/auth";
import { supabase } from "./supabase";

export const BUSINESS_COOKIE = "nx_business";
export type PanelSession = Omit<SessionContext, "business" | "role"> & { business: Business; role: "admin" | "employee"; isAdmin: boolean; can: (p: Permission) => boolean };

/** Usuario autenticado, validado contra la firma del token (Supabase) o la base local. */
export const getUser = cache(async (): Promise<{ id: string; anonymous: boolean } | null> => {
  if (isLocal) return localUser();
  const { data } = await (await supabase()).auth.getClaims();
  return data?.claims ? { id: data.claims.sub, anonymous: Boolean(data.claims.is_anonymous) } : null;
});

export const getSession = cache(async (): Promise<SessionContext | null> => {
  if (!(await getUser())) return null;
  const chosen = (await cookies()).get(BUSINESS_COOKIE)?.value;
  try {
    const ctx = await rpc<SessionContext | null>("get_session_context", { p_business: chosen && UUID.test(chosen) ? chosen : null });
    return ctx?.user ? ctx : null;
  } catch (e) {
    if (e instanceof AppError && e.code === "NX401") return null;
    throw e;
  }
});

/** Sesión con negocio activo. Redirige si falta alguna de las dos cosas. */
export const requirePanel = cache(async (): Promise<PanelSession> => {
  const s = await getSession();
  if (!s) redirect("/ingresar");
  if (!s.business || !s.role) redirect("/empezar");
  const granted = new Set(s.permissions);
  return { ...s, business: s.business, role: s.role, isAdmin: s.role === "admin", can: (p) => granted.has(p) };
});
