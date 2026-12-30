import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-violet-strong text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] hover:bg-violet-hover",
  secondary: "border border-line-2 bg-raised text-fg hover:bg-hover",
  ghost: "text-fg-2 hover:bg-hover hover:text-fg",
  danger: "border border-bad/30 bg-bad/12 text-bad hover:bg-bad/20",
} as const;
const sizes = { sm: "h-8 px-2.5 text-xs", md: "h-9 px-3.5 text-sm", lg: "h-11 px-5 text-base", icon: "size-9", "icon-sm": "size-8" } as const;

export interface ButtonStyle { variant?: keyof typeof variants; size?: keyof typeof sizes }
export const buttonClass = ({ variant = "secondary", size = "md" }: ButtonStyle, className?: string) =>
  cn("inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0", variants[variant], sizes[size], className);

export function Button({ variant, size, className, loading, children, disabled, type = "button", ...props }: ComponentProps<"button"> & ButtonStyle & { loading?: boolean }) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass({ variant, size }, className)} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}
