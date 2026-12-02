-- Migration 001: CIFRA core (establishments, categories, entries)
-- Status: PRONTA — executar no Supabase SQL Editor quando o banco for criado (Fase 8)
-- Idempotente: seguro para rodar mais de uma vez (padrão PetLink)

-- ═══════════════════════════════════════════════════════════
-- 1. EXTENSIONS
-- ═══════════════════════════════════════════════════════════
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ═══════════════════════════════════════════════════════════
-- 2. TABLE: establishments
-- ═══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.establishments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  business_type text NOT NULL DEFAULT 'outro'
    CHECK (business_type IN ('restaurante', 'bar', 'loja', 'servicos', 'outro')),
  document text,
  currency text NOT NULL DEFAULT 'BRL',
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT establishments_pkey PRIMARY KEY (id),
  CONSTRAINT establishments_owner_fkey
    FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- ═══════════════════════════════════════════════════════════
-- 3. TABLE: categories
-- ═══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  establishment_id uuid NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('custo', 'receita')),
  color text NOT NULL DEFAULT '#059669',
  icon text NOT NULL DEFAULT 'pricetag-outline',
  is_default boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT categories_pkey PRIMARY KEY (id),
  CONSTRAINT categories_establishment_fkey
    FOREIGN KEY (establishment_id) REFERENCES public.establishments(id) ON DELETE CASCADE,
  CONSTRAINT categories_unique_name_type
    UNIQUE (establishment_id, name, type)
);

-- ═══════════════════════════════════════════════════════════
-- 4. TABLE: entries (lançamentos)
-- ═══════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.entries (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  establishment_id uuid NOT NULL,
  category_id uuid,
  type text NOT NULL CHECK (type IN ('custo', 'receita')),
  description text NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  entry_date date NOT NULL,
  recurrence text NOT NULL DEFAULT 'unica'
    CHECK (recurrence IN ('unica', 'diaria', 'semanal', 'mensal')),
  status text NOT NULL DEFAULT 'pago'
    CHECK (status IN ('pendente', 'pago', 'cancelado')),
  payment_method text
    CHECK (payment_method IS NULL OR payment_method IN (
      'dinheiro', 'pix', 'cartao', 'boleto', 'transferencia', 'outro'
    )),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT entries_pkey PRIMARY KEY (id),
  CONSTRAINT entries_establishment_fkey
    FOREIGN KEY (establishment_id) REFERENCES public.establishments(id) ON DELETE CASCADE,
  CONSTRAINT entries_category_fkey
    FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL,
  CONSTRAINT entries_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL
);

-- ═══════════════════════════════════════════════════════════
-- 5. INDEXES
-- ═══════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_entries_est_date
  ON public.entries (establishment_id, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_entries_est_type_date
  ON public.entries (establishment_id, type, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_entries_est_status
  ON public.entries (establishment_id, status);

CREATE INDEX IF NOT EXISTS idx_categories_est_type
  ON public.categories (establishment_id, type);

CREATE INDEX IF NOT EXISTS idx_establishments_owner
  ON public.establishments (owner_id);

-- ═══════════════════════════════════════════════════════════
-- 6. HELPER: is_establishment_owner
-- ═══════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.is_establishment_owner(est_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.establishments
    WHERE id = est_id AND owner_id = auth.uid()
  );
$$;

-- ═══════════════════════════════════════════════════════════
-- 7. TRIGGER: updated_at
-- ═══════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_establishments_updated_at ON public.establishments;
CREATE TRIGGER trg_establishments_updated_at
  BEFORE UPDATE ON public.establishments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_categories_updated_at ON public.categories;
CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_entries_updated_at ON public.entries;
CREATE TRIGGER trg_entries_updated_at
  BEFORE UPDATE ON public.entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ═══════════════════════════════════════════════════════════
-- 8. ROW LEVEL SECURITY
-- ═══════════════════════════════════════════════════════════
ALTER TABLE public.establishments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entries ENABLE ROW LEVEL SECURITY;

-- establishments: dono vê/gerencia os próprios
DROP POLICY IF EXISTS "Owner can view establishments" ON public.establishments;
CREATE POLICY "Owner can view establishments"
  ON public.establishments FOR SELECT
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owner can create establishments" ON public.establishments;
CREATE POLICY "Owner can create establishments"
  ON public.establishments FOR INSERT
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owner can update establishments" ON public.establishments;
CREATE POLICY "Owner can update establishments"
  ON public.establishments FOR UPDATE
  USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owner can delete establishments" ON public.establishments;
CREATE POLICY "Owner can delete establishments"
  ON public.establishments FOR DELETE
  USING (owner_id = auth.uid());

-- categories: só dono do establishment
DROP POLICY IF EXISTS "Owner can view categories" ON public.categories;
CREATE POLICY "Owner can view categories"
  ON public.categories FOR SELECT
  USING (public.is_establishment_owner(establishment_id));

DROP POLICY IF EXISTS "Owner can create categories" ON public.categories;
CREATE POLICY "Owner can create categories"
  ON public.categories FOR INSERT
  WITH CHECK (public.is_establishment_owner(establishment_id));

DROP POLICY IF EXISTS "Owner can update categories" ON public.categories;
CREATE POLICY "Owner can update categories"
  ON public.categories FOR UPDATE
  USING (public.is_establishment_owner(establishment_id));

DROP POLICY IF EXISTS "Owner can delete categories" ON public.categories;
CREATE POLICY "Owner can delete categories"
  ON public.categories FOR DELETE
  USING (public.is_establishment_owner(establishment_id));

-- entries: só dono do establishment
DROP POLICY IF EXISTS "Owner can view entries" ON public.entries;
CREATE POLICY "Owner can view entries"
  ON public.entries FOR SELECT
  USING (public.is_establishment_owner(establishment_id));

DROP POLICY IF EXISTS "Owner can create entries" ON public.entries;
CREATE POLICY "Owner can create entries"
  ON public.entries FOR INSERT
  WITH CHECK (public.is_establishment_owner(establishment_id));

DROP POLICY IF EXISTS "Owner can update entries" ON public.entries;
CREATE POLICY "Owner can update entries"
  ON public.entries FOR UPDATE
  USING (public.is_establishment_owner(establishment_id));

DROP POLICY IF EXISTS "Owner can delete entries" ON public.entries;
CREATE POLICY "Owner can delete entries"
  ON public.entries FOR DELETE
  USING (public.is_establishment_owner(establishment_id));

-- ═══════════════════════════════════════════════════════════
-- FIM DA MIGRATION
-- Para aplicar: cole este arquivo no Supabase SQL Editor e Execute.
-- Depois disso, trocar repositories mobile (AsyncStorage) por
-- chamadas Supabase/PostgREST mantendo os mesmos shapes de dados.
-- ═══════════════════════════════════════════════════════════
