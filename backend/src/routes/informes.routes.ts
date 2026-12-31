import { FastifyInstance } from "fastify";
import { obtenerKpiHandler } from "../controllers/informes.controller";
import {
  verificarAutenticacion,
  permitirRoles,
} from "../middlewares/auth.middleware";

export const informesRoutes = async (fastify: FastifyInstance) => {
  // Informes KPI del comercio (panel admin): solo admin_negocio/superadmin.
  fastify.get(
    "/kpi",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
      ],
    },
    obtenerKpiHandler,
  );
};
