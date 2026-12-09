import { FastifyRequest, FastifyReply } from "fastify";
import { supabase } from "../config/database";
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
  actualizarUsuarioAdminSchema,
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

  // Google OAuth: sincroniza el usuario de Supabase Auth con public.usuarios
  // y devuelve el token + perfil. Público (no requiere JWT previo).
  async googleLogin(request: FastifyRequest, reply: FastifyReply) {
    const { access_token } = request.body as { access_token?: string };

    if (!access_token || typeof access_token !== "string") {
      return reply.status(400).send({ error: "Token de acceso requerido." });
    }

    // 1. Valida el token con Supabase Auth
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(access_token);

    if (authError || !user) {
      return reply.status(401).send({ error: "Token de Google inválido." });
    }

    // 2. Busca el perfil espejo en public.usuarios
    const { data: perfil, error: perfilError } = await supabase
      .from("usuarios")
      .select("id, email, nombre, telefono, rol, sucursal_id, imagen_perfil")
      .eq("id", user.id)
      .single();

    let usuarioFinal: {
      id: string;
      email: string;
      nombre: string;
      telefono: string | null;
      rol: string;
      sucursal_id: string | null;
      imagen_perfil: string | null;
    };

    if (perfilError || !perfil) {
      // 3. No existe: crear perfil con rol cliente por defecto (atómico con rollback)
      const nombre =
        (user.user_metadata as { nombre?: string; full_name?: string })
          ?.nombre ||
        (user.user_metadata as { full_name?: string })?.full_name ||
        user.email?.split("@")[0] ||
        "Usuario";

      const { data: creado, error: crearError } = await supabase
        .from("usuarios")
        .insert({
          id: user.id,
          email: user.email || "",
          nombre,
          telefono: null,
          rol: "cliente",
          sucursal_id: null,
          imagen_perfil: null,
        })
        .select("id, email, nombre, telefono, rol, sucursal_id, imagen_perfil")
        .single();

      if (crearError || !creado) {
        // Rollback: eliminar el usuario de Auth para no dejar cuentas huérfanas.
        await supabase.auth.admin.deleteUser(user.id).catch(() => {
          console.warn(
            `[rollback google] No se pudo eliminar el usuario de Auth huérfano ${user.id}`,
          );
        });
        return reply.status(400).send({
          error: "No se pudo crear el perfil de usuario.",
        });
      }
      usuarioFinal = creado;
    } else {
      usuarioFinal = {
        id: perfil.id,
        email: perfil.email,
        nombre: perfil.nombre,
        telefono: perfil.telefono,
        rol: perfil.rol,
        sucursal_id: perfil.sucursal_id,
        imagen_perfil: perfil.imagen_perfil,
      };
    }

    // 4. No asignar superadmin automáticamente por OAuth (rol se mantiene)
    return reply.status(200).send({
      token: access_token,
      usuario: {
        id: usuarioFinal.id,
        email: usuarioFinal.email,
        nombre: usuarioFinal.nombre,
        rol: usuarioFinal.rol,
        telefono: usuarioFinal.telefono ?? null,
        sucursal_id: usuarioFinal.sucursal_id ?? null,
      },
    });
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
    const datos = validarCuerpo(actualizarUsuarioAdminSchema, request.body);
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
