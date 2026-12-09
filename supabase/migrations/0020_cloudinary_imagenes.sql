-- ============================================================
-- Migración 0020: Imágenes opcionales con Cloudinary
-- Agrega campos de imagen a servicios, usuarios y negocios.
-- Todas son opcionales (nullable / array vacío por defecto).
-- ============================================================

-- 1. Servicios: hasta 3 imágenes (array de URLs de Cloudinary)
ALTER TABLE IF EXISTS public.servicios
  ADD COLUMN IF NOT EXISTS imagenes TEXT[] DEFAULT '{}';

-- Comentario: almacena hasta 3 URLs de Cloudinary por servicio.

-- 2. Usuarios: foto de perfil opcional (URL de Cloudinary)
ALTER TABLE IF EXISTS public.usuarios
  ADD COLUMN IF NOT EXISTS imagen_perfil TEXT;

-- Comentario: URL de la foto de perfil en Cloudinary. NULL = sin foto.

-- 3. Negocios: logo de la empresa opcional (URL de Cloudinary)
ALTER TABLE IF EXISTS public.negocios
  ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Comentario: URL del logo del negocio en Cloudinary. NULL = sin logo.

-- Índices para consultas por imagen (opcional, útil para búsquedas)
CREATE INDEX IF NOT EXISTS idx_usuarios_imagen_perfil
  ON public.usuarios (imagen_perfil) WHERE imagen_perfil IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_negocios_logo_url
  ON public.negocios (logo_url) WHERE logo_url IS NOT NULL;

-- Comentarios de columnas
COMMENT ON COLUMN public.servicios.imagenes IS
  'Array de hasta 3 URLs de Cloudinary (fotos del servicio)';

COMMENT ON COLUMN public.usuarios.imagen_perfil IS
  'URL de Cloudinary de la foto de perfil del usuario';

COMMENT ON COLUMN public.negocios.logo_url IS
  'URL de Cloudinary del logo del negocio';
