-- ============================================================
-- Migración 0021: Eliminar imagen_perfil de usuarios
-- Se retira la columna imagen_perfil de la tabla usuarios
-- (las fotos de perfil de usuarios ya no se usan; solo se mantienen
-- las fotos de servicios y el logo de negocio).
-- ============================================================

ALTER TABLE public.usuarios DROP COLUMN IF EXISTS imagen_perfil;
