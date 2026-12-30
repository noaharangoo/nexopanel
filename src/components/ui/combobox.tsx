"use client";

import { Command } from "cmdk";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

export interface Option { value: string; label: string; hint?: string; group?: string; disabled?: boolean }

/** Selector con búsqueda. Con onCreate permite sumar un valor nuevo escribiéndolo. */
export function Combobox({ value, onChange, options, placeholder, searchPlaceholder = "Buscar…", empty = "Sin resultados", onCreate, createLabel, clearable, displayValue, ...aria }: {
  value: string | null; onChange: (v: string | null) => void; options: Option[]; placeholder: string; searchPlaceholder?: string; empty?: string;
  onCreate?: (text: string) => void; createLabel?: (text: string) => string; clearable?: string; displayValue?: string; id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const listId = useId();
  const current = options.find((o) => o.value === value);
  const groups = [...new Set(options.map((o) => o.group ?? ""))];
  const exact = options.some((o) => o.label.toLowerCase() === q.trim().toLowerCase());
  const pick = (v: string | null) => { onChange(v); setOpen(false); setQ(""); };
  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(""); }} modal>
      <Popover.Trigger asChild>
        <button type="button" role="combobox" aria-expanded={open} aria-controls={listId} aria-haspopup="dialog" {...aria} className="field-control flex items-center justify-between gap-2 text-left">
          <span className={cn("truncate", !current && !displayValue && "text-fg-3")}>{displayValue || current?.label || placeholder}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-fg-3" aria-hidden />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content id={listId} align="start" sideOffset={6} collisionPadding={12} className="z-[60] w-[max(var(--radix-popover-trigger-width),16rem)] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl bg-raised shadow-pop data-[state=open]:animate-pop">
          <Command loop>
            <Command.Input value={q} onValueChange={setQ} placeholder={searchPlaceholder} className="h-10 w-full border-b border-line bg-transparent px-3.5 text-sm outline-none placeholder:text-fg-3" />
            <Command.List className="max-h-64 overflow-y-auto p-1.5">
              {!(onCreate && q.trim()) && <Command.Empty className="px-3 py-6 text-center text-sm text-fg-3">{empty}</Command.Empty>}
              {clearable && !q && <Command.Item value="__none" onSelect={() => pick(null)} className="menu-item">{clearable}</Command.Item>}
              {groups.map((g) => (
                <Command.Group key={g} heading={g || undefined} className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-fg-3">
                  {options.filter((o) => (o.group ?? "") === g).map((o) => (
                    <Command.Item key={o.value} value={`${o.label} ${o.hint ?? ""} ${o.value}`} disabled={o.disabled} onSelect={() => pick(o.value)} className="menu-item">
                      <span className="min-w-0 flex-1 truncate">{o.label}</span>
                      {o.hint && <span className="tnum shrink-0 text-xs text-fg-3">{o.hint}</span>}
                      <Check className={cn("size-4 text-violet-fg", o.value !== value && "hidden")} />
                    </Command.Item>
                  ))}
                </Command.Group>
              ))}
              {onCreate && q.trim() && !exact && (
                <Command.Item forceMount value={`__new ${q}`} onSelect={() => { onCreate(q.trim()); setOpen(false); setQ(""); }} className="menu-item text-violet-fg">
                  <Plus className="size-4" /> {createLabel?.(q.trim()) ?? `Agregar "${q.trim()}"`}
                </Command.Item>
              )}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
