-- ============================================================
-- Migración 0018: Solicitudes de negocios para usar OptiTurno
-- ============================================================

CREATE TABLE IF NOT EXISTS public.solicitudes_negocio (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id    UUID NOT NULL REFERENCES public.usuarios(id) ON DELETE CASCADE,
  nombre_negocio TEXT NOT NULL,
  slug_sugerido  TEXT NOT NULL,
  telefono       TEXT,
  direccion_sede TEXT,
  descripcion    TEXT,
  estado         TEXT NOT NULL DEFAULT 'pendiente'
                 CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  motivo_rechazo TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_negocio_usuario
  ON public.solicitudes_negocio (usuario_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_negocio_estado
  ON public.solicitudes_negocio (estado);

ALTER TABLE public.solicitudes_negocio ENABLE ROW LEVEL SECURITY;

-- Los usuarios solo ven sus propias solicitudes
CREATE POLICY solicitudes_negocio_own ON public.solicitudes_negocio
  FOR ALL TO authenticated
  USING (auth.uid() = usuario_id);

-- El superadmin ve todas (vía service_role en el backend, RLS se bypassa)
-- No se añade política de lectura pública para anon.

CREATE OR REPLACE FUNCTION public.touch_solicitudes_negocio_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS solicitudes_negocio_updated_at ON public.solicitudes_negocio;
CREATE TRIGGER solicitudes_negocio_updated_at
  BEFORE UPDATE ON public.solicitudes_negocio
  FOR EACH ROW EXECUTE FUNCTION public.touch_solicitudes_negocio_updated_at();

COMMENT ON TABLE public.solicitudes_negocio IS
  'Solicitudes de comercios para usar OptiTurno. Un usuario autenticado solicita
  ser responsable de un nuevo negocio; el superadmin aprueba o rechaza.';
COMMENT ON COLUMN public.solicitudes_negocio.estado IS
  'pendiente = sin revisar, aprobada = negocio creado y usuario vinculado,
  rechazada = denegada (con motivo opcional).';
