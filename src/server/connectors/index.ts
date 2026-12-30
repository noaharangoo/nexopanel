import "server-only";

/**
 * Punto de extensión para integrar proveedores mediante APIs OFICIALES.
 *
 * Hoy existe un único conector, "manual": la persona compra al proveedor por su
 * cuenta y registra el resultado. No hay llamadas simuladas. Para sumar uno real:
 *   1. Implementar SupplierConnector con la documentación oficial del proveedor.
 *   2. Registrarlo en `connectors` y guardar su id en suppliers.connector.
 *   3. Leer las credenciales de variables de entorno o de Supabase Vault; nunca
 *      de tablas legibles por usuarios.
 *   4. Pasar un pedido a "delivered" sólo con la respuesta confirmada de la API.
 * Guía completa en docs/INTEGRACIONES.md.
 */
export interface FulfillmentRequest {
  /** Clave de idempotencia: reintentar no debe duplicar una compra. */
  orderId: string;
  supplierSku: string;
  quantity: number;
  playerId: string | null;
}
export type FulfillmentResult =
  | { status: "accepted" | "delivered"; externalId: string }
  | { status: "rejected"; reason: string };

export interface SupplierConnector {
  id: string;
  label: string;
  /** false: el trabajo lo hace una persona y la app no contacta a nadie. */
  automatic: boolean;
  fulfill?(request: FulfillmentRequest): Promise<FulfillmentResult>;
  checkStatus?(externalId: string): Promise<FulfillmentResult>;
}

export const connectors: Record<string, SupplierConnector> = {
  manual: { id: "manual", label: "Operación manual", automatic: false },
};
export const connectorLabel = (id: string) => connectors[id]?.label ?? "Conector no disponible";
