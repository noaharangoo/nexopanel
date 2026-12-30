import { cn } from "@/lib/utils";

/** Dos nodos unidos: comprador y proveedor. El trazo que los conecta forma la N. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--color-violet-strong)" />
      <path d="M10 23V10.5L22 21.5V9" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="10" r="3" fill="#fff" />
      <circle cx="22" cy="22" r="3" fill="#fff" />
    </svg>
  );
}
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-[1.0625rem] font-semibold tracking-[-0.01em]", className)}>
      <LogoMark /> NexoPanel
    </span>
  );
}
