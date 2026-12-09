import { AxiosError } from "axios";
import type { EstadoServicio, EstadoTurno, Rol } from "../types/enums";

export type { Rol };

// ============================================================
// Errores HTTP humanizados (design.md §7 / regla #9 del AGENTS raíz)
// El interceptor de api.client.ts normaliza todo error a ApiError:
// nunca se expone un mensaje técnico a la UI.
// ============================================================

export class ApiError extends Error {
  readonly estado: number | undefined;

  constructor(mensaje: string, estado?: number) {
    super(mensaje);
    this.name = "ApiError";
    this.estado = estado;
  }
}

const MENSAJES_HTTP: Record<number, string> = {
  400: "Verificá los datos ingresados e intentá de nuevo.",
  401: "Tu sesión ha expirado. Por favor, iniciá sesión nuevamente.",
  403: "No tenés permisos para realizar esta acción.",
  404: "No encontramos lo que buscabas. Puede que haya sido eliminado o movido.",
  409: "Hay un conflicto con los datos enviados. Revisá la información e intentá de nuevo.",
  422: "Verificá los datos ingresados e intentá de nuevo.",
  429: "Estás haciendo demasiadas solicitudes. Esperá unos segundos e intentá de nuevo.",
  500: "Ocurrió un error en el servidor. Intentá de nuevo en unos minutos.",
  502: "El servidor respondió de forma incorrecta. Intentá de nuevo en unos minutos.",
  503: "El servicio no está disponible en este momento. Intentá más tarde.",
  504: "El servidor tardó demasiado en responder. Intentá de nuevo en unos minutos.",
};

export const MENSAJE_CONEXION =
  "No pudimos conectarnos con el servidor. Comprobá tu conexión e intentá de nuevo.";

export const mensajePorEstado = (estado?: number): string =>
  (estado && MENSAJES_HTTP[estado]) || MENSAJE_CONEXION;

// Devuelve una versión legible de cualquier error: ApiError normalizado por
// el interceptor, AxiosError "crudo" (defensivo) o Error local del mock.
export function mensajeDeError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof AxiosError) {
    const cuerpo = error.response?.data as { error?: unknown } | undefined;
    if (typeof cuerpo?.error === "string" && cuerpo.error.trim()) {
      return cuerpo.error;
    }
    return mensajePorEstado(error.response?.status);
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

// Errores que un formulario/banner debe mostrar inline (validación/negocio).
// Los demás (5xx, red, 401/429) ya se notifican de forma global vía toast.
export function esErrorInline(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  return (
    error.estado !== undefined &&
    error.estado < 500 &&
    error.estado !== 401 &&
    error.estado !== 429
  );
}

export interface ServicioDTO {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  duracion_minutos: number;
  estado?: EstadoServicio;
  sucursal_id?: string;
  imagenes?: string[];
}

export interface ProfesionalDTO {
  id: string;
  especialidad: string;
  sucursal_id?: string;
  usuarios: {
    id: string;
    nombre: string;
    email: string;
  };
}

// Sucursal con nombre del negocio embebido (catálogo público / resolución de sede)
export interface SucursalDTO {
  id: string;
  negocio_id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  negocios: { nombre: string } | null;
}

// Turno con datos de cliente/servicio/profesional embebidos (panel admin)
export interface TurnoAdminDTO {
  id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: EstadoTurno;
  created_at: string;
  motivo_cancelacion?: string | null;
  cancelado_por?: string | null;
  clientes: {
    id: string;
    nombre: string;
    telefono: string | null;
  } | null;
  servicios: {
    nombre: string;
    precio: number;
    duracion_minutos: number;
  } | null;
  profesionales: {
    id: string;
    especialidad: string;
    sucursal_id: string;
    usuarios: { nombre: string };
  } | null;
}

// Evento de la actividad reciente (compatible con ActivityLog de la UI)
export interface ActivityLogDTO {
  id: string;
  timeSpan: string;
  icon: string;
  iconColor: string;
  title: string;
  detail: string;
}

export interface BloqueOcupadoDTO {
  hora_inicio: string;
  hora_fin: string;
}

export interface DisponibilidadDTO {
  fecha: string;
  jornadaLaboral: { inicio: string; fin: string };
  bloquesOcupados: BloqueOcupadoDTO[];
}

// Ausencia de un profesional (día completo si hora_inicio/fin son null)
export interface AusenciaDTO {
  id: string;
  profesional_id: string;
  fecha: string;
  hora_inicio: string | null;
  hora_fin: string | null;
  motivo: string;
  created_at: string;
}

// Payload para registrar una ausencia (fecha_hasta habilita vacaciones por rango)
export interface CrearAusenciaDTO {
  fecha: string;
  fecha_hasta?: string;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  motivo?: string;
}

export interface ReservarTurnoInputDTO {
  cliente_id: string;
  profesional_id: string;
  servicio_id: string;
  fecha: string;
  hora_inicio: string;
  // Consentimiento RGPD: el backend lo exige true (400 en caso contrario).
  acepto_condiciones?: boolean;
}

export interface MisTurnoDTO {
  id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  estado: EstadoTurno;
  created_at: string;
  motivo_cancelacion?: string | null;
  cancelado_por?: string | null;
  servicios: {
    nombre: string;
    precio: number;
    duracion_minutos: number;
  } | null;
  profesionales: {
    id: string;
    especialidad: string;
    usuarios: { nombre: string };
  } | null;
}

export interface UsuarioSesionDTO {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
  telefono?: string | null;
  sucursal_id?: string | null;
  imagen_perfil?: string | null;
}

// Usuario para el panel de gestión (superadmin)
export interface UsuarioAdminDTO {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  telefono?: string | null;
  sucursal_id?: string | null;
  imagen_perfil?: string | null;
}

export interface EditarUsuarioInputDTO {
  email?: string;
  rol?: Rol;
}

// Crear usuario (solo superadmin)
export interface CrearUsuarioAdminInputDTO {
  nombre: string;
  email: string;
  telefono?: string;
  rol: Rol;
  password: string;
  sucursal_id?: string | null;
  imagen_perfil?: string | null;
}

// Respuesta paginada de listado de usuarios (solo superadmin)
export interface ListarUsuariosAdminResponse {
  datos: UsuarioAdminDTO[];
  total: number;
  pagina: number;
  limite: number;
  paginas: number;
}

// Actualizar usuario (solo superadmin)
export interface ActualizarUsuarioAdminInputDTO {
  nombre?: string;
  email?: string;
  telefono?: string;
  rol?: Rol;
  sucursal_id?: string | null;
  imagen_perfil?: string | null;
}

export interface SesionDTO {
  token: string;
  usuario: UsuarioSesionDTO;
}

export interface LoginUsuarioInput {
  email: string;
  password: string;
}

export interface RegistrarUsuarioInput {
  email: string;
  password: string;
  nombre: string;
  telefono?: string;
  rol?: Rol;
  // Honeypot anti-spam: campo oculto que los bots rellenan. El backend lo ignora.
  web?: string;
  // Consentimiento RGPD: el backend los exige true (400 en caso contrario).
  acepto_terminos?: boolean;
  acepto_privacidad?: boolean;
}

export interface SeederResponseDTO {
  mensaje: string;
  negocioId: string;
  sucursalId: string;
  serviciosInsertados: number;
}

// Onboarding
export interface OnboardingNegocioInput {
  nombre: string;
  slug: string;
  sucursal: {
    nombre: string;
    direccion: string;
    telefono: string;
  };
}

export interface OnboardingNegocioResultado {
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

export interface MiNegocioDTO {
  id: string;
  nombre: string;
  slug: string;
  categoria: string | null;
  admin_usuario_id: string;
  logo_url?: string | null;
  sucursales: Array<{
    id: string;
    nombre: string;
    direccion: string;
    telefono: string;
  }>;
}

// Sucursal dentro de un negocio del panel superadmin
export interface SucursalAdminDTO {
  id: string;
  negocio_id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  activo: boolean;
}

// Negocio con sus sucursales (GET /negocios, solo superadmin)
export interface NegocioAdminDTO {
  id: string;
  nombre: string;
  slug: string;
  categoria: string | null;
  activo: boolean;
  admin_usuario_id: string | null;
  logo_url?: string | null;
  sucursales: SucursalAdminDTO[];
}

// Respuesta paginada de listado de negocios (GET /negocios?page=&limit=)
export interface NegociosListResponse {
  datos: NegocioAdminDTO[];
  total: number;
  pagina: number;
  limite: number;
  paginas: number;
}

// Negocio público (catálogo cliente - sin datos sensibles)
export interface NegocioPublicoDTO {
  id: string;
  nombre: string;
  slug: string;
  categoria: string | null;
  activo: boolean;
  logo_url?: string | null;
  sucursales: SucursalPublicaDTO[];
}

// Sucursal pública (catálogo cliente)
export interface SucursalPublicaDTO {
  id: string;
  negocio_id: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  activo: boolean;
}

export interface CrearNegocioInputDTO {
  nombre: string;
  slug: string;
  categoria?: string;
  // Asociación obligatoria de responsable
  admin_email?: string;
  admin_usuario_id?: string;
  crear_responsable?: boolean;
  responsable_nombre?: string;
  responsable_email?: string;
  responsable_telefono?: string;
  responsable_password?: string;
  logo_url?: string | null;
}

export interface CambiarEstadoNegocioInputDTO {
  activo: boolean;
}

export interface ActualizarNegocioInputDTO {
  nombre?: string;
  slug?: string;
  categoria?: string;
}

export interface CrearSucursalInputDTO {
  negocio_id: string;
  nombre: string;
  direccion: string;
  telefono: string;
}

export interface ActualizarSucursalInputDTO {
  nombre?: string;
  direccion?: string;
  telefono?: string;
  activo?: boolean;
}

// --- Solicitudes de negocio ---

export interface SolicitudNegocioDTO {
  id: string;
  usuario_id: string;
  nombre_negocio: string;
  slug_sugerido: string;
  categoria: string | null;
  telefono: string | null;
  direccion_sede: string | null;
  descripcion: string | null;
  estado: "pendiente" | "aprobada" | "rechazada";
  motivo_rechazo: string | null;
  created_at: string;
  updated_at: string;
  usuarios?: {
    id: string;
    nombre: string;
    email: string;
    telefono: string | null;
    rol: string;
  } | null;
}

export interface CrearSolicitudNegocioInputDTO {
  nombre_negocio: string;
  slug_sugerido: string;
  categoria?: string;
  telefono?: string;
  direccion_sede?: string;
  descripcion?: string;
}

export interface ActualizarEstadoSolicitudInputDTO {
  estado: "aprobada" | "rechazada";
  motivo_rechazo?: string;
}
