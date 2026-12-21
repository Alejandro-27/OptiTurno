import { supabase } from "../config/database";
import { CLAVES, invalidar } from "../config/cache";

export interface OnboardingInput {
  nombre: string;
  slug: string;
  sucursal: {
    nombre: string;
    direccion: string;
    telefono: string;
  };
}

export interface OnboardingResultado {
  negocio: {
    id: string;
    nombre: string;
    slug: string;
  };
  sucursal: {
    id: string;
    nombre: string;
    direccion: string;
    telefono: string;
  };
}

/**
 * Crea el negocio y su sucursal principal, y vincula al usuario autenticado
 * como dueño (admin_negocio).
 * Un admin_negocio solo puede tener un negocio; un superadmin puede crear
 * cuantos necesite.
 */
export const crearNegocioOnboardingService = async (
  usuarioId: string,
  input: OnboardingInput,
  rol?: string,
): Promise<OnboardingResultado> => {
  if (rol !== "superadmin") {
    const { data: existente } = await supabase
      .from("negocios")
      .select("id")
      .eq("admin_usuario_id", usuarioId)
      .maybeSingle();

    if (existente) {
      throw {
        status: 409,
        message:
          "Ya tienes un negocio creado. Contacta a soporte para cambios.",
      };
    }
  }

  // Crear negocio
  const { data: negocio, error: errNegocio } = await supabase
    .from("negocios")
    .insert([
      {
        nombre: input.nombre,
        slug: input.slug,
        admin_usuario_id: usuarioId,
      },
    ])
    .select()
    .single();

  if (errNegocio) {
    if (errNegocio.code === "23505") {
      throw {
        status: 409,
        message: "El slug ya está en uso. Elige otro.",
      };
    }
    throw { status: 400, message: "No se pudo crear el negocio." };
  }

  // Crear sucursal principal
  const { data: sucursal, error: errSucursal } = await supabase
    .from("sucursales")
    .insert([
      {
        negocio_id: negocio.id,
        nombre: input.sucursal.nombre,
        direccion: input.sucursal.direccion,
        telefono: input.sucursal.telefono,
      },
    ])
    .select()
    .single();

  if (errSucursal) {
    // Rollback negocio si falla la sucursal
    await supabase.from("negocios").delete().eq("id", negocio.id);
    throw { status: 400, message: "No se pudo crear la sucursal." };
  }

  // Invalidar cachés de catálogos públicos
  await invalidar(
    CLAVES.negociosAdminGeneral,
    CLAVES.sucursales,
    CLAVES.sucursalDeUsuarioGeneral,
    CLAVES.sucursalPorId(sucursal.id),
  );

  return {
    negocio: {
      id: negocio.id,
      nombre: negocio.nombre,
      slug: negocio.slug,
    },
    sucursal: {
      id: sucursal.id,
      nombre: sucursal.nombre,
      direccion: sucursal.direccion,
      telefono: sucursal.telefono,
    },
  };
};

/**
 * Resuelve el negocio del usuario autenticado (admin_negocio).
 * Busca por admin_usuario_id directo O por sucursal asignada al usuario.
 * Devuelve null si no tiene negocio vinculado.
 */
export const obtenerMiNegocioService = async (usuarioId: string) => {
  // 1. Intento directo: el usuario es el admin_usuario_id del negocio
  const { data: dataDirecto, error: errorDirecto } = await supabase
    .from("negocios")
    .select(
      "id, nombre, slug, admin_usuario_id, logo_url, sucursales: sucursales (id, nombre, direccion, telefono)",
    )
    .eq("admin_usuario_id", usuarioId)
    .maybeSingle();

  if (errorDirecto) {
    throw errorDirecto;
  }
  if (dataDirecto) {
    return dataDirecto;
  }

  // 2. Intento por sucursal: el usuario tiene sucursal_id asignada, buscar el negocio de esa sucursal
  const { data: usuario, error: errorUsuario } = await supabase
    .from("usuarios")
    .select("sucursal_id")
    .eq("id", usuarioId)
    .maybeSingle();

  if (errorUsuario) {
    throw errorUsuario;
  }

  if (usuario?.sucursal_id) {
    const { data: dataSucursal, error: errorSucursal } = await supabase
      .from("negocios")
      .select(
        "id, nombre, slug, admin_usuario_id, logo_url, sucursales: sucursales (id, nombre, direccion, telefono)",
      )
      .eq("sucursales.id", usuario.sucursal_id)
      .maybeSingle();

    if (errorSucursal) {
      throw errorSucursal;
    }
    return dataSucursal;
  }

  return null;
};
