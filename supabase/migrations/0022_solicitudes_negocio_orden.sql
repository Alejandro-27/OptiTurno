-- ============================================================
-- Migración 0022: Índice compuesto para listar solicitudes pendientes
-- La consulta del panel filtra por estado y ordena por fecha descendente.
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_solicitudes_negocio_estado_created
  ON public.solicitudes_negocio (estado, created_at DESC);
