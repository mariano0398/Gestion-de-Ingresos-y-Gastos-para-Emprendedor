# Cómo publicar Ingresos y Gastos en Render con Supabase

## 1. Supabase
1. Crear un proyecto en https://supabase.com (región São Paulo).
2. **SQL Editor → New query**: pegar `supabase/schema.sql` → **Run**.
   Crea las tablas y las políticas RLS: cada usuario ve solo sus movimientos y sin login no se ve nada.
3. **Authentication → Providers → Email**:
   - Para que cada persona cree su cuenta desde la pantalla de ingreso («Crear una cuenta»), dejar **"Allow new users to sign up"** activado. Para que no se pueda, desactivarlo: entonces las cuentas se crean en **Authentication → Users → Add user**.
   - **"Confirm email"** activado pide confirmar el correo antes de entrar (recomendado; necesita el correo del paso 4).
4. **Correo (SMTP)**: en **Authentication → SMTP Settings** cargar un proveedor (Resend, Brevo, Gmail con contraseña de aplicación…). Sin esto no llegan ni el enlace de **recuperación de contraseña** («¿Olvidaste tu contraseña?») ni la confirmación del registro.
5. **Authentication → URL Configuration**: *Site URL* = la dirección pública de la app (el enlace de recuperación vuelve ahí).
6. **Authentication → Multi-Factor**: dejar activado **TOTP** (viene activado). La verificación en
   dos pasos es **obligatoria**: al primer ingreso la app muestra un QR para Google Authenticator /
   Authy y después pide el código en cada ingreso. La base (políticas `exige 2FA` de `schema.sql`)
   no entrega ni guarda datos sin ese segundo paso. Si alguien pierde el celular: **Authentication →
   Users → (usuario) → borrar el factor**, y al próximo ingreso vuelve a escanear el QR.
7. **Project Settings → API**: copiar *Project URL* y la clave *anon public*.

## 2. Render
1. **New → Blueprint** → este repositorio (es un sitio estático, gratis).
2. Cargar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. **Apply**. Entrar a la URL y ingresar o crear una cuenta.

## 3. Servidor propio con nginx (en lugar de Render)
1. Compilar con las variables de Supabase: `VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npm run build`.
2. Copiar el contenido de `dist/` al servidor (por ejemplo `/var/www/ingresos`).
3. Usar `deploy/nginx.conf` como configuración del sitio y copiar `deploy/nginx-seguridad.conf` a
   `/etc/nginx/snippets/ingresos-seguridad.conf`. En los dos hay que reemplazar `APP_HOST` (dominio de la
   app) y `API_HOST` (dominio de Supabase / la API). Traen:
   - cabeceras de seguridad (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`,
     `X-Content-Type-Options`, `Referrer-Policy`) — la app ya no se puede mostrar dentro de un iframe;
   - `server_tokens off` (nginx no muestra su versión);
   - caché de un año para `/assets/` (archivos con hash) y `no-cache` para `index.html`.
4. `nginx -t && nginx -s reload`, y comprobar:
   `curl -sI https://APP_HOST/ | grep -iE 'server|content-security|strict-transport|x-frame|cache-control'`.

## Al actualizar una instalación que ya existe
Volver a correr `supabase/schema.sql` en **SQL Editor** (se puede correr todas las veces que haga falta):
agrega el largo máximo de los textos y el valor por defecto del `id`. No borra ni modifica movimientos.

## Si ya tenía datos en Supabase
Correr el `UPDATE` que está al final de `supabase/schema.sql` con el email del negocio,
así los movimientos viejos quedan asignados a esa cuenta.

## Probar el 2FA contra un Supabase real (Docker)
```sh
sh qa/e2e-2fa/levantar.sh            # Postgres + GoTrue + PostgREST; imprime el archivo de claves
node qa/e2e-2fa/proxy.cjs &          # :9990 hace de Kong
# compilar con VITE_SUPABASE_URL=http://127.0.0.1:9990 y la ANON_KEY, servir en :4173 y correr:
PLAYWRIGHT=qa/automatizacion/node_modules/playwright APP=http://127.0.0.1:4173 \
  ANON_KEY=... SERVICE_KEY=... node qa/e2e-2fa/prueba-2fa.cjs
sh qa/e2e-2fa/levantar.sh bajar
```

## Demo local
`npm run dev` sin variables: modo local con datos de ejemplo, sin login.
Con `VITE_BRAND=demo` se muestra una marca ficticia.
