"use client";

import { X } from "lucide-react";
import { AlertDialog, Dialog as RDialog, DropdownMenu, Tooltip as RTooltip } from "radix-ui";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const scrim = "fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] data-[state=open]:animate-fade";
/** En celular aparece como hoja inferior; desde sm, centrado. */
const box = "fixed z-50 flex max-h-[92dvh] flex-col bg-panel shadow-pop outline-none inset-x-0 bottom-0 rounded-t-2xl data-[state=open]:animate-sheet sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:data-[state=open]:animate-fade";

export function Dialog({ open, onOpenChange, title, description, children, footer, size = "md" }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description?: ReactNode; children?: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg";
}) {
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className={scrim} />
        <RDialog.Content className={cn(box, { sm: "sm:max-w-md", md: "sm:max-w-xl", lg: "sm:max-w-3xl" }[size])} {...(description ? {} : { "aria-describedby": undefined })}>
          <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-4 sm:px-6">
            <div className="min-w-0">
              <RDialog.Title className="font-display text-lg leading-snug font-semibold">{title}</RDialog.Title>
              {description && <RDialog.Description className="mt-1 text-sm text-fg-2">{description}</RDialog.Description>}
            </div>
            <RDialog.Close asChild><Button variant="ghost" size="icon-sm" aria-label="Cerrar" className="-mt-1 -mr-2"><X /></Button></RDialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-0.5 pb-5 sm:px-6">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

/** Confirmación para acciones que no se pueden deshacer. */
export function Confirm({ open, onOpenChange, title, description, confirmLabel, onConfirm, tone = "danger" }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: ReactNode; description: ReactNode; confirmLabel: string; onConfirm: () => Promise<unknown>; tone?: "danger" | "primary";
}) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog.Root open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={scrim} />
        <AlertDialog.Content className={cn(box, "p-6 sm:max-w-md")}>
          <AlertDialog.Title className="font-display text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-fg-2">{description}</AlertDialog.Description>
          <div className="mt-6 flex justify-end gap-2">
            <AlertDialog.Cancel asChild><Button variant="ghost" disabled={busy}>Volver</Button></AlertDialog.Cancel>
            <Button variant={tone} loading={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{confirmLabel}</Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export function Menu({ trigger, children, align = "end", className }: { trigger: ReactNode; children: ReactNode; align?: "start" | "end"; className?: string }) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={6} collisionPadding={12} className={cn("z-50 min-w-48 rounded-xl bg-raised p-1.5 shadow-pop data-[state=open]:animate-pop [&_svg]:size-4 [&_svg]:shrink-0", className)}>{children}</DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
export function MenuItem({ children, onSelect, danger, disabled, asChild }: { children: ReactNode; onSelect?: () => void; danger?: boolean; disabled?: boolean; asChild?: boolean }) {
  return <DropdownMenu.Item asChild={asChild} disabled={disabled} onSelect={onSelect} className={cn("menu-item", danger && "text-bad data-[highlighted]:bg-bad/12 data-[highlighted]:text-bad")}>{children}</DropdownMenu.Item>;
}
export const MenuSeparator = () => <DropdownMenu.Separator className="my-1.5 h-px bg-line" />;
export const MenuLabel = ({ children }: { children: ReactNode }) => <DropdownMenu.Label className="px-2.5 pt-1 pb-1.5 text-xs text-fg-3">{children}</DropdownMenu.Label>;

export function Tooltip({ label, children, side = "top", enabled = true }: { label: ReactNode; children: ReactNode; side?: "top" | "right" | "bottom"; enabled?: boolean }) {
  if (!enabled) return children;
  return (
    <RTooltip.Provider delayDuration={250}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content side={side} sideOffset={6} className="z-[60] max-w-64 rounded-md bg-hover px-2.5 py-1.5 text-xs text-fg shadow-pop data-[state=delayed-open]:animate-fade">{label}</RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  );
}
