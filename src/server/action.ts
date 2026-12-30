import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { fieldErrors } from "@/lib/schemas";
import type { ActionResult } from "@/lib/utils";
import { AppError, rpc } from "./db";
import { requirePanel, type PanelSession } from "./session";

export async function safely<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof AppError) return { ok: false, error: e.message };
    console.error("[action]", e);
    return { ok: false, error: "No pudimos completar la acción. Probá de nuevo en unos segundos." };
  }
}

/** Mutación del panel: exige sesión, valida la entrada, ejecuta y refresca las vistas. */
export async function mutate<S extends z.ZodType, T = { id: string }>(
  schema: S, input: unknown, work: (data: z.output<S>, session: PanelSession) => Promise<T>,
): Promise<ActionResult<T>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Revisá los campos marcados.", fields: fieldErrors(parsed.error) };
  return safely(async () => {
    const data = await work(parsed.data, await requirePanel());
    revalidatePath("/panel", "layout");
    return data;
  });
}

export const call = <T = { id: string }>(s: PanelSession, fn: string, args: Record<string, unknown> = {}) =>
  rpc<T>(fn, { p_business: s.business.id, ...args });
