# Integraciones

Hoy no hay ningún proveedor conectado, y la aplicación lo dice. Esta guía explica cómo sumar servicios sin romper las garantías del producto.

| Servicio | Estado | Qué falta |
|---|---|---|
| Supabase (base, cuentas, imágenes) | Funciona | URL y clave publicable |
| Correo | Funciona con Supabase | SMTP propio |
| WhatsApp | Funciona con enlaces oficiales `wa.me` | Nada. Para envío automático: cuenta de WhatsApp Business Platform, número verificado y plantillas aprobadas |
| Cotizaciones | Carga manual | Una fuente elegida por vos, con permiso de uso |
| Recargas automáticas | Interfaz preparada | Contrato, documentación y credenciales de un proveedor con API oficial |
| Pagos | Verificación manual | Cuenta comercial y credenciales de una pasarela |
| Cobro de planes | Portada preparada, sin precios | Definir precios y una pasarela con suscripciones |

## Proveedor con API oficial

El contrato está en `src/server/connectors/index.ts`.

1. Confirmá que el proveedor autoriza la reventa y publica una API. No uses accesos de cuentas personales ni automatices su sitio.
2. Creá `src/server/connectors/<proveedor>.ts` con `SupplierConnector` y registralo en `connectors`.
3. Guardá las credenciales en variables de entorno del servidor, o en Supabase Vault si cada negocio trae las suyas. Nunca en la tabla `suppliers`.
4. Usá el ID del pedido como clave de idempotencia y guardá el identificador que devuelva el proveedor en una tabla nueva, sólo legible con *Ver costos y ganancias*.
5. Un pedido pasa a *Entregado* sólo con la respuesta confirmada. Ante una duda o un tiempo de espera agotado, va a *Requiere revisión*: reintentar a ciegas puede comprar dos veces.

## Pasarela de pago

Una notificación de pago puede contar como confirmación auténtica si cumple todo esto:

1. Llega a una ruta propia y se valida su firma con el secreto de la pasarela.
2. El servidor consulta el pago a la API de la pasarela y compara estado, importe, moneda y pedido.
3. Una función SQL nueva, accesible sólo para ese proceso, registra el identificador de la operación como responsable. No reutilices `verify_payment`, que representa a una persona, ni quites la restricción `paid_requires_verification`: ampliala.
4. Cada notificación se procesa una sola vez.
