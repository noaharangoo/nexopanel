import "server-only";
import { isLocal } from "./config";
import { localUser } from "./local/auth";
import { localRpc } from "./local/engine";
import { supabase } from "./supabase";

/** Error de negocio con un mensaje pensado para mostrarse tal cual. */
export class AppError extends Error {
  constructor(message: string, readonly code: string) {
    super(message);
  }
}

function translate(e: unknown, fn: string): never {
  const { code = "", message = "" } = (e ?? {}) as { code?: string; message?: string };
  if (code.startsWith("NX")) throw new AppError(message, code);
  if (code.startsWith("22") || code.startsWith("23")) {
    console.error(`[db] ${fn}: ${code} ${message}`);
    throw new AppError("Hay un dato que no cumple el formato esperado. Revisalo y probá de nuevo.", "NX400");
  }
  if (code === "42501" || code === "PGRST301" || code === "PGRST303") throw new AppError("Tu sesión venció. Ingresá de nuevo.", "NX401");
  console.error(`[db] ${fn}: ${code} ${message}`);
  throw new Error("La base de datos no respondió como esperábamos.");
}

/** Única puerta a los datos: funciones SQL ejecutadas con la identidad del usuario. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const clean = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
  if (isLocal) {
    const user = await localUser();
    return (await localRpc(user?.id ?? null, fn, clean).catch((e) => translate(e, fn))) as T;
  }
  const { data, error } = await (await supabase()).rpc(fn, clean);
  if (error) translate(error, fn);
  return data as T;
}
