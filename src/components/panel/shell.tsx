"use client";

import { ChevronsUpDown, LogOut, Menu as MenuIcon, PanelLeft, Plus, RotateCcw, Search, UserPlus, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog as RDialog } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { resetDemo, signOut, switchBusiness } from "@/actions/auth";
import { Button, ButtonLink } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/misc";
import { Menu, MenuItem, MenuLabel, MenuSeparator, Tooltip } from "@/components/ui/overlay";
import { useAction } from "@/lib/use-form";
import { cn } from "@/lib/utils";
import { CommandPalette } from "./command-palette";
import { usePanel } from "./context";
import { isActive, NAV, NAV_SECONDARY, type NavItem } from "./nav";
import { NotificationBell } from "./notifications";

export const SIDEBAR_COOKIE = "nx_sidebar";

function NavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed?: boolean; onNavigate?: () => void }) {
  const active = isActive(usePathname(), item.href);
  return (
    <Tooltip label={item.label} side="right" enabled={!!collapsed}>
      <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} aria-label={collapsed ? item.label : undefined}
        className={cn("flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors", collapsed && "justify-center px-0", active ? "bg-raised font-medium text-fg" : "text-fg-2 hover:bg-raised/60 hover:text-fg")}>
        <item.icon className={cn("size-[1.0625rem] shrink-0", active ? "text-violet-fg" : "text-fg-3")} strokeWidth={1.8} aria-hidden />
        {!collapsed && item.label}
      </Link>
    </Tooltip>
  );
}

function BusinessSwitcher({ businesses, collapsed }: { businesses: { id: string; name: string; role: string }[]; collapsed?: boolean }) {
  const { business, anonymous } = usePanel();
  return (
    <Menu align="start" className="w-60" trigger={
      <button type="button" className={cn("flex h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-raised/60", collapsed && "justify-center px-0")}>
        <LogoMark className="size-7" /><span className="sr-only">Cambiar de negocio:</span>
        {!collapsed && <>
          <span className="min-w-0 flex-1"><span className="block truncate text-sm leading-tight font-semibold">{business.name}</span><span className="block text-2xs text-fg-3">NexoPanel</span></span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-fg-3" aria-hidden />
        </>}
      </button>
    }>
      <MenuLabel>Tus negocios</MenuLabel>
      {businesses.map((b) => (
        <MenuItem key={b.id} onSelect={() => b.id !== business.id && switchBusiness(b.id)}>
          <span className="min-w-0 flex-1 truncate">{b.name}</span>
          <span className="text-xs text-fg-3">{b.id === business.id ? "Actual" : b.role === "admin" ? "Admin" : "Empleado"}</span>
        </MenuItem>
      ))}
      {!anonymous && <><MenuSeparator /><MenuItem asChild><Link href="/empezar?nuevo=1"><Plus /> Crear otro negocio</Link></MenuItem></>}
    </Menu>
  );
}

function UserMenu({ collapsed }: { collapsed?: boolean }) {
  const { userName, email, isAdmin, anonymous } = usePanel();
  return (
    <Menu align="start" className="w-56" trigger={
      <button type="button" className={cn("flex h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left transition-colors hover:bg-raised/60", collapsed && "justify-center px-0")}>
        <Avatar name={userName} className="size-7" /><span className="sr-only">Tu cuenta:</span>
        {!collapsed && <span className="min-w-0 flex-1"><span className="block truncate text-sm leading-tight">{userName}</span><span className="block text-2xs text-fg-3">{isAdmin ? "Administrador" : "Empleado"}</span></span>}
      </button>
    }>
      <MenuLabel><span className="block truncate">{email ?? "Sesión de demostración"}</span></MenuLabel>
      <MenuItem asChild><Link href="/panel/configuracion/cuenta"><UserPlus className="hidden" />Tu cuenta</Link></MenuItem>
      {anonymous && <MenuItem onSelect={() => signOut("/registro")}><UserPlus /> Crear una cuenta</MenuItem>}
      <MenuSeparator />
      <MenuItem onSelect={() => signOut()}><LogOut /> Cerrar sesión</MenuItem>
    </Menu>
  );
}

function DemoBar() {
  const { run, pending } = useAction();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-violet/25 bg-violet-soft px-4 py-2 text-xs text-violet-fg" role="note">
      <span><strong className="font-semibold">Modo demo.</strong> Datos ficticios y temporales: probá todo.</span>
      <span className="flex items-center gap-3">
        <button type="button" disabled={pending} onClick={() => run(() => resetDemo())} className="inline-flex items-center gap-1 underline-offset-2 hover:underline disabled:opacity-60"><RotateCcw className={cn("size-3", pending && "animate-spin")} /> Reiniciar datos</button>
        <button type="button" onClick={() => signOut("/registro")} className="font-semibold text-fg underline-offset-2 hover:underline">Crear mi cuenta</button>
      </span>
    </div>
  );
}

export function Shell({ children, businesses, unread, defaultCollapsed }: { children: ReactNode; businesses: { id: string; name: string; role: string; is_demo: boolean }[]; unread: number; defaultCollapsed: boolean }) {
  const { business, can } = usePanel();
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const visible = (items: NavItem[]) => items.filter((i) => !i.permission || can(i.permission));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  };
  const sidebar = (mini: boolean, close?: () => void) => (
    <>
      <div className="p-2.5"><BusinessSwitcher businesses={businesses} collapsed={mini} /></div>
      <nav aria-label="Principal" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-1">
        {visible(NAV).map((i) => <NavLink key={i.href} item={i} collapsed={mini} onNavigate={close} />)}
        <div className="!my-3 h-px bg-line" />
        {visible(NAV_SECONDARY).map((i) => <NavLink key={i.href} item={i} collapsed={mini} onNavigate={close} />)}
      </nav>
      <div className="p-2.5"><UserMenu collapsed={mini} /></div>
    </>
  );
  const tabs = visible(NAV).filter((i) => ["/panel", "/panel/pedidos", "/panel/clientes"].includes(i.href));

  return (
    <div className="flex min-h-dvh bg-chrome">
      <a href="#contenido" className="sr-only z-[70] rounded-lg bg-violet-strong px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Ir al contenido</a>
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col transition-[width] duration-200 lg:flex", collapsed ? "w-[3.75rem]" : "w-60")}>{sidebar(collapsed)}</aside>

      <RDialog.Root open={drawer} onOpenChange={setDrawer}>
        <RDialog.Portal>
          <RDialog.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-fade lg:hidden" />
          <RDialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-chrome shadow-pop outline-none data-[state=open]:animate-drawer lg:hidden">
            <RDialog.Title className="sr-only">Menú</RDialog.Title>
            <RDialog.Close asChild><Button variant="ghost" size="icon" aria-label="Cerrar menú" className="absolute top-3.5 -right-11 bg-chrome"><X /></Button></RDialog.Close>
            {sidebar(false, () => setDrawer(false))}
          </RDialog.Content>
        </RDialog.Portal>
      </RDialog.Root>

      <div className="flex min-w-0 flex-1 flex-col lg:py-2 lg:pr-2">
        <div className="flex min-w-0 flex-1 flex-col bg-ink lg:rounded-xl lg:border lg:border-line">
          {business.is_demo && <div className="lg:overflow-hidden lg:rounded-t-xl"><DemoBar /></div>}
          <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-ink/85 px-3 backdrop-blur-md sm:px-5 lg:rounded-t-xl">
            <Tooltip label={collapsed ? "Expandir menú" : "Plegar menú"} side="bottom">
              <Button variant="ghost" size="icon-sm" onClick={toggle} aria-label={collapsed ? "Expandir menú" : "Plegar menú"} aria-expanded={!collapsed} className="hidden lg:inline-flex"><PanelLeft /></Button>
            </Tooltip>
            <Button variant="ghost" size="icon" onClick={() => setDrawer(true)} aria-label="Abrir menú" className="lg:hidden"><MenuIcon /></Button>
            <button type="button" onClick={() => setPalette(true)} className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 text-sm text-fg-3 transition-colors hover:bg-raised sm:max-w-sm sm:border sm:border-line sm:bg-panel">
              <Search className="size-4 shrink-0" aria-hidden /><span className="truncate">Buscar pedidos, clientes, productos</span>
              <kbd className="ml-auto hidden rounded border border-line-2 px-1.5 font-sans text-2xs sm:block">Ctrl K</kbd>
            </button>
            <div className="ml-auto flex items-center gap-1.5">
              <NotificationBell initialUnread={unread} />
              {can("orders.create") && <ButtonLink href="/panel/pedidos/nuevo" variant="primary" className="hidden sm:inline-flex"><Plus /> Nuevo pedido</ButtonLink>}
            </div>
          </header>
          <main id="contenido" className="mx-auto w-full max-w-[84rem] flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pb-12">{children}</main>
        </div>
      </div>

      <nav aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-line bg-chrome/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {tabs.map((t, i) => {
          const active = isActive(path, t.href);
          return (
            <span key={t.href} className="contents">
              {i === 2 && can("orders.create") && <Link href="/panel/pedidos/nuevo" aria-label="Nuevo pedido" className="grid flex-1 place-items-center"><span className="grid size-11 place-items-center rounded-xl bg-violet-strong text-white"><Plus className="size-5" /></span></Link>}
              <Link href={t.href} aria-current={active ? "page" : undefined} className={cn("flex h-16 flex-1 flex-col items-center justify-center gap-1 text-2xs", active ? "text-fg" : "text-fg-3")}>
                <t.icon className={cn("size-5", active && "text-violet-fg")} strokeWidth={1.8} aria-hidden />{t.label}
              </Link>
            </span>
          );
        })}
        <button type="button" onClick={() => setDrawer(true)} className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-2xs text-fg-3"><MenuIcon className="size-5" strokeWidth={1.8} aria-hidden />Más</button>
      </nav>
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}
