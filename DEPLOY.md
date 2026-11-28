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
6. **Project Settings → API**: copiar *Project URL* y la clave *anon public*.

## 2. Render
1. **New → Blueprint** → este repositorio (es un sitio estático, gratis).
2. Cargar `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. **Apply**. Entrar a la URL y ingresar o crear una cuenta.

## Si ya tenía datos en Supabase
Correr el `UPDATE` que está al final de `supabase/schema.sql` con el email del negocio,
así los movimientos viejos quedan asignados a esa cuenta.

## Demo local
`npm run dev` sin variables: modo local con datos de ejemplo, sin login.
Con `VITE_BRAND=demo` se muestra una marca ficticia.
