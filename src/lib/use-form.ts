"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { fieldErrors } from "./schemas";
import type { ActionResult } from "./utils";

/** Estado de formulario con validación Zod local y errores por campo del servidor. */
export function useForm<V extends object, T>({ initial, schema, action, onSuccess }: {
  initial: V; schema?: z.ZodType; action: (values: V) => Promise<ActionResult<T> | undefined>; onSuccess?: (data: T) => void;
}) {
  const [values, setValues] = useState<V>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const set = (patch: Partial<V>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => (Object.keys(patch).some((k) => e[k]) ? Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))) : e));
  };
  const submit = (e?: { preventDefault(): void }) => {
    e?.preventDefault();
    if (pending) return;
    setFormError(null);
    const check = schema?.safeParse(values);
    if (check && !check.success) return setErrors(fieldErrors(check.error));
    setErrors({});
    start(async () => {
      const r = await action(values);
      if (!r) return; // la acción redirigió
      if (r.ok) return onSuccess?.(r.data);
      setErrors(r.fields ?? {});
      setFormError(r.error);
    });
  };
  const reset = (v: V = initial) => { setValues(v); setErrors({}); setFormError(null); };
  return { values, set, errors, formError, pending, submit, reset };
}

/** Acción de un clic con aviso de resultado. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = <T,>(work: () => Promise<ActionResult<T> | undefined>, success?: string, then?: (data: T) => void) =>
    new Promise<boolean>((resolve) => start(async () => {
      const r = await work();
      if (!r) return resolve(true);
      if (r.ok) { if (success) toast.success(success); then?.(r.data); }
      else { toast.error(r.error); router.refresh(); }
      resolve(r.ok);
    }));
  return { run, pending };
}
