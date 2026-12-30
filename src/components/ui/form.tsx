"use client";

import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { Switch as RSwitch } from "radix-ui";
import { cloneElement, isValidElement, useId, useState, type ComponentProps, type ReactElement, type ReactNode } from "react";
import { parseNumber } from "@/lib/finance";
import { cn } from "@/lib/utils";

/** Etiqueta + control + ayuda o error, enlazados para lectores de pantalla. */
export function Field({ label, error, hint, optional, action, children, className }: {
  label: ReactNode; error?: string; hint?: ReactNode; optional?: boolean; action?: ReactNode; children: ReactElement<Record<string, unknown>>; className?: string;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={cn("min-w-0", className)}>
      <div className="mb-1.5 flex min-h-5 items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}{optional && <span className="ml-1.5 font-normal text-fg-3">opcional</span>}
        </label>
        {action}
      </div>
      {isValidElement(children) && cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={cn("mt-1.5 text-xs", error ? "text-bad" : "text-fg-3")}>{note}</p>}
    </div>
  );
}

export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn("field-control", className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea className={cn("field-control h-auto min-h-20 resize-y py-2 leading-relaxed", className)} {...p} />;

export function PasswordInput({ className, ...p }: ComponentProps<"input">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...p} type={show ? "text" : "password"} className={cn("pr-10", className)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-lg text-fg-3 hover:text-fg">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function Select({ className, children, wrapperClassName, ...p }: ComponentProps<"select"> & { wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select className={cn("field-control appearance-none truncate pr-8 [&>option]:bg-raised", className)} {...p}>{children}</select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
    </div>
  );
}

/** Campo numérico que acepta "1.250,50" y "1250.5". Entrega number | null. */
export function NumberInput({ value, onValue, prefix, suffix, className, ...p }: Omit<ComponentProps<"input">, "value" | "onChange" | "prefix"> & {
  value: number | null | undefined; onValue: (v: number | null) => void; prefix?: string; suffix?: string;
}) {
  const show = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-fg-3">{prefix}</span>}
      <input
        {...p} inputMode="decimal" autoComplete="off"
        className={cn("field-control tnum", className)}
        style={{ paddingLeft: prefix ? `${prefix.length * 0.56 + 1.35}rem` : undefined, paddingRight: suffix ? `${suffix.length * 0.56 + 1.2}rem` : undefined }}
        value={draft ?? show(value)}
        onChange={(e) => { setDraft(e.target.value); onValue(parseNumber(e.target.value)); }}
        onBlur={(e) => { setDraft(null); p.onBlur?.(e); }}
      />
      {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-fg-3">{suffix}</span>}
    </div>
  );
}

export function Switch({ label, hint, checked, onChange, disabled }: { label: ReactNode; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className={cn("flex items-start justify-between gap-4", disabled && "opacity-55")}>
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-xs text-fg-3">{hint}</span>}
      </label>
      <RSwitch.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled}
        className="relative mt-0.5 h-5 w-9 shrink-0 cursor-pointer rounded-full bg-hover ring-1 ring-line-2 transition-colors data-[state=checked]:bg-violet-strong data-[state=checked]:ring-transparent">
        <RSwitch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[1.125rem]" />
      </RSwitch.Root>
    </div>
  );
}

export function Checkbox({ children, className, ...p }: Omit<ComponentProps<"input">, "type"> & { children: ReactNode }) {
  return (
    <label className={cn("flex items-start gap-3 text-sm", className)}>
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-[var(--color-violet-strong)]" {...p} />
      <span>{children}</span>
    </label>
  );
}
