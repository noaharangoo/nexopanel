# NexoPanel

Centro de control para quienes venden recargas, Robux, gift cards y otros productos digitales: pedidos, clientes, proveedores, cotizaciones y ganancia real por operación, con seguimiento para el comprador y equipo con permisos.

![Panel de NexoPanel con datos de la demo](public/capturas/panel.webp)

## Empezar

Requiere Node.js 22 o superior.

```bash
npm install
```

```bash
npm run dev
```

Abrí http://localhost:3000. No hace falta configurar nada: sin credenciales, NexoPanel usa un Postgres embebido y guarda todo en `.data/`. Podés crear una cuenta o entrar con **Probar la demo**.

Para producción, conectá Supabase siguiendo [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

## Dos motores, las mismas reglas

| | Motor local | Supabase |
|---|---|---|
| Cuándo se usa | Sin variables de Supabase | Con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Base de datos | PGlite en `.data/` | PostgreSQL |
| Cuentas | Propias, con scrypt | Supabase Auth |
| Correos | No envía | Confirmación y cambio de contraseña |
| Imágenes | `.data/uploads` | Supabase Storage |
| Para qué | Probar, desarrollar, una sola máquina | Producción |

Los dos ejecutan **las mismas migraciones, funciones y políticas RLS** de `supabase/migrations`, y pasan las mismas pruebas.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Desarrollo |
| `npm run build` y `npm start` | Producción |
| `npm run check` | Tipos, lint y pruebas unitarias y de base |
| `npm run test:e2e` | Flujos completos en navegador (requiere `npm run build`) |
| `npm run capturas` | Regenera las capturas de la portada desde la demo |
| `./scripts/backup.sh` y `./scripts/restore.sh` | Copia y restauración de la base |

Para correr las pruebas de base contra un Supabase local: `TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm test`. No lo apuntes a producción: crea usuarios y negocios de prueba.

## Cómo está organizado

```
supabase/migrations   Tablas, permisos (RLS) y toda la lógica de negocio en SQL
db/                   Lo mínimo que el motor local necesita para imitar a Supabase
src/app               Portada, acceso, seguimiento público y panel
src/actions           Acciones de servidor: validan y llaman a la base
src/server            Conexión, sesión, imágenes, límites y conectores
src/components        Interfaz (ui, panel, public)
src/lib               Cálculo, formatos, validación y mensajes
tests                 unit, db (reglas y aislamiento) y e2e (navegador)
```

- [Despliegue y operación](docs/DESPLIEGUE.md)
- [Seguridad](docs/SEGURIDAD.md)
- [Integraciones con proveedores y otros servicios](docs/INTEGRACIONES.md)
