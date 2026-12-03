-- Migration 002: recorrência em entries (Fase 8/9 — PostgREST)
-- Status: PRONTA — executar no Supabase SQL Editor
-- Idempotente: seguro para rodar mais de uma vez

ALTER TABLE public.entries
  ADD COLUMN IF NOT EXISTS recurrence_id uuid,
  ADD COLUMN IF NOT EXISTS is_generated boolean NOT NULL DEFAULT false;

-- Série aponta para a raiz (ou para si mesma)
CREATE INDEX IF NOT EXISTS idx_entries_recurrence
  ON public.entries (recurrence_id)
  WHERE recurrence_id IS NOT NULL;

-- FIM
