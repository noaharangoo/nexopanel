# Despliegue y operación

## 1. Supabase

1. Creá un proyecto en Supabase y guardá la contraseña de la base.
2. Aplicá las migraciones desde la carpeta del proyecto:

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref TU_REF
   ```

   ```bash
   npx supabase db push
   ```

   Si `link` pide una configuración inicial, corré antes `npx supabase init`. También podés pegar los archivos de `supabase/migrations`, en orden, en el editor SQL.
3. En **Authentication, URL Configuration**: *Site URL* con tu dominio (`https://tudominio.com`) y en *Redirect URLs* `https://tudominio.com/**`.
4. En **Authentication, Sign In / Providers**: dejá activa la confirmación por correo. Para ofrecer la demo, activá *Allow anonymous sign-ins*; conviene sumar un CAPTCHA si la portada recibe abuso. Sin esa opción, el botón de la demo muestra un aviso.
5. En **Authentication, SMTP**: conectá tu proveedor de correo. El que trae Supabase tiene un límite muy bajo y es sólo para pruebas.
6. En **Authentication, Email Templates**, cambiá los enlaces para que funcionen aunque se abran en otro dispositivo:

   | Plantilla | Enlace |
   |---|---|
   | Confirm signup | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/empezar` |
   | Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/nueva-clave` |

   Una persona invitada que se registra con esta plantilla confirma su cuenta y después vuelve a abrir el enlace de invitación.

## 2. Aplicación (Vercel u otro servidor Node)

1. Importá el repositorio. No hace falta cambiar los comandos de compilación.
2. Definí las variables **antes** de compilar:

   | Variable | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave publicable (`sb_publishable_…`), o la `anon` anterior |
   | `NEXT_PUBLIC_SITE_URL` | `https://tudominio.com`, sin barra final |

   La clave `service_role` o `secret` **no se usa** en la aplicación. No la cargues.
3. Desplegá y revisá `https://tudominio.com/api/health`: responde `{"status":"ok"}` cuando la base contesta.

En otro servidor: `npm ci`, `npm run build` y `npm start` detrás de un proxy HTTPS que reescriba `X-Forwarded-For` con la IP real, porque los límites de intentos la usan.

**Vercel sin Supabase no es una opción para usuarios reales**: ahí el disco no persiste. NexoPanel lo detecta, cierra los registros y ofrece sólo una demo que puede reiniciarse sola.

## 3. Lista de control antes de abrir

- [ ] Registro, confirmación por correo e ingreso con una cuenta nueva.
- [ ] Cambio de contraseña desde "La olvidé".
- [ ] Un pedido completo: crear, verificar pago, entregar y abrir el seguimiento en otro navegador.
- [ ] Una imagen de producto subida.
- [ ] Una persona invitada con permisos limitados.
- [ ] Copia de seguridad programada y **una restauración ensayada**.
- [ ] Términos y política de privacidad propios: NexoPanel guarda nombres, teléfonos e IDs de compradores. El texto legal no está incluido.

## 4. Copias de seguridad

Supabase hace copias automáticas en sus planes pagos. Además, `scripts/backup.sh` genera una copia propia con cuentas y datos. Necesita `pg_dump` de la misma versión que tu base, o más nueva (17 en los proyectos actuales).

```bash
SUPABASE_DB_URL="postgresql://…" ./scripts/backup.sh
```

Para restaurar, creá un proyecto nuevo, aplicá las migraciones y corré:

```bash
SUPABASE_DB_URL="postgresql://…proyecto-nuevo…" ./scripts/restore.sh backups/ARCHIVO.dump
```

El script se niega a escribir sobre una base con negocios cargados. Las imágenes viven en Storage (`product-images`) y no entran en esta copia: descargalas aparte. Cada administrador puede además bajar los datos de su negocio desde **Configuración, Negocio**.

En el motor local, con la aplicación detenida, alcanza con copiar la carpeta `.data/`.

## 5. Limpiar las demos viejas

Cada visita a la demo crea un negocio ficticio. Con la extensión `pg_cron` activada, corré una vez en el editor SQL:

```sql
select cron.schedule('limpiar-demos', '17 6 * * *', $$
  select public.purge_demo_businesses(interval '3 days');
  delete from auth.users where is_anonymous and created_at < now() - interval '3 days';
$$);
```

## 6. Actualizaciones

Los cambios de base van en un archivo **nuevo** dentro de `supabase/migrations`; no edites los que ya aplicaste. El motor local aplica los pendientes al arrancar y en Supabase se aplican con `npx supabase db push`. Hacé una copia antes.
