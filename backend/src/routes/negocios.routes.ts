import { FastifyInstance } from "fastify";
import {
  listarServiciosHandler,
  listarProfesionalesHandler,
  ejecutarSeederHandler,
  crearUsuarioHandler,
  crearNegocioHandler,
  actualizarNegocioHandler,
  eliminarNegocioHandler,
  obtenerNegocioPorIdHandler,
  cambiarEstadoNegocioHandler,
  crearServicioHandler,
  crearSucursalHandler,
  actualizarSucursalHandler,
  eliminarSucursalHandler,
  actualizarServicioHandler,
  eliminarServicioHandler,
  listarSucursalesHandler,
  obtenerSucursalHandler,
  obtenerMiSucursalHandler,
  listarUsuariosNegocioHandler,
  listarNegociosHandler,
  listarNegociosPublicoHandler,
  listarSucursalesPublicoHandler,
  crearSolicitudNegocioHandler,
  listarSolicitudesNegocioHandler,
  aprobarSolicitudNegocioHandler,
  rechazarSolicitudNegocioHandler,
} from "../controllers/negocios.controller.js";
import {
  verificarAutenticacion,
  permitirRoles,
} from "../middlewares/auth.middleware.js";
import { verificarNegocioActivo } from "../middlewares/negocio-activo.middleware.js";
import { verificarPropiedadNegocio } from "../middlewares/verificar-propiedad-negocio.middleware.js";

export const negociosRoutes = async (fastify: FastifyInstance) => {
  // Catálogos públicos para armar la interfaz en el frontend
  fastify.get("/sucursales", listarSucursalesHandler);
  fastify.get(
    "/sucursales/mi-sucursal",
    { preHandler: [verificarAutenticacion] },
    obtenerMiSucursalHandler,
  );
  fastify.get("/sucursales/:sucursalId", obtenerSucursalHandler);
  fastify.get("/sucursales/:sucursalId/servicios", listarServiciosHandler);
  fastify.get(
    "/sucursales/:sucursalId/profesionales",
    listarProfesionalesHandler,
  );

  // Catálogo público de negocios (sin autenticación) para clientes
  fastify.get("/negocios/public", listarNegociosPublicoHandler);
  fastify.get(
    "/negocios/public/:negocioId/sucursales",
    listarSucursalesPublicoHandler,
  );

  // Catálogo público de negocios (sin autenticación) para clientes
  fastify.get("/negocios/public", listarNegociosPublicoHandler);
  fastify.get(
    "/negocios/public/:negocioId/sucursales",
    listarSucursalesPublicoHandler,
  );

  // Endpoint temporal de desarrollo para rellenar datos rápido.
  // Solo accesible por el Super Administrador del sistema
  fastify.post(
    "/seed",
    { preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])] },
    ejecutarSeederHandler,
  );

  // Endpoints de escritura: solo usuarios autenticados con rol administrativo.
  // (El registro público de clientes/comercios va por /api/usuarios/registrar)
  fastify.post(
    "/usuarios",
    { preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])] },
    crearUsuarioHandler,
  );
  fastify.post(
    "/negocios",
    {
      preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])],
    },
    crearNegocioHandler,
  );
  fastify.get(
    "/negocios",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
      ],
    },
    listarNegociosHandler,
  );
  fastify.get(
    "/negocios/:id",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
        verificarNegocioActivo,
      ],
    },
    obtenerNegocioPorIdHandler,
  );
  fastify.put(
    "/negocios/:id",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
        verificarNegocioActivo,
        verificarPropiedadNegocio,
      ],
    },
    actualizarNegocioHandler,
  );
  fastify.patch(
    "/negocios/:id/estado",
    {
      preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])],
    },
    cambiarEstadoNegocioHandler,
  );
  fastify.delete(
    "/negocios/:id",
    {
      preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])],
    },
    eliminarNegocioHandler,
  );
  fastify.post(
    "/solicitudes-negocio",
    { preHandler: [verificarAutenticacion] },
    crearSolicitudNegocioHandler,
  );
  fastify.get(
    "/solicitudes-negocio",
    { preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])] },
    listarSolicitudesNegocioHandler,
  );
  fastify.patch(
    "/solicitudes-negocio/:id/aprobar",
    { preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])] },
    aprobarSolicitudNegocioHandler,
  );
  fastify.patch(
    "/solicitudes-negocio/:id/rechazar",
    { preHandler: [verificarAutenticacion, permitirRoles(["superadmin"])] },
    rechazarSolicitudNegocioHandler,
  );
  fastify.post(
    "/sucursales",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["superadmin"]),
        verificarNegocioActivo,
      ],
    },
    crearSucursalHandler,
  );
  fastify.put(
    "/sucursales/:id",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["superadmin"]),
        verificarNegocioActivo,
      ],
    },
    actualizarSucursalHandler,
  );
  fastify.delete(
    "/sucursales/:id",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["superadmin"]),
        verificarNegocioActivo,
      ],
    },
    eliminarSucursalHandler,
  );
  fastify.post(
    "/servicios",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
        verificarNegocioActivo,
      ],
    },
    crearServicioHandler,
  );
  fastify.put(
    "/servicios/:id",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
        verificarNegocioActivo,
      ],
    },
    actualizarServicioHandler,
  );
  fastify.delete(
    "/servicios/:id",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
        verificarNegocioActivo,
      ],
    },
    eliminarServicioHandler,
  );

  // Usuarios de un negocio (admin_negocio del negocio o superadmin)
  fastify.get(
    "/negocios/:id/usuarios",
    {
      preHandler: [
        verificarAutenticacion,
        permitirRoles(["admin_negocio", "superadmin"]),
      ],
    },
    listarUsuariosNegocioHandler,
  );
};
