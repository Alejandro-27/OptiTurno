import { FastifyRequest, FastifyReply } from "fastify";
import { supabase } from "../config/database";

/**
 * Verifica que el usuario autenticado sea dueño del negocio :id.
 * - superadmin: siempre pasa (gestión global).
 * - admin_negocio: debe ser admin_usuario_id del negocio O tener una sucursal
 *   vinculada a ese negocio.
 * - cliente/empleado: no pasa (403).
 *
 * Lanza 403 si no es dueño. No verifica activo/inactivo (eso lo hace
 * verificarNegocioActivo).
 */
export const verificarPropiedadNegocio = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  if (!request.usuario) {
    return reply.status(401).send({ error: "Usuario no autenticado." });
  }

  const { rol, id: usuarioId, sucursal_id } = request.usuario;

  // Superadmin: acceso total
  if (rol === "superadmin") {
    return;
  }

  // Solo admin_negocio puede editar su propio negocio
  if (rol !== "admin_negocio") {
    return reply.status(403).send({
      error: "No tienes permisos para editar este negocio.",
      detalles: "Solo el superadmin o el admin_negocio dueño pueden editarlo.",
      codigo: "NO_PERMISO_NEGOCIO",
    });
  }

  const { id: negocioId } = request.params as { id: string };

  // 1. ¿Es admin_usuario_id directo del negocio?
  const { data: negocio, error } = await supabase
    .from("negocios")
    .select("id, admin_usuario_id")
    .eq("id", negocioId)
    .maybeSingle();

  if (error) {
    return reply.status(500).send({ error: "Error al verificar propiedad." });
  }
  if (!negocio) {
    return reply.status(404).send({ error: "El negocio no existe." });
  }

  if (negocio.admin_usuario_id === usuarioId) {
    return;
  }

  // 2. ¿Tiene una sucursal vinculada a este negocio?
  if (sucursal_id) {
    const { data: sucursal, error: errSuc } = await supabase
      .from("sucursales")
      .select("id, negocio_id")
      .eq("id", sucursal_id)
      .maybeSingle();

    if (errSuc) {
      return reply.status(500).send({ error: "Error al verificar sucursal." });
    }
    if (sucursal && sucursal.negocio_id === negocioId) {
      return;
    }
  }

  return reply.status(403).send({
    error: "No eres el dueño de este negocio.",
    detalles: "Solo puedes editar negocios que administras.",
    codigo: "NO_DUEÑO_NEGOCIO",
  });
};
