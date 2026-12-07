import { FastifyRequest, FastifyReply } from "fastify";
import { usuariosService } from "../services/usuarios.service";
import { validarCuerpo, validarParams } from "../schemas/validar";
import { idParamsSchema } from "../schemas/common";
import {
  registrarUsuarioSchema,
  loginSchema,
  actualizarPerfilSchema,
  editarUsuarioSchema,
  crearUsuarioAdminSchema,
  listarUsuariosAdminSchema,
} from "../schemas/usuarios.schemas";

export const usuariosController = {
  async registrar(request: FastifyRequest, reply: FastifyReply) {
    const cuerpo = validarCuerpo(registrarUsuarioSchema, request.body);
    const nuevoUsuario = await usuariosService.registrar(cuerpo);
    return reply.status(201).send(nuevoUsuario);
  },

  // Login de clientes (PWA) y cualquier rol del sistema
  async login(request: FastifyRequest, reply: FastifyReply) {
    const { email, password } = validarCuerpo(loginSchema, request.body);
    const sesion = await usuariosService.login({ email, password });
    return reply.status(200).send(sesion);
  },

  // Perfil del usuario autenticado (solo con JWT válido)
  async obtenerMe(request: FastifyRequest, reply: FastifyReply) {
    const perfil = await usuariosService.obtenerPerfil(request.usuario!.id);
    return reply.status(200).send(perfil);
  },

  // Actualización del perfil propio (nombre, teléfono)
  async actualizarMe(request: FastifyRequest, reply: FastifyReply) {
    const datos = validarCuerpo(actualizarPerfilSchema, request.body);
    const actualizado = await usuariosService.actualizarPerfil(
      request.usuario!.id,
      datos,
    );
    return reply.status(200).send(actualizado);
  },

  // Lista usuarios de un negocio (solo superadmin con filtro negocio_id)
  async listarUsuarios(request: FastifyRequest, reply: FastifyReply) {
    const { negocio_id } = request.query as { negocio_id?: string };
    const usuarios = await usuariosService.listarUsuarios({
      negocioId: negocio_id,
    });
    return reply.status(200).send(usuarios);
  },

  // Edita correo (único) y/o rol de un usuario (solo superadmin)
  async editarUsuario(request: FastifyRequest, reply: FastifyReply) {
    const { id } = validarParams(idParamsSchema, request.params);
    const datos = validarCuerpo(editarUsuarioSchema, request.body);
    const actualizado = await usuariosService.editarUsuario(
      id,
      request.usuario!.id,
      datos,
    );
    return reply.status(200).send(actualizado);
  },

  // Lista usuarios con paginación, búsqueda y filtros (solo superadmin)
  async listarUsuariosAdmin(request: FastifyRequest, reply: FastifyReply) {
    const query = request.query as Record<string, string | undefined>;
    // Normaliza strings vacíos a undefined para que zod los trate como opcionales
    const normalizado = {
      pagina: query.pagina,
      limite: query.limite,
      busqueda: query.busqueda || undefined,
      rol: query.rol || undefined,
    };
    const filtro = validarCuerpo(listarUsuariosAdminSchema, normalizado);
    const resultado = await usuariosService.listarUsuariosAdmin(filtro);
    return reply.status(200).send(resultado);
  },

  // Crea un usuario con cuenta en Auth + perfil (solo superadmin)
  async crearUsuarioAdmin(request: FastifyRequest, reply: FastifyReply) {
    const datos = validarCuerpo(crearUsuarioAdminSchema, request.body);
    const creado = await usuariosService.crearUsuarioAdmin(datos);
    return reply.status(201).send(creado);
  },

  // Actualiza un usuario (solo superadmin)
  async actualizarUsuarioAdmin(request: FastifyRequest, reply: FastifyReply) {
    const { id } = validarParams(idParamsSchema, request.params);
    const datos = validarCuerpo(
      crearUsuarioAdminSchema.partial(),
      request.body,
    );
    const actualizado = await usuariosService.actualizarUsuarioAdmin(id, datos);
    return reply.status(200).send(actualizado);
  },

  // Elimina un usuario (solo superadmin)
  async eliminarUsuarioAdmin(request: FastifyRequest, reply: FastifyReply) {
    const { id } = validarParams(idParamsSchema, request.params);
    const resultado = await usuariosService.eliminarUsuarioAdmin(
      id,
      request.usuario!.id,
    );
    return reply.status(200).send(resultado);
  },
};
