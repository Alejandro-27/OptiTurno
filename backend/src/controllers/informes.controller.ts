import { FastifyRequest, FastifyReply } from "fastify";
import { obtenerInformeKpiService } from "../services/informes.service";
import { resolverSucursalDeUsuarioService } from "../services/negocios.service";
import { validarCuerpo } from "../schemas/validar";
import { informeKpiQuerySchema } from "../schemas/informes.schemas";

// GET /api/informes/kpi — KPIs + detalle de turnos del comercio.
// Solo admin_negocio/superadmin (la ruta ya filtra por rol); el resultado
// queda acotado a la sucursal resuelta del usuario autenticado.
export const obtenerKpiHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const filtros = validarCuerpo(
    informeKpiQuerySchema,
    request.query as unknown,
  );

  const sucursal = await resolverSucursalDeUsuarioService(request.usuario!.id);
  if (!sucursal) {
    return reply
      .status(404)
      .send({ error: "Aún no hay una sucursal configurada." });
  }

  const informe = await obtenerInformeKpiService({
    sucursalId: sucursal.id,
    ...filtros,
  });
  return reply.status(200).send(informe);
};
