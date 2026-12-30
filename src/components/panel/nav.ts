import { Activity, Calculator, LayoutGrid, Package, ReceiptText, Settings, Truck, Users, type LucideIcon } from "lucide-react";
import type { Permission } from "@/lib/domain";

export interface NavItem { href: string; label: string; icon: LucideIcon; permission?: Permission }
export const NAV: NavItem[] = [
  { href: "/panel", label: "Inicio", icon: LayoutGrid },
  { href: "/panel/pedidos", label: "Pedidos", icon: ReceiptText, permission: "orders.view" },
  { href: "/panel/productos", label: "Productos", icon: Package },
  { href: "/panel/clientes", label: "Clientes", icon: Users },
  { href: "/panel/proveedores", label: "Proveedores", icon: Truck, permission: "suppliers.view" },
  { href: "/panel/calculadora", label: "Calculadora", icon: Calculator },
];
export const NAV_SECONDARY: NavItem[] = [
  { href: "/panel/actividad", label: "Actividad", icon: Activity, permission: "activity.view" },
  { href: "/panel/configuracion", label: "Configuración", icon: Settings },
];
export const isActive = (path: string, href: string) => (href === "/panel" ? path === href : path === href || path.startsWith(`${href}/`));
