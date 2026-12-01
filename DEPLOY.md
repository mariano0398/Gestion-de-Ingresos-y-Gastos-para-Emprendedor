# Cómo publicar Ingresos y Gastos en Render con Supabase

## 1. Supabase
1. Crear un proyecto en https://supabase.com (región São Paulo).
2. **SQL Editor → New query**: pegar `supabase/schema.sql` → **Run**.
   Crea las tablas y las políticas RLS: cada usuario ve solo sus movimientos y sin login no se ve nada.
3. **Authentication → Providers → Email**:
   - **"Allow new users to sign up" desactivado** (RN-08: no hay registro público). Las cuentas se crean en **Authentication → Users → Add user** (con "Auto Confirm User").
4. **Correo (SMTP)**: en **Authentication → SMTP Settings** cargar un proveedor (Resend, Brevo, Gmail con contraseña de aplicación…). Sin esto no llega el enlace de **recuperación de contraseña** («¿Olvidaste tu contraseña?»).
   Con Gmail: host `smtp.gmail.com`, puerto `465`, usuario = la cuenta de Gmail, contraseña = una *contraseña de aplicación*.
5. **Authentication → URL Configuration**: *Site URL* = la dirección pública de la app (el enlace de recuperación vuelve ahí).
6. **Project Settings → API**: copiar *Project URL* y la clave *anon public*.

## 2. Render
1. **New → Blueprint** → este repositorio (es un sitio estático, gratis).
2. Cargar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. **Apply**. Entrar a la URL e ingresar con una cuenta creada en el paso 1.3.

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

## Probar el esquema de la base (Docker)
`sh qa/e2e-base/prueba.sh [esquema-anterior.sql]` levanta Postgres 16 + PostgREST, aplica
`supabase/schema.sql` (opcionalmente sobre una base con un esquema anterior) y prueba RLS, que dos
cuentas puedan usar el mismo id (IYG-HAL-87) y la restauración de respaldos.

## Demo local
`npm run dev` sin variables: modo local con datos de ejemplo, sin login.
Con `VITE_BRAND=demo` se muestra una marca ficticia.
