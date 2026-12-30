# Seguridad

## Reglas del producto

- **No se guardan contraseñas de cuentas de juego ni credenciales de proveedores.** No existe ningún campo para eso y los formularios avisan que no se pidan.
- **Un pago sólo se verifica con una confirmación humana.** `verify_payment` es la única vía, exige permiso y confirmación explícita, y registra quién y cuándo. Una restricción de la tabla rechaza un pago verificado sin responsable, y no se puede procesar ni entregar un pedido sin pago verificado.
- **No se mueve dinero ni se simulan recargas.** Las devoluciones registran algo que el vendedor ya hizo.
- **La demo siempre está identificada**, en el panel, en el seguimiento y en las exportaciones.

## Aislamiento entre negocios

1. Todas las tablas tienen RLS. Un usuario sólo puede leer filas de los negocios a los que pertenece.
2. Nadie escribe tablas directamente. Los cambios pasan por funciones que comprueban pertenencia, permiso y estado.
3. Los costos y ganancias están en tablas aparte (`order_financials`, `product_costs`, `supplier_offers`) que exigen el permiso *Ver costos y ganancias*. No se ocultan en la pantalla: la base no los entrega.
4. La aplicación usa la identidad de cada persona. No tiene ninguna clave con acceso total.

## Seguimiento público

El enlace lleva un identificador aleatorio de 122 bits, no el número de pedido, y se puede renovar. Muestra producto, estado, fechas, los últimos dígitos del ID y, si el negocio lo permite, un botón para escribirle. No muestra importes, cliente, proveedor, observaciones ni referencia de pago. Los buscadores no lo indexan.

## Acceso

- Motor local: scrypt con sal, sesión aleatoria guardada como hash, cookie `HttpOnly` y `SameSite=Lax`.
- Supabase: Supabase Auth con cookies renovadas en `src/proxy.ts`.
- Límite de intentos por IP para ingreso, registro, demo y contraseñas. Vive en la memoria de cada proceso; en producción se suma a los límites de Supabase.
- Invitaciones atadas a un correo, de un solo uso, con vencimiento a los 7 días y guardadas como hash.

## Navegador

Política de contenido, `X-Frame-Options`, `nosniff`, HSTS y sin orígenes externos. La política permite scripts en línea porque Next.js los necesita en páginas estáticas; no se inserta HTML escrito por usuarios en ninguna pantalla. Las planillas exportadas neutralizan fórmulas.

## Qué queda de tu lado

HTTPS y dominio, proveedor de correo, CAPTCHA si hay abuso, segundo factor en tu cuenta de Supabase, copias de seguridad y política de privacidad. Se hicieron pruebas automáticas y ataques dirigidos sobre la base y la API, pero **no hubo una auditoría externa**.
