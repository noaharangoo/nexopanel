export const ORDER_STATUSES = ["pending_payment", "paid", "processing", "delivered", "cancelled", "review"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = "pending" | "verified" | "refunded";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pendiente de pago",
  paid: "Pago verificado",
  processing: "En proceso",
  delivered: "Entregado",
  cancelled: "Cancelado",
  review: "Requiere revisión",
};

/** Verbo del botón que lleva a cada estado. */
export const STATUS_ACTION: Record<OrderStatus, string> = {
  pending_payment: "Volver a pendiente",
  paid: "Volver a pagado",
  processing: "Pasar a en proceso",
  delivered: "Marcar entregado",
  cancelled: "Cancelar pedido",
  review: "Enviar a revisión",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: "Sin verificar",
  verified: "Verificado",
  refunded: "Devuelto",
};

/** El estado de entrega se deduce del flujo del pedido: no se carga dos veces. */
export function deliveryLabel(status: OrderStatus): string {
  return {
    pending_payment: "Sin iniciar", paid: "Lista para procesar", processing: "En curso",
    delivered: "Entregada", cancelled: "Sin entrega", review: "Detenida",
  }[status];
}

export const PERMISSIONS = [
  { key: "orders.view", label: "Ver pedidos", hint: "Lista, detalle, historial y panel de ventas" },
  { key: "orders.create", label: "Crear pedidos", hint: "Cargar operaciones nuevas" },
  { key: "orders.edit", label: "Editar pedidos", hint: "Corregir datos y renovar enlaces de seguimiento" },
  { key: "orders.status", label: "Cambiar estados", hint: "Procesar, entregar, cancelar o enviar a revisión" },
  { key: "payments.verify", label: "Verificar pagos", hint: "Confirmar acreditaciones y registrar devoluciones" },
  { key: "products.manage", label: "Administrar productos", hint: "Crear, editar, duplicar y eliminar" },
  { key: "customers.manage", label: "Administrar clientes", hint: "Crear, editar y eliminar" },
  { key: "suppliers.view", label: "Ver proveedores", hint: "Contactos y notas" },
  { key: "suppliers.manage", label: "Administrar proveedores", hint: "Crear, editar y eliminar" },
  { key: "finance.view", label: "Ver costos y ganancias", hint: "Costos, comisiones, márgenes y cotizaciones" },
  { key: "activity.view", label: "Ver actividad", hint: "Registro de acciones del equipo" },
] as const;
export type Permission = (typeof PERMISSIONS)[number]["key"];
export const DEFAULT_EMPLOYEE: Permission[] = ["orders.view", "orders.create", "orders.status", "customers.manage"];

export const CATEGORY_KINDS = [
  { value: "game", label: "Juego" },
  { value: "credits", label: "Créditos" },
  { value: "giftcard", label: "Gift card" },
  { value: "service", label: "Servicio" },
  { value: "other", label: "Otro" },
] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number]["value"];

export const SUPPLIER_STATUS = { active: "Activo", paused: "En pausa", blocked: "Bloqueado" } as const;
export type SupplierStatus = keyof typeof SUPPLIER_STATUS;

export const COMMON_CURRENCIES = ["ARS", "USD", "USDT", "BRL", "EUR", "CLP", "UYU", "MXN", "COP", "PEN"];

// ---------------------------------------------------------------- respuestas de la base
export interface Business {
  id: string; name: string; base_currency: string; timezone: string; whatsapp_phone: string | null; order_prefix: string;
  tracking_contact: boolean; tracking_message: string | null; plan: string; is_demo: boolean; created_at: string;
}
export interface SessionContext {
  user: { id: string; email: string | null; name: string };
  business: Business | null;
  role: "admin" | "employee" | null;
  permissions: Permission[];
  businesses: { id: string; name: string; role: string; is_demo: boolean }[];
  unread: number;
}
export interface OrderRow {
  id: string; code: string; number: number; customer_id: string | null; customer_name: string; product_name: string; category_name: string;
  player_id: string | null; quantity: number; status: OrderStatus; payment_status: PaymentStatus; payment_method_name: string | null;
  sale_total: number; ordered_at: string; created_by_name: string | null; supplier_name: string | null;
  cost_total: number | null; fee_total: number | null; profit: number | null;
}
export interface OrderEvent {
  id: number; type: "created" | "status" | "payment" | "edited" | "note"; from_status: OrderStatus | null; to_status: OrderStatus | null;
  message: string | null; actor_name: string | null; created_at: string;
}
export interface OrderFinancials {
  supplier_id: string | null; supplier_name: string | null; unit_cost: number; cost_currency: string; cost_rate: number; cost_total: number;
  fee_percent: number; fee_fixed: number; fee_total: number; profit: number;
}
export interface OrderDetail extends Omit<OrderRow, "supplier_name" | "cost_total" | "fee_total" | "profit"> {
  product_id: string | null; category_id: string | null; player_id_label: string; unit_price: number; sale_currency: string; sale_rate: number;
  payment_method_id: string | null; payment_reference: string | null; payment_verified_at: string | null; delivered_at: string | null;
  tracking_token: string; updated_at: string; customer_phone: string | null; next: OrderStatus[]; financials: OrderFinancials | null; events: OrderEvent[];
}
export interface OrderList { total: number; counts: Partial<Record<OrderStatus, number>>; rows: OrderRow[] }
export interface Product {
  id: string; name: string; description: string | null; image_url: string | null; category_id: string; category_name: string; category_kind: CategoryKind;
  supplier_id: string | null; supplier_name: string | null; price_amount: number; price_currency: string; active: boolean;
  cost_amount: number | null; cost_currency: string | null; sold: number; updated_at: string;
}
export interface Category { id: string; name: string; kind: CategoryKind; requires_player_id: boolean; player_id_label: string; products: number }
export interface PaymentMethod { id: string; name: string; fee_percent: number; fee_fixed: number; active: boolean }
export type Rates = Record<string, number>;
export type TemplateKey = "confirmation" | "payment" | "status" | "delivery";
export interface Settings {
  categories: Category[]; payment_methods: PaymentMethod[]; templates: Partial<Record<TemplateKey, string>>; rates: Rates;
  rate_history: { id: number; currency: string; rate: number; note: string | null; created_at: string }[];
}
export interface FormOptions {
  categories: Category[]; payment_methods: PaymentMethod[]; rates: Rates;
  products: { id: string; name: string; category_id: string; supplier_id: string | null; price_amount: number; price_currency: string; cost_amount: number | null; cost_currency: string | null; active: boolean }[];
  suppliers: { id: string; name: string; status: SupplierStatus }[];
  customers: { id: string; name: string; phone: string | null; player_id: string | null }[];
}
export interface CustomerRow { id: string; name: string; phone: string | null; email: string | null; player_id: string | null; notes: string | null; created_at: string; orders: number; total: number; last_order: string | null }
export interface CustomerDetail extends Omit<CustomerRow, "orders" | "total" | "last_order"> {
  stats: { orders: number; paid_orders: number; total: number; first_order: string | null; last_order: string | null };
  favorites: { name: string; orders: number }[];
  orders: Pick<OrderRow, "id" | "code" | "product_name" | "quantity" | "status" | "payment_status" | "sale_total" | "ordered_at">[];
}
export interface SupplierRow { id: string; name: string; contact_name: string | null; phone: string | null; email: string | null; notes: string | null; status: SupplierStatus; connector: string; main_products: number; offers: number; orders: number }
export interface SupplierDetail extends Omit<SupplierRow, "main_products" | "offers" | "orders"> {
  offers: { id: string; product_id: string; product_name: string; category_name: string; cost_amount: number; cost_currency: string; available: boolean; updated_at: string; price_amount: number; price_currency: string; is_main: boolean }[];
  stats: { orders: number; cost_total: number; last_order: string | null };
}
export interface Totals { sales: number; profit: number | null; cost?: number | null; fees?: number | null; orders: number; sold: number; delivered: number; customers: number }
export interface Dashboard {
  finance: boolean; current: Totals; previous: Totals;
  series: { date: string; sales: number; profit: number | null; orders: number }[];
  top_products: { name: string; category: string; units: number; sales: number; profit: number | null }[];
  categories: { name: string; sales: number; orders: number }[];
  queue: { pending_payment: number; paid: number; processing: number; review: number; refund: number; delivered: number };
  customers_total: number; all_time: { sales: number; profit: number | null; orders: number };
}
export interface Notification { id: number; type: string; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string }
export interface SearchResults {
  orders: Pick<OrderRow, "id" | "code" | "customer_name" | "product_name" | "status">[];
  customers: { id: string; name: string; phone: string | null }[]; products: { id: string; name: string; active: boolean }[]; suppliers: { id: string; name: string }[];
}
export interface TeamMember { user_id: string; name: string; email: string | null; role: "admin" | "employee"; permissions: Permission[]; active: boolean; created_at: string }
export interface Invitation { id: string; email: string; role: "admin" | "employee"; permissions: Permission[]; expires_at: string; expired: boolean }
export interface Activity { id: number; actor_name: string | null; action: string; entity: string; entity_id: string | null; summary: string; created_at: string }
export interface Tracking {
  business: string; is_demo: boolean; message: string | null; contact: string | null; timezone: string; code: string; product: string; quantity: number;
  status: OrderStatus; player_label: string; player_id: string | null; ordered_at: string; updated_at: string; steps: { status: OrderStatus; at: string }[];
}
