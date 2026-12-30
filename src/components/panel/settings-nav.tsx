"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function SettingsNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Configuración" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:px-0">
      {items.map((i) => <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined} className={cn("rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors", path === i.href ? "bg-raised font-medium" : "text-fg-2 hover:text-fg")}>{i.label}</Link>)}
    </nav>
  );
}
