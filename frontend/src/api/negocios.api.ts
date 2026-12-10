import { apiClient } from "./api.client";
import type {
  ServicioDTO,
  ProfesionalDTO,
  SucursalDTO,
  SucursalPublicaDTO,
  SeederResponseDTO,
  OnboardingNegocioInput,
  OnboardingNegocioResultado,
  MiNegocioDTO,
  NegocioAdminDTO,
  NegociosListResponse,
  SucursalAdminDTO,
  CrearNegocioInputDTO,
  ActualizarNegocioInputDTO,
  CrearSucursalInputDTO,
  ActualizarSucursalInputDTO,
  SolicitudNegocioDTO,
  CrearSolicitudNegocioInputDTO,
  UsuarioAdminDTO,
  CrearUsuarioAdminInputDTO,
  ListarUsuariosAdminResponse,
  ActualizarUsuarioAdminInputDTO,
  Rol,
} from "./dto";
import { ApiError } from "./dto";

// Trae los servicios disponibles de una sucursal específica
export const obtenerServicios = async (
  sucursalId: string,
): Promise<ServicioDTO[]> => {
  const { data } = await apiClient.get<ServicioDTO[]>(
    `/sucursales/${sucursalId}/servicios`,
  );
  return data;
};

// Trae el personal (profesionales) de una sucursal
export const obtenerProfesionales = async (
  sucursalId: string,
): Promise<ProfesionalDTO[]> => {
  const { data } = await apiClient.get<ProfesionalDTO[]>(
    `/sucursales/${sucursalId}/profesionales`,
  );
  return data;
};

// Lista todas las sucursales (catálogo público)
export const obtenerSucursales = async (): Promise<SucursalDTO[]> => {
  const { data } = await apiClient.get<SucursalDTO[]>("/sucursales");
  return data;
};

// Sucursal del usuario autenticado (admin: la de su negocio; cliente: la primera)
export const obtenerMiSucursal = async (): Promise<SucursalDTO> => {
  const { data } = await apiClient.get<SucursalDTO>("/sucursales/mi-sucursal");
  return data;
};

// Crea un servicio en la sucursal activa
export const crearServicio = async (
  sucursalId: string,
  svc: Omit<ServicioDTO, "id">,
): Promise<ServicioDTO> => {
  const { data } = await apiClient.post<ServicioDTO>("/servicios", {
    ...svc,
    sucursal_id: sucursalId,
  });
  return data;
};

// Actualiza los campos editables de un servicio (incluye Activo/Pausado)
export const actualizarServicio = async (
  id: string,
  campos: Partial<Omit<ServicioDTO, "id">>,
): Promise<ServicioDTO> => {
  const { data } = await apiClient.put<ServicioDTO>(`/servicios/${id}`, campos);
  return data;
};

// Elimina un servicio (409 si tiene turnos asociados)
export const eliminarServicio = async (id: string): Promise<void> => {
  await apiClient.delete(`/servicios/${id}`);
};

// Disparador de emergencia para poblar la base de datos en plena exposición
export const ejecutarSeederDev = async (): Promise<SeederResponseDTO> => {
  const { data } = await apiClient.post<SeederResponseDTO>("/seed");
  return data;
};

// --- Onboarding ---

// Crea el negocio + sucursal inicial y vincula al admin autenticado
export const crearNegocioOnboarding = async (
  input: OnboardingNegocioInput,
): Promise<OnboardingNegocioResultado> => {
  const { data } = await apiClient.post<OnboardingNegocioResultado>(
    "/onboarding/negocio",
    input,
  );
  return data;
};

// Consulta si el admin autenticado ya tiene negocio configurado
export const obtenerMiNegocio = async (): Promise<MiNegocioDTO | null> => {
  try {
    const { data } = await apiClient.get<MiNegocioDTO>(
      "/onboarding/mi-negocio",
    );
    return data;
  } catch (error) {
    // 404 = no tiene negocio (requiere onboarding)
    if (error instanceof ApiError && error.estado === 404) {
      return null;
    }
    throw error;
  }
};

// Lista usuarios de un negocio (superadmin o admin_negocio del negocio)
export const listarUsuariosNegocio = async (
  negocioId: string,
): Promise<
  Array<{ id: string; nombre: string; email: string; rol: string }>
> => {
  const { data } = await apiClient.get<
    Array<{ id: string; nombre: string; email: string; rol: string }>
  >(`/negocios/${negocioId}/usuarios`);
  return data;
};

// --- CRUD superadmin ---

// Lista todos los negocios con sus sucursales (superadmin ve todos, admin_negocio ve el suyo)
// Soporta paginación: ?page=&limit=
export const listarNegocios = async (
  pagina?: number,
  limite?: number,
): Promise<NegociosListResponse> => {
  const { data } = await apiClient.get<NegociosListResponse>("/negocios", {
    params: { page: pagina, limite },
  });
  return data;
};

// Lista negocios activos para catálogo público (cliente)
// Soporta paginación y búsqueda: ?page=&limit=&busqueda=
export const listarNegociosPublicoApi = async (
  pagina?: number,
  limite?: number,
  busqueda?: string,
): Promise<NegociosListResponse> => {
  const { data } = await apiClient.get<NegociosListResponse>(
    "/negocios/public",
    {
      params: { pagina, limite, busqueda },
    },
  );
  return data;
};

// Lista sucursales activas de un negocio específico (público)
export const listarSucursalesPublicoApi = async (
  negocioId: string,
): Promise<SucursalPublicaDTO[]> => {
  const { data } = await apiClient.get<SucursalPublicaDTO[]>(
    `/negocios/public/${negocioId}/sucursales`,
  );
  return data;
};

// Crea un negocio nuevo (solo superadmin) — requiere asociar un responsable
export const crearNegocio = async (
  input: CrearNegocioInputDTO,
): Promise<NegocioAdminDTO> => {
  const { data } = await apiClient.post<NegocioAdminDTO>("/negocios", input);
  return data;
};

// Obtiene un negocio por su id (para editar perfil del comercio)
export const obtenerNegocioPorId = async (
  id: string,
): Promise<NegocioAdminDTO> => {
  const { data } = await apiClient.get<NegocioAdminDTO>(`/negocios/${id}`);
  return data;
};

// Actualiza nombre/slug de un negocio (solo superadmin)
export const actualizarNegocio = async (
  id: string,
  input: ActualizarNegocioInputDTO,
): Promise<NegocioAdminDTO> => {
  const { data } = await apiClient.put<NegocioAdminDTO>(
    `/negocios/${id}`,
    input,
  );
  return data;
};

// Cambia el estado activo/inactivo de un negocio (solo superadmin)
export const cambiarEstadoNegocio = async (
  id: string,
  activo: boolean,
): Promise<NegocioAdminDTO> => {
  const { data } = await apiClient.patch<NegocioAdminDTO>(
    `/negocios/${id}/estado`,
    { activo },
  );
  return data;
};

// Elimina (soft delete) un negocio y sus sucursales (solo superadmin)
// Si permanente=true, elimina definitivamente de la base de datos
export const eliminarNegocio = async (
  id: string,
  permanente = false,
): Promise<void> => {
  await apiClient.delete(`/negocios/${id}`, {
    params: { permanente: permanente ? "true" : undefined },
  });
};

// Crea una sucursal en un negocio (solo superadmin)
export const crearSucursal = async (
  input: CrearSucursalInputDTO,
): Promise<SucursalAdminDTO> => {
  const { data } = await apiClient.post<SucursalAdminDTO>("/sucursales", input);
  return data;
};

// Actualiza una sucursal (solo superadmin)
export const actualizarSucursal = async (
  id: string,
  input: ActualizarSucursalInputDTO,
): Promise<SucursalAdminDTO> => {
  const { data } = await apiClient.put<SucursalAdminDTO>(
    `/sucursales/${id}`,
    input,
  );
  return data;
};

// Elimina (soft delete) una sucursal (solo superadmin)
export const eliminarSucursal = async (id: string): Promise<void> => {
  await apiClient.delete(`/sucursales/${id}`);
};

// --- Solicitudes de negocio ---

// Crear una solicitud de negocio (usuario autenticado)
export const crearSolicitudNegocio = async (
  input: CrearSolicitudNegocioInputDTO,
): Promise<SolicitudNegocioDTO> => {
  const { data } = await apiClient.post<SolicitudNegocioDTO>(
    "/solicitudes-negocio",
    input,
  );
  return data;
};

// Listar todas las solicitudes (solo superadmin)
export const listarSolicitudesNegocio = async (): Promise<
  SolicitudNegocioDTO[]
> => {
  const { data } = await apiClient.get<SolicitudNegocioDTO[]>(
    "/solicitudes-negocio",
  );
  return data;
};

// Aprobar una solicitud (solo superadmin)
export const aprobarSolicitudNegocio = async (
  id: string,
): Promise<{
  negocio: { id: string; nombre: string; slug: string };
  sucursal: { id: string; nombre: string };
}> => {
  const { data } = await apiClient.patch(`/solicitudes-negocio/${id}/aprobar`);
  return data;
};

// Rechazar una solicitud (solo superadmin)
export const rechazarSolicitudNegocio = async (
  id: string,
  motivo_rechazo?: string,
): Promise<{ id: string; estado: string }> => {
  const { data } = await apiClient.patch(
    `/solicitudes-negocio/${id}/rechazar`,
    {
      estado: "rechazada",
      motivo_rechazo,
    },
  );
  return data;
};

// --- Gestión de usuarios para superadmin ---

// Listar usuarios con paginación, búsqueda y filtros (solo superadmin)
export const listarUsuariosAdmin = async (
  pagina?: number,
  limite?: number,
  busqueda?: string,
  rol?: Rol,
): Promise<ListarUsuariosAdminResponse> => {
  const params: Record<string, string | number | undefined> = {
    pagina,
    limite,
  };
  if (busqueda) {
    params.busqueda = busqueda;
  }
  if (rol) {
    params.rol = rol;
  }
  const { data } = await apiClient.get<ListarUsuariosAdminResponse>(
    "/usuarios/admin",
    { params },
  );
  return data;
};

// Crear usuario (solo superadmin)
export const crearUsuarioAdmin = async (
  input: CrearUsuarioAdminInputDTO,
): Promise<UsuarioAdminDTO> => {
  const { data } = await apiClient.post<UsuarioAdminDTO>(
    "/usuarios/admin",
    input,
  );
  return data;
};

// Actualizar usuario (solo superadmin)
export const actualizarUsuarioAdmin = async (
  id: string,
  input: ActualizarUsuarioAdminInputDTO,
): Promise<UsuarioAdminDTO> => {
  const { data } = await apiClient.put<UsuarioAdminDTO>(
    `/usuarios/admin/${id}`,
    input,
  );
  return data;
};

// Eliminar usuario (solo superadmin)
export const eliminarUsuarioAdmin = async (
  id: string,
): Promise<{ id: string; eliminado: boolean }> => {
  const { data } = await apiClient.delete<{ id: string; eliminado: boolean }>(
    `/usuarios/admin/${id}`,
  );
  return data;
};
