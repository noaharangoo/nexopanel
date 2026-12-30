import { ChevronLeft, ChevronRight, CreditCard, Gamepad2, Gift, Gem, Package, Wrench, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { CategoryKind } from "@/lib/domain";
import { initials, num } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buttonClass } from "./button";

export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-md bg-raised", className)} />;

export function Empty({ icon: Icon = Package, title, children, action }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <Icon className="size-6 text-fg-3" strokeWidth={1.5} aria-hidden />
      <p className="mt-4 font-display font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-fg-2">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions, back }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="mb-6">
      {back && <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-sm text-fg-3 hover:text-fg"><ChevronLeft className="size-4" />{back.label}</Link>}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-display text-[1.375rem] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
          {description && <div className="mt-1 text-sm text-fg-2">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-hover text-2xs font-semibold text-fg-2", className)}>{initials(name)}</span>;
}

const KIND_ICON: Record<CategoryKind, LucideIcon> = { game: Gamepad2, credits: Gem, giftcard: Gift, service: Wrench, other: CreditCard };
export function ProductThumb({ kind, image, className }: { kind: CategoryKind; image?: string | null; className?: string }) {
  const Icon = KIND_ICON[kind] ?? Package;
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-hover text-fg-3", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ya viene reducida desde el navegador */}
      {image ? <img src={image} alt="" className="size-full object-cover" loading="lazy" /> : <Icon className="size-[45%]" strokeWidth={1.6} aria-hidden />}
    </span>
  );
}

export function Pagination({ page, size, total, href }: { page: number; size: number; total: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (total === 0) return null;
  const nav = (p: number, label: string, icon: ReactNode) =>
    p >= 1 && p <= pages
      ? <Link href={href(p)} scroll={false} aria-label={label} className={buttonClass({ size: "icon-sm" })}>{icon}</Link>
      : <span aria-hidden className={buttonClass({ size: "icon-sm" }, "opacity-35")}>{icon}</span>;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-fg-3">
      <span className="tnum">{num((page - 1) * size + 1)} a {num(Math.min(page * size, total))} de {num(total)}</span>
      <div className="flex items-center gap-2"><span className="tnum">Página {page} de {pages}</span>{nav(page - 1, "Página anterior", <ChevronLeft />)}{nav(page + 1, "Página siguiente", <ChevronRight />)}</div>
    </div>
  );
}

/** Par etiqueta/valor para fichas. */
export const Fact = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div className={cn("min-w-0", className)}><dt className="text-xs text-fg-3">{label}</dt><dd className="mt-0.5 text-sm break-words">{children}</dd></div>
);
