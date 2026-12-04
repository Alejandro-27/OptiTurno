-- ============================================================
-- Migración 0019: Categoria en negocios y soporte para bloqueo
-- ============================================================

-- Columna categoria en negocios (texto libre, permite "Otra / escribir categoría")
ALTER TABLE IF EXISTS public.negocios
  ADD COLUMN IF NOT EXISTS categoria TEXT;

COMMENT ON COLUMN public.negocios.categoria IS
  'Categoría comercial del negocio (texto libre, permite valores personalizados).';

-- Índice para filtrado por categoría en catálogo público
CREATE INDEX IF NOT EXISTS idx_negocios_categoria
  ON public.negocios (categoria);

-- Columna categoria en solicitudes_negocio (para saber qué categoria solicita el usuario)
ALTER TABLE IF EXISTS public.solicitudes_negocio
  ADD COLUMN IF NOT EXISTS categoria TEXT;

COMMENT ON COLUMN public.solicitudes_negocio.categoria IS
  'Categoría comercial solicitada por el usuario (texto libre, permite valores personalizados).';
