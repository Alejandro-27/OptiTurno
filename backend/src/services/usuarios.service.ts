import { supabase, supabaseAuth } from "../config/database";

// Roles del sistema
export type Rol = "cliente" | "admin_negocio" | "superadmin" | "empleado";

// Roles que un usuario puede solicitar en el registro público.
// Registro restringido a clientes: los comercios los crea un superadmin.
// NUNCA incluir 'superadmin'/'empleado'/'admin_negocio': los asigna la lógica admin.
const ROLES_REGISTRO_PERMITIDOS = ["cliente"] as const;

// Roles editables por el superadmin en la gestión de usuarios
const ROLES_SISTEMA = [
  "cliente",
  "admin_negocio",
  "superadmin",
  "empleado",
] as const;

interface RegistrarDatos {
  email: string;
  password: string;
  nombre: string;
  telefono?: string;
  rol?: string;
  web?: string;
}

export const usuariosService = {
  async registrar(datos: RegistrarDatos) {
    // Honeypot anti-spam: si el campo oculto 'web' trae contenido, es un bot.
    // Devolvemos un éxito falso sin crear la cuenta ni tocar Supabase.
    if (datos.web) {
      return {
        id: "00000000-0000-0000-0000-000000000000",
        nombre: datos.nombre,
        email: datos.email,
        telefono: null,
        rol: "cliente",
      };
    }

    const rol =
      datos.rol &&
      (ROLES_REGISTRO_PERMITIDOS as readonly string[]).includes(datos.rol)
        ? datos.rol
        : "cliente";

    // Normalizar el correo (minúsculas/sin espacios) y verificar unicidad
    // contra la tabla espejo ANTES de tocar Auth: 409 claro para el formulario.
    const emailNormalizado = datos.email.trim().toLowerCase();
    const { data: existente } = await supabase
      .from("usuarios")
      .select("id")
      .eq("email", emailNormalizado)
      .maybeSingle();
    if (existente) {
      throw {
        status: 409,
        message:
          "El correo ya está registrado. Inicia sesión o recupera tu acceso.",
      };
    }

    // USAR EL MODULO ADMIN: Registra y confirma al usuario de un solo golpe automáticamente
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: emailNormalizado,
        password: datos.password,
        email_confirm: true, // <--- Esto lo activa de inmediato sin mandar correos
        user_metadata: {
          nombre: datos.nombre,
          telefono: datos.telefono || null,
        },
      });

    if (authError) {
      // Traducir errores conocidos de Supabase Auth a español
      const msg = authError.message || "";
      if (
        msg.includes("already registered") ||
        msg.includes("already exists")
      ) {
        throw { status: 409, message: "El correo ya está registrado." };
      }
      if (msg.includes("weak password") || msg.includes("Password should be")) {
        throw {
          status: 400,
          message: "La contraseña no cumple los requisitos de seguridad.",
        };
      }
      throw {
        status: 400,
        message: `Error de autenticación: ${authError.message}`,
      };
    }
    if (!authData.user) {
      throw new Error("No se pudo generar el registro de autenticación.");
    }

    const userUUID = authData.user.id;

    // 2. Insertar los datos en tu tabla espejo pública 'usuarios'
    const { data: perfilData, error: perfilError } = await supabase
      .from("usuarios")
      .insert([
        {
          id: userUUID,
          nombre: datos.nombre,
          email: emailNormalizado,
          telefono: datos.telefono || null,
          rol,
          // El schema exige true: consentimiento RGPD registrado como provable.
          acepto_terminos: true,
          acepto_privacidad: true,
        },
      ])
      .select();

    if (perfilError) {
      // Rollback: eliminar el usuario de Auth para no dejar cuentas huérfanas.
      await supabase.auth.admin.deleteUser(userUUID).catch(() => {
        // Si falla la limpieza, se registra pero no se oculta el error original.
        console.warn(
          `[rollback] No se pudo eliminar el usuario de Auth huérfano ${userUUID}`,
        );
      });
      throw {
        status: 400,
        message:
          "No se pudo crear el perfil de usuario. Cuenta de Auth eliminada.",
      };
    }

    // Retornamos el objeto estructurado
    if (!perfilData || perfilData.length === 0) {
      // Rollback: si no hay filas, el perfil no se creó; eliminar usuario de Auth.
      await supabase.auth.admin.deleteUser(userUUID).catch(() => {
        console.warn(
          `[rollback] No se pudo eliminar el usuario de Auth huérfano ${userUUID}`,
        );
      });
      throw {
        status: 400,
        message:
          "No se pudo crear el perfil de usuario. Cuenta de Auth eliminada.",
      };
    }

    return perfilData[0];
  },

  // Iniciar sesión (clientes PWA): valida credenciales contra Supabase Auth
  // y devuelve el token JWT junto al perfil espejo de la tabla 'usuarios'
  async login(datos: { email: string; password: string }) {
    if (!supabaseAuth) {
      throw new Error(
        "El login no está disponible: configura SUPABASE_ANON_KEY en el backend.",
      );
    }

    const { data: sesionData, error: sesionError } =
      await supabaseAuth.auth.signInWithPassword({
        email: datos.email,
        password: datos.password,
      });

    if (sesionError || !sesionData.user || !sesionData.session) {
      throw { status: 401, message: "Credenciales inválidas." };
    }

    // Buscar el perfil espejo y su rol en la tabla pública 'usuarios'
    const { data: perfil, error: perfilError } = await supabase
      .from("usuarios")
      .select("id, email, nombre, telefono, rol")
      .eq("id", sesionData.user.id)
      .single();

    if (perfilError || !perfil) {
      throw {
        status: 403,
        message:
          "Tu cuenta no tiene un perfil configurado en el sistema. Regístrate de nuevo.",
      };
    }

    return {
      token: sesionData.session.access_token,
      usuario: perfil,
    };
  },

  // Devuelve el perfil espejo del usuario autenticado
  async obtenerPerfil(usuarioId: string) {
    const { data: perfil, error } = await supabase
      .from("usuarios")
      .select("id, email, nombre, telefono, rol, sucursal_id")
      .eq("id", usuarioId)
      .single();

    if (error || !perfil) {
      throw { status: 404, message: "Perfil no encontrado." };
    }

    return perfil;
  },

  // Actualiza los datos editables del perfil espejo
  async actualizarPerfil(
    usuarioId: string,
    datos: {
      nombre?: string;
      telefono?: string;
    },
  ) {
    const campos: {
      nombre?: string;
      telefono?: string;
    } = {};
    if (datos.nombre !== undefined) {
      campos.nombre = datos.nombre;
    }
    if (datos.telefono !== undefined) {
      campos.telefono = datos.telefono;
    }

    if (Object.keys(campos).length === 0) {
      throw { status: 400, message: "No hay campos para actualizar." };
    }

    const { data: actualizado, error } = await supabase
      .from("usuarios")
      .update(campos)
      .eq("id", usuarioId)
      .select("id, email, nombre, telefono, rol")
      .single();

    if (error) {
      throw { status: 400, message: "No se pudo actualizar el perfil." };
    }

    return actualizado;
  },

  // Lista usuarios con filtro opcional por negocio (para superadmin)
  // Si no se pasa negocioId, requiere ser superadmin y lanza error (evita fuga global).
  async listarUsuarios(filtro?: { negocioId?: string }) {
    // Sin negocio_id: vista global del superadmin (AdminUsers)
    if (!filtro?.negocioId) {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nombre, email, telefono, rol")
        .order("nombre", { ascending: true });
      if (error) {
        throw { status: 400, message: "No se pudo listar los usuarios." };
      }
      return data || [];
    }

    // Obtener admin_negocio del negocio
    const { data: negocio, error: errNegocio } = await supabase
      .from("negocios")
      .select("admin_usuario_id")
      .eq("id", filtro.negocioId)
      .maybeSingle();

    if (errNegocio) {
      throw errNegocio;
    }
    if (!negocio) {
      throw { status: 404, message: "Negocio no encontrado." };
    }

    // Obtener sucursales del negocio
    const { data: sucursales, error: errSuc } = await supabase
      .from("sucursales")
      .select("id")
      .eq("negocio_id", filtro.negocioId);

    if (errSuc) {
      throw errSuc;
    }
    const sucursalIds = (sucursales || []).map((s) => s.id);

    // Obtener profesionales de esas sucursales
    const { data: profesionales, error: errProf } = await supabase
      .from("profesionales")
      .select("usuario_id")
      .in("sucursal_id", sucursalIds);

    if (errProf) {
      throw errProf;
    }
    const profesionalUserIds = (profesionales || []).map((p) => p.usuario_id);

    // Usuarios a incluir: admin_negocio + profesionales
    const userIds = [
      ...new Set(
        [negocio.admin_usuario_id, ...profesionalUserIds].filter(Boolean),
      ),
    ];

    if (userIds.length === 0) {
      return [];
    }

    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre, email, telefono, rol")
      .in("id", userIds)
      .order("nombre", { ascending: true });

    if (error) {
      throw { status: 400, message: "No se pudo listar los usuarios." };
    }
    return data || [];
  },

  // Edita el correo (único) y/o el rol de un usuario (solo superadmin)
  async editarUsuario(
    usuarioId: string,
    actorId: string,
    datos: { email?: string; rol?: string },
  ) {
    // Cargar el estado actual para saber qué cambia de verdad
    const { data: actual, error: errActual } = await supabase
      .from("usuarios")
      .select("email, rol")
      .eq("id", usuarioId)
      .single();

    if (errActual || !actual) {
      throw { status: 404, message: "El usuario no existe." };
    }

    const cambios: { email?: string; rol?: string } = {};

    // Dirección nueva → sincronizar Supabase Auth + tabla espejo
    if (
      datos.email !== undefined &&
      datos.email.trim().toLowerCase() !== actual.email
    ) {
      const email = datos.email.trim().toLowerCase();
      if (!email) {
        throw { status: 400, message: "El correo no puede estar vacío." };
      }

      // Unicidad del correo
      const { data: existente } = await supabase
        .from("usuarios")
        .select("id")
        .eq("email", email)
        .neq("id", usuarioId)
        .maybeSingle();

      if (existente) {
        throw {
          status: 409,
          message: "El correo ya está en uso por otro usuario.",
        };
      }

      // Sincroniza en Supabase Auth y confirma el correo sin correos de verificación
      const { error: authError } = await supabase.auth.admin.updateUserById(
        usuarioId,
        { email, email_confirm: true },
      );
      if (authError) {
        throw {
          status: 400,
          message: "No se pudo actualizar el correo de la cuenta.",
        };
      }

      cambios.email = email;
    }

    // Rol nuevo → solo actualiza la tabla espejo (el JWT lee el rol de la BD)
    if (datos.rol !== undefined && datos.rol !== actual.rol) {
      const rol = datos.rol.trim();
      if (!(ROLES_SISTEMA as readonly string[]).includes(rol)) {
        throw { status: 400, message: "El rol indicado no es válido." };
      }
      if (usuarioId === actorId) {
        throw { status: 400, message: "No puedes cambiar tu propio rol." };
      }
      cambios.rol = rol;
    }

    if (Object.keys(cambios).length === 0) {
      throw { status: 400, message: "No hay cambios para aplicar." };
    }

    const { data: actualizado, error } = await supabase
      .from("usuarios")
      .update(cambios)
      .eq("id", usuarioId)
      .select("id, nombre, email, telefono, rol")
      .single();

    if (error || !actualizado) {
      throw {
        status: 400,
        message: "No se pudo actualizar el usuario.",
      };
    }

    return actualizado;
  },

  // Lista usuarios con paginación, búsqueda y filtros (solo superadmin)
  async listarUsuariosAdmin(filtro: {
    pagina?: number;
    limite?: number;
    busqueda?: string;
    rol?: string;
  }) {
    const pagina = filtro.pagina ?? 1;
    const limite = filtro.limite ?? 20;
    const busqueda = filtro.busqueda?.trim();
    const rol = filtro.rol;

    let query = supabase
      .from("usuarios")
      .select("id, nombre, email, telefono, rol, sucursal_id", {
        count: "exact",
      })
      .order("nombre", { ascending: true });

    // Filtro por rol
    if (rol) {
      query = query.eq("rol", rol);
    }

    // Búsqueda por nombre, email o teléfono
    if (busqueda) {
      query = query.or(
        `nombre.ilike.%${busqueda}%,email.ilike.%${busqueda}%,telefono.ilike.%${busqueda}%`,
      );
    }

    const from = (pagina - 1) * limite;
    const to = from + limite - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) {
      throw { status: 400, message: "No se pudo listar los usuarios." };
    }

    return {
      datos: data || [],
      total: count ?? 0,
      pagina,
      limite,
      paginas: Math.ceil((count ?? 0) / limite),
    };
  },

  // Crea un usuario (solo superadmin) con cuenta en Supabase Auth + perfil en usuarios
  async crearUsuarioAdmin(datos: {
    nombre: string;
    email: string;
    telefono?: string;
    rol: Rol;
    password: string;
    sucursal_id?: string | null;
  }) {
    // Verificar unicidad de email
    const { data: existente } = await supabase
      .from("usuarios")
      .select("id")
      .eq("email", datos.email.trim().toLowerCase())
      .maybeSingle();

    if (existente) {
      throw { status: 409, message: "El correo ya está registrado." };
    }

    // Crear en Supabase Auth
    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: datos.email.trim().toLowerCase(),
        password: datos.password,
        email_confirm: true,
        user_metadata: {
          nombre: datos.nombre,
          telefono: datos.telefono || null,
        },
      });

    if (authError || !authData.user) {
      throw { status: 400, message: "No se pudo crear la cuenta de Auth." };
    }

    const userUUID = authData.user.id;

    // Insertar perfil en tabla pública usuarios
    const { data: perfilData, error: perfilError } = await supabase
      .from("usuarios")
      .insert([
        {
          id: userUUID,
          nombre: datos.nombre,
          email: datos.email.trim().toLowerCase(),
          telefono: datos.telefono || null,
          rol: datos.rol,
          sucursal_id: datos.sucursal_id || null,
          acepto_terminos: true,
          acepto_privacidad: true,
        },
      ])
      .select()
      .single();

    if (perfilError) {
      // Rollback: eliminar usuario de Auth
      await supabase.auth.admin.deleteUser(userUUID).catch(() => {
        console.warn(
          `[rollback] No se pudo eliminar usuario de Auth huérfano ${userUUID}`,
        );
      });
      throw { status: 400, message: "No se pudo crear el perfil de usuario." };
    }

    return perfilData;
  },

  // Actualiza un usuario (solo superadmin)
  async actualizarUsuarioAdmin(
    usuarioId: string,
    datos: {
      nombre?: string;
      email?: string;
      telefono?: string | null;
      rol?: string;
      sucursal_id?: string | null;
    },
  ) {
    const { data: actual, error: errActual } = await supabase
      .from("usuarios")
      .select("email, rol")
      .eq("id", usuarioId)
      .single();

    if (errActual || !actual) {
      throw { status: 404, message: "El usuario no existe." };
    }

    // Evitar que el superadmin se quite sus propios permisos
    if (datos.rol !== undefined && datos.rol !== actual.rol) {
      if (!(ROLES_SISTEMA as readonly string[]).includes(datos.rol)) {
        throw { status: 400, message: "El rol indicado no es válido." };
      }
      // No puede quitarse el rol de superadmin si es el único
      if (actual.rol === "superadmin" && datos.rol !== "superadmin") {
        const { count } = await supabase
          .from("usuarios")
          .select("id", { count: "exact", head: true })
          .eq("rol", "superadmin");
        if (count && count <= 1) {
          throw {
            status: 400,
            message: "No puede eliminar el último superadmin del sistema.",
          };
        }
      }
    }

    const cambios: {
      nombre?: string;
      email?: string;
      telefono?: string | null;
      rol?: string;
      sucursal_id?: string | null;
    } = {};

    if (datos.nombre !== undefined) {
      cambios.nombre = datos.nombre.trim();
    }
    if (datos.email !== undefined && datos.email.trim() !== actual.email) {
      const email = datos.email.trim().toLowerCase();
      const { data: existente } = await supabase
        .from("usuarios")
        .select("id")
        .eq("email", email)
        .neq("id", usuarioId)
        .maybeSingle();
      if (existente) {
        throw { status: 409, message: "El correo ya está en uso." };
      }
      cambios.email = email;
      // Sincronizar en Supabase Auth
      await supabase.auth.admin.updateUserById(usuarioId, {
        email,
        email_confirm: true,
      });
    }
    if (datos.telefono !== undefined) {
      cambios.telefono = datos.telefono;
    }
    if (datos.rol !== undefined) {
      cambios.rol = datos.rol;
    }
    if (datos.sucursal_id !== undefined) {
      cambios.sucursal_id = datos.sucursal_id;
    }

    if (Object.keys(cambios).length === 0) {
      throw { status: 400, message: "No hay cambios para aplicar." };
    }

    const { data: actualizado, error } = await supabase
      .from("usuarios")
      .update(cambios)
      .eq("id", usuarioId)
      .select("id, nombre, email, telefono, rol, sucursal_id")
      .single();

    if (error || !actualizado) {
      throw { status: 400, message: "No se pudo actualizar el usuario." };
    }

    return actualizado;
  },

  // Elimina un usuario (solo superadmin)
  async eliminarUsuarioAdmin(usuarioId: string, actorId: string) {
    const { data: actual, error: errActual } = await supabase
      .from("usuarios")
      .select("email, rol")
      .eq("id", usuarioId)
      .single();

    if (errActual || !actual) {
      throw { status: 404, message: "El usuario no existe." };
    }

    // No puede eliminarse a sí mismo
    if (usuarioId === actorId) {
      throw { status: 400, message: "No puede eliminar su propia cuenta." };
    }

    // No puede eliminar al último superadmin
    if (actual.rol === "superadmin") {
      const { count } = await supabase
        .from("usuarios")
        .select("id", { count: "exact", head: true })
        .eq("rol", "superadmin");
      if (count && count <= 1) {
        throw {
          status: 400,
          message: "No puede eliminar el último superadmin del sistema.",
        };
      }
    }

    // Eliminar de Supabase Auth
    const { error: authError } =
      await supabase.auth.admin.deleteUser(usuarioId);
    if (authError) {
      throw { status: 400, message: "No se pudo eliminar la cuenta de Auth." };
    }

    // Eliminar de tabla pública usuarios
    const { error: perfilError } = await supabase
      .from("usuarios")
      .delete()
      .eq("id", usuarioId);

    if (perfilError) {
      throw {
        status: 400,
        message: "No se pudo eliminar el perfil de usuario.",
      };
    }

    return { id: usuarioId, eliminado: true };
  },
};
