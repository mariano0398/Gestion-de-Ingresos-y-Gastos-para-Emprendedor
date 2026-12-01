-- Ingresos y Gastos — estructura y seguridad para Supabase
-- Pegar en Supabase → SQL Editor → Run (una sola vez; se puede volver a correr).
-- Cada usuario ve y modifica SOLO sus movimientos (RLS por user_id).

-- La clave es (user_id, id): dos cuentas pueden tener movimientos con el mismo id, por ejemplo
-- al restaurar en una cuenta el respaldo de otra (IYG-HAL-87).
CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT NOT NULL,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  date TEXT NOT NULL CHECK (date ~ '^\d{4}-\d{2}-\d{2}$'),
  type TEXT NOT NULL CHECK (type IN ('ingreso', 'egreso')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  category_id TEXT,
  category_name TEXT,
  subcategory TEXT,
  description TEXT,
  payment_method TEXT NOT NULL DEFAULT 'efectivo',
  supplier_or_client TEXT,
  receipt_number TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

-- Los id los genera la app ("tx-<uuid>"): así un alta hecha sin conexión se puede reintentar sin
-- duplicarse. Si alguna vez llega una fila sin id, la base le pone uno con el mismo formato.
ALTER TABLE public.transactions ALTER COLUMN id SET DEFAULT ('tx-' || gen_random_uuid()::text);

-- Largo máximo de los textos: los mismos límites que el formulario (src/utils/validacion.ts).
-- Sin esto, un concepto de miles de caracteres rompía las tablas de la app.
-- NOT VALID: no revisa las filas que ya existían; sí todas las altas y ediciones nuevas.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transactions_largo_textos') THEN
    ALTER TABLE public.transactions ADD CONSTRAINT transactions_largo_textos CHECK (
      char_length(id) <= 80
      AND char_length(coalesce(category_id, '')) <= 80
      AND char_length(coalesce(category_name, '')) <= 120
      AND char_length(coalesce(subcategory, '')) <= 60
      AND char_length(coalesce(description, '')) <= 200
      AND char_length(payment_method) <= 30
      AND char_length(coalesce(supplier_or_client, '')) <= 80
      AND char_length(coalesce(receipt_number, '')) <= 40
    ) NOT VALID;
  END IF;
END
$$;

-- Si la tabla ya existía de antes (sin dueño), se agrega la columna.
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS user_id UUID DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON public.transactions (user_id, date);

-- IYG-HAL-87: una base creada antes tiene la clave solo en "id"; se pasa a (user_id, id).
DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(a.attname, ',' ORDER BY a.attname) INTO cols
  FROM pg_index i
  JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey)
  WHERE i.indrelid = 'public.transactions'::regclass AND i.indisprimary;
  IF cols = 'id' THEN
    IF EXISTS (SELECT 1 FROM public.transactions WHERE user_id IS NULL) THEN
      RAISE EXCEPTION 'Hay movimientos sin dueño: asignalos primero con el UPDATE del final de este archivo y volvé a correrlo.';
    END IF;
    ALTER TABLE public.transactions ALTER COLUMN user_id SET NOT NULL;
    ALTER TABLE public.transactions DROP CONSTRAINT transactions_pkey;
    ALTER TABLE public.transactions ADD CONSTRAINT transactions_pkey PRIMARY KEY (user_id, id);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.user_settings (
  user_id UUID PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
  categories JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "movimientos propios" ON public.transactions;
CREATE POLICY "movimientos propios" ON public.transactions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "ajustes propios" ON public.user_settings;
CREATE POLICY "ajustes propios" ON public.user_settings
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Sin 2FA: si quedó la regla de una versión anterior, se quita.
DROP POLICY IF EXISTS "exige 2FA" ON public.transactions;
DROP POLICY IF EXISTS "exige 2FA" ON public.user_settings;

-- Sin login (clave "anon") no se puede hacer nada.
REVOKE ALL ON public.transactions, public.user_settings FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions, public.user_settings TO authenticated;

-- Reemplazar todos los movimientos propios en UNA transacción (restaurar respaldo /
-- restablecer). Si algo falla, no se borra nada (IYG-HAL-14). Corre con los permisos
-- de quien la llama (SECURITY INVOKER), así que RLS sigue aplicando.
CREATE OR REPLACE FUNCTION public.replace_my_transactions(nuevas jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;
  DELETE FROM public.transactions WHERE user_id = auth.uid();
  INSERT INTO public.transactions (id, date, type, amount, category_id, category_name, subcategory,
                                   description, payment_method, supplier_or_client, receipt_number, created_at)
  SELECT r.id, r.date, r.type, r.amount, r.category_id, r.category_name, r.subcategory,
         r.description, coalesce(r.payment_method, 'efectivo'), r.supplier_or_client, r.receipt_number,
         coalesce(r.created_at, now())
  FROM jsonb_to_recordset(coalesce(nuevas, '[]'::jsonb)) AS r(
    id text, date text, type text, amount numeric, category_id text, category_name text, subcategory text,
    description text, payment_method text, supplier_or_client text, receipt_number text, created_at timestamptz);
END;
$$;
REVOKE ALL ON FUNCTION public.replace_my_transactions(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_my_transactions(jsonb) TO authenticated;

-- Si había movimientos cargados antes de este cambio (sin dueño), asignarlos
-- a la cuenta del negocio reemplazando el email y ejecutando:
-- UPDATE public.transactions SET user_id = (SELECT id FROM auth.users WHERE email = 'duena@ejemplo.com') WHERE user_id IS NULL;
