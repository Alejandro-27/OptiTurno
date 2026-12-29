import { FastifyRequest, FastifyReply } from "fastify";
import { z } from "zod";
import { supabase } from "../config/database.js";
import { AppError } from "../errors/AppError";
import { validarCuerpo, validarParams } from "../schemas/validar";
import { CLAVES, invalidar } from "../config/cache.js";
import {
  crearUsuarioSchema,
  crearNegocioSchema,
  actualizarNegocioSchema,
  crearSucursalSchema,
  actualizarSucursalSchema,
  crearServicioSchema,
  actualizarServicioSchema,
} from "../schemas/negocios.schemas";
import {
  obtenerServiciosPorSucursalService,
  obtenerProfesionalesPorSucursalService,
  sembrarDatosInicialesService,
  listarSucursalesService,
  obtenerSucursalPorIdService,
  resolverSucursalDeUsuarioService,
  verificarPertenenciaSucursalService,
  verificarRecursoDeSucursalService,
  actualizarServicioService,
  eliminarServicioService,
  actualizarNegocioService,
  eliminarNegocioService,
  crearNegocioConResponsableService,
  actualizarSucursalService,
  eliminarSucursalService,
  listarNegociosAdminService,
  obtenerNegocioPorIdService,
  crearSolicitudNegocioService,
  listarSolicitudesNegocioService,
  aprobarSolicitudNegocioService,
  rechazarSolicitudNegocioService,
  cambiarEstadoNegocioService,
  listarNegociosPublicoService,
  listarSucursalesPublicoService,
} from "../services/negocios.service.js";
import { usuariosService } from "../services/usuarios.service.js";
import { idParamsSchema, sucursalParamsSchema } from "../schemas/common.js";
import {
  crearSolicitudNegocioSchema,
  actualizarEstadoSolicitudSchema,
  cambiarEstadoNegocioSchema,
} from "../schemas/negocios.schemas";

// Crear usuarios
export const crearUsuarioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id, nombre, email, telefono } = validarCuerpo(
    crearUsuarioSchema,
    request.body,
  );
  const { data, error } = await supabase
    .from("usuarios")
    .insert([{ id, nombre, email, telefono }])
    .select()
    .single();

  if (error) {
    throw new AppError(400, "No se pudo crear el usuario.");
  }
  return reply.status(201).send(data);
};

// Crear negocios (obligatorio asociar un usuario responsable)
export const crearNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const datos = validarCuerpo(crearNegocioSchema, request.body);
  const negocio = await crearNegocioConResponsableService(datos);
  await invalidar(CLAVES.sucursales, CLAVES.negociosAdminGeneral);
  return reply.status(201).send(negocio);
};

// Registrar una Sucursal
export const crearSucursalHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { negocio_id, nombre, direccion, telefono } = validarCuerpo(
    crearSucursalSchema,
    request.body,
  );
  const { data, error } = await supabase
    .from("sucursales")
    .insert([{ negocio_id, nombre, direccion, telefono }])
    .select()
    .single();

  if (error) {
    throw new AppError(400, "No se pudo crear la sucursal.");
  }
  // Una sucursal nueva puede cambiar la resolución "primera sucursal" del sistema.
  await invalidar(
    CLAVES.sucursales,
    CLAVES.sucursalPorId(data.id),
    CLAVES.sucursalDeUsuarioGeneral,
    CLAVES.negociosAdminGeneral,
  );
  return reply.status(201).send(data);
};

// Registrar un Servicio
export const crearServicioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const datos = validarCuerpo(crearServicioSchema, request.body);
  // Multi-tenant: el admin solo puede crear servicios en SU sucursal.
  await verificarPertenenciaSucursalService(
    request.usuario!.id,
    request.usuario!.rol,
    datos.sucursal_id,
  );
  const { data, error } = await supabase
    .from("servicios")
    .insert({
      sucursal_id: datos.sucursal_id,
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      precio: datos.precio,
      duracion_minutos: datos.duracion_minutos,
      estado: datos.estado || "Activo",
      imagenes: datos.imagenes,
    })
    .select()
    .single();

  if (error) {
    throw new AppError(400, "No se pudo crear el servicio.");
  }
  await invalidar(CLAVES.serviciosSucursal);
  return reply.status(201).send(data);
};

// Actualizar los campos editables de un servicio (incluye Activo/Pausado)
export const actualizarServicioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  await verificarRecursoDeSucursalService(
    "servicios",
    id,
    request.usuario!.id,
    request.usuario!.rol,
  );
  const campos = validarCuerpo(actualizarServicioSchema, request.body);
  const actualizado = await actualizarServicioService(id, campos);
  return reply.status(200).send(actualizado);
};

// Eliminar un servicio (bloqueado si tiene turnos asociados)
export const eliminarServicioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  await verificarRecursoDeSucursalService(
    "servicios",
    id,
    request.usuario!.id,
    request.usuario!.rol,
  );
  await eliminarServicioService(id);
  return reply.status(200).send({ message: "Servicio eliminado con éxito." });
};

// Lista las sucursales del sistema (catálogo público)
export const listarSucursalesHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const sucursales = await listarSucursalesService();
  return reply.status(200).send(sucursales);
};

// Devuelve una sucursal puntual
export const obtenerSucursalHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { sucursalId } = validarParams(sucursalParamsSchema, request.params);
  const sucursal = await obtenerSucursalPorIdService(sucursalId);
  if (!sucursal) {
    return reply.status(404).send({ error: "La sucursal no existe." });
  }
  return reply.status(200).send(sucursal);
};

// Resuelve la sucursal del usuario autenticado (si trabaja en una, esa; si no, la primera)
export const obtenerMiSucursalHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const sucursal = await resolverSucursalDeUsuarioService(request.usuario!.id);
  if (!sucursal) {
    return reply
      .status(404)
      .send({ error: "Aún no hay sucursales registradas." });
  }
  return reply.status(200).send(sucursal);
};

// Listar todos los servicios
export const listarServiciosHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { sucursalId } = validarParams(sucursalParamsSchema, request.params);
  const servicios = await obtenerServiciosPorSucursalService(sucursalId);
  return reply.status(200).send(servicios);
};

// Listar todos los profesionales
export const listarProfesionalesHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { sucursalId } = validarParams(sucursalParamsSchema, request.params);
  const profesionales =
    await obtenerProfesionalesPorSucursalService(sucursalId);
  return reply.status(200).send(profesionales);
};

// Insertar datos
export const ejecutarSeederHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const resultado = await sembrarDatosInicialesService();
  // El seeder crea negocio, sucursal, servicios, profesional y horarios:
  // invalida caché de catálogos para que no queden datos viejos.
  await invalidar(
    CLAVES.sucursales,
    CLAVES.serviciosSucursal,
    CLAVES.profesionalesSucursal,
    CLAVES.dispSemanalGeneral,
    CLAVES.horariosGeneral,
    CLAVES.dispGeneral,
    CLAVES.sucursalDeUsuarioGeneral,
  );
  return reply.status(201).send(resultado);
};

// Lista usuarios de un negocio (admin_negocio del negocio o superadmin)
// Lista todos los negocios con sus sucursales (solo superadmin)
// admin_negocio ve solo su propio negocio. Soporta paginación: ?page=&limit=
export const listarNegociosHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { page, limite } = validarCuerpo(
    z.object({
      page: z
        .string()
        .regex(/^\d+$/)
        .optional()
        .transform((val) => (val ? Number(val) : 1)),
      limite: z
        .string()
        .regex(/^\d+$/)
        .optional()
        .transform((val) => (val ? Number(val) : 20)),
    }),
    request.query as unknown,
  );
  const pagina = page ?? 1;
  const limiteNum = limite ?? 20;
  const esAdminNegocio = request.usuario!.rol === "admin_negocio";
  const negocios = await listarNegociosAdminService(
    pagina,
    limiteNum,
    esAdminNegocio ? request.usuario!.id : undefined,
    request.usuario!.rol,
  );
  return reply.status(200).send(negocios);
};

// Lista negocios activos para catálogo público (cliente)
// Soporta paginación y búsqueda: ?page=&limit=&busqueda=
export const listarNegociosPublicoHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { page, limite } = validarCuerpo(
    z.object({
      page: z
        .string()
        .regex(/^\d+$/)
        .optional()
        .transform((val) => (val ? Number(val) : 1)),
      limite: z
        .string()
        .regex(/^\d+$/)
        .optional()
        .transform((val) => (val ? Number(val) : 20)),
    }),
    request.query as unknown,
  );
  const pagina = page ?? 1;
  const limiteNum = limite ?? 20;
  const busqueda =
    (request.query as { busqueda?: string }).busqueda || undefined;
  const negocios = await listarNegociosPublicoService(
    pagina,
    limiteNum,
    busqueda,
  );
  return reply.status(200).send(negocios);
};

// Lista sucursales activas de un negocio específico (público)
export const listarSucursalesPublicoHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { negocioId } = validarParams(
    z.object({ negocioId: z.string().uuid() }),
    request.params,
  );
  const sucursales = await listarSucursalesPublicoService(negocioId);
  return reply.status(200).send(sucursales);
};

// Obtiene un negocio por su id (admin_negocio solo el suyo, superadmin cualquier)
export const obtenerNegocioPorIdHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const negocio = await obtenerNegocioPorIdService(id, request.usuario!);
  return reply.status(200).send(negocio);
};

// Cambia el estado activo/inactivo de un negocio (solo superadmin)
export const cambiarEstadoNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const campos = validarCuerpo(cambiarEstadoNegocioSchema, request.body);
  const resultado = await cambiarEstadoNegocioService(id, campos.activo);
  return reply.status(200).send(resultado);
};

export const listarUsuariosNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  // Validación manual: superadmin pasa, admin_negocio solo su negocio
  if (request.usuario!.rol !== "superadmin") {
    const { data: negocio, error: errNegocio } = await supabase
      .from("negocios")
      .select("admin_usuario_id")
      .eq("id", id)
      .maybeSingle();
    if (errNegocio) {
      throw errNegocio;
    }
    if (!negocio || negocio.admin_usuario_id !== request.usuario!.id) {
      throw new AppError(
        403,
        "No tienes acceso a los usuarios de ese negocio.",
      );
    }
  }

  const usuarios = await usuariosService.listarUsuarios({ negocioId: id });
  return reply.status(200).send(usuarios);
};

// Actualiza un negocio (solo superadmin)
export const actualizarNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const campos = validarCuerpo(actualizarNegocioSchema, request.body);
  const actualizado = await actualizarNegocioService(id, campos);
  return reply.status(200).send(actualizado);
};

// Elimina un negocio (solo superadmin) — soft delete por defecto, hard delete con ?permanente=true
export const eliminarNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const { permanente } = validarCuerpo(
    z.object({
      permanente: z.union([z.literal("true"), z.literal("false")]).optional(),
    }),
    request.query as unknown,
  );
  const resultado = await eliminarNegocioService(id, permanente === "true");
  return reply.status(200).send(resultado);
};

// Actualiza una sucursal (solo superadmin)
export const actualizarSucursalHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const campos = validarCuerpo(actualizarSucursalSchema, request.body);
  const actualizado = await actualizarSucursalService(id, campos);
  return reply.status(200).send(actualizado);
};

// Elimina una sucursal (solo superadmin) — soft delete
export const eliminarSucursalHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const resultado = await eliminarSucursalService(id);
  return reply.status(200).send(resultado);
};

// --- Solicitudes de negocio ---

// Crear una solicitud de negocio (usuario autenticado)
export const crearSolicitudNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const datos = validarCuerpo(crearSolicitudNegocioSchema, request.body);
  const solicitud = await crearSolicitudNegocioService(
    request.usuario!.id,
    datos,
  );
  return reply.status(201).send(solicitud);
};

// Listar todas las solicitudes (solo superadmin)
export const listarSolicitudesNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const solicitudes = await listarSolicitudesNegocioService();
  return reply.status(200).send(solicitudes);
};

// Aprobar una solicitud (solo superadmin)
export const aprobarSolicitudNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const resultado = await aprobarSolicitudNegocioService(id);
  await invalidar(CLAVES.negociosAdminGeneral, CLAVES.sucursales);
  return reply.status(200).send(resultado);
};

// Rechazar una solicitud (solo superadmin)
export const rechazarSolicitudNegocioHandler = async (
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  const { id } = validarParams(idParamsSchema, request.params);
  const campos = validarCuerpo(actualizarEstadoSolicitudSchema, request.body);
  if (campos.estado !== "rechazada") {
    throw new AppError(400, "Estado inválido para rechazo.");
  }
  const resultado = await rechazarSolicitudNegocioService(
    id,
    campos.motivo_rechazo,
  );
  return reply.status(200).send(resultado);
};
