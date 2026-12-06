import { FastifyRequest, FastifyReply } from "fastify";
import { supabase } from "../config/database";

// Métodos que modifican datos (no se permiten si el negocio está desactivado)
const METODOS_MUTACION = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Middleware que bloquea mutaciones (POST/PUT/PATCH/DELETE) cuando el negocio
 * vinculado al usuario autenticado tiene activo = false.
 * - superadmin: siempre pasa (gestión global de la plataforma).
 * - admin_negocio / empleado: se verifica que su negocio/sucursal esté activo.
 * Si el negocio está suspendido, solo se permiten lecturas (GET).
 */
export const verificarNegocioActivo = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  // Solo aplica a mutaciones
  if (!METODOS_MUTACION.has(request.method)) {
    return;
  }

  if (!request.usuario) {
    return;
  }

  const { rol, sucursal_id } = request.usuario;

  // Superadmin no se bloquea (gestión global)
  if (rol === "superadmin") {
    return;
  }

  // admin_negocio y empleado: verificar negocio vinculado a su sucursal
  if (rol === "admin_negocio" || rol === "empleado") {
    const miSucursalId = sucursal_id;
    if (!miSucursalId) {
      return;
    } // Sin sucursal asignada, no hay negocio que bloquear

    const { data: sucursal, error } = await supabase
      .from("sucursales")
      .select("id, negocio_id, activo")
      .eq("id", miSucursalId)
      .maybeSingle();

    if (error || !sucursal) {
      return;
    } // No se encontró sucursal, no bloquear

    // Obtener el negocio para verificar activo
    const { data: negocio, error: errNegocio } = await supabase
      .from("negocios")
      .select("activo")
      .eq("id", sucursal.negocio_id)
      .maybeSingle();

    if (errNegocio || !negocio) {
      return;
    }

    if (!negocio.activo) {
      return reply.status(403).send({
        error: "Tu comercio se encuentra suspendido temporalmente.",
        detalles:
          "El administrador de la plataforma ha desactivado este negocio. No puedes realizar cambios mientras esté suspendido.",
        codigo: "NEGOCIO_DESACTIVADO",
      });
    }
  }
};
