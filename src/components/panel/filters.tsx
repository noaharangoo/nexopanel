"use client";

import { LoaderCircle, Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { cn, withParams } from "@/lib/utils";

export interface FilterDef { key: string; label: string; options?: { value: string; label: string }[]; type?: "date" }

/** Filtros guardados en la URL: se pueden compartir, recargar y volver atrás. */
export function Filters({ params, placeholder, defs }: { params: Record<string, string>; placeholder: string; defs: FilterDef[] }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.q ?? "");
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const apply = (patch: Record<string, string>) =>
    start(() => router.replace(withParams(path, { ...params, q: q.trim(), pagina: undefined, nuevo: undefined, ...patch }), { scroll: false }));
  const activeCount = defs.filter((d) => params[d.key]).length;
  const Icon = pending ? LoaderCircle : Search;

  return (
    <div className="flex flex-wrap items-center gap-2 p-3 sm:px-4">
      <div className="relative min-w-0 flex-1 basis-56">
        <Icon className={cn("pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-3", pending && "animate-spin")} aria-hidden />
        <input type="search" aria-label="Buscar" placeholder={placeholder} value={q} className="field-control pl-9 [&::-webkit-search-cancel-button]:hidden"
          onChange={(e) => { const v = e.target.value; setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => apply({ q: v.trim() }), 280); }} />
        {q && <button type="button" aria-label="Borrar búsqueda" onClick={() => { clearTimeout(timer.current); setQ(""); apply({ q: "" }); }} className="absolute inset-y-0 right-0 grid w-9 place-items-center text-fg-3 hover:text-fg"><X className="size-4" /></button>}
      </div>
      {defs.length > 0 && <Button className="md:hidden" onClick={() => setOpen(!open)} aria-expanded={open}><SlidersHorizontal /> Filtros{activeCount > 0 && ` (${activeCount})`}</Button>}
      <div className={cn("w-full flex-wrap items-center gap-2 md:flex md:w-auto", open ? "flex" : "hidden")}>
        {defs.map((d) => d.type === "date" ? (
          <label key={d.key} className="flex flex-1 items-center gap-2 text-xs text-fg-3 md:flex-none">{d.label}
            <input type="date" value={params[d.key] ?? ""} onChange={(e) => apply({ [d.key]: e.target.value })} className="field-control w-full px-2 text-xs md:w-[8.4rem]" /></label>
        ) : (
          <Select key={d.key} aria-label={d.label} value={params[d.key] ?? ""} onChange={(e) => apply({ [d.key]: e.target.value })} wrapperClassName="flex-1 basis-36 md:flex-none" className={cn("md:w-auto md:max-w-48", !params[d.key] && "text-fg-2")}>
            <option value="">{d.label}</option>
            {d.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        ))}
        {(activeCount > 0 || params.q) && <Button variant="ghost" onClick={() => { setQ(""); start(() => router.replace(withParams(path, { estado: defs.some((d) => d.key === "estado") ? undefined : params.estado }), { scroll: false })); }}>Limpiar</Button>}
      </div>
    </div>
  );
}
