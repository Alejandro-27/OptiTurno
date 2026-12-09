import { useSyncExternalStore } from "react";
import type {
  Service,
  BookingEvent,
  ActivityLog,
  DayAvailability,
  Profesional,
} from "../types";
import type {
  MisTurnoDTO,
  SesionDTO,
  UsuarioSesionDTO,
  AusenciaDTO,
  CrearAusenciaDTO,
  UsuarioAdminDTO,
  EditarUsuarioInputDTO,
} from "../api/dto";
import type {
  ReservarTurnoInput,
  ReservarTurnoResultado,
} from "../data/repos/turnos";
import type {
  DatosCrearProfesional,
  DatosEditarProfesional,
} from "../data/repos/profesionales";
import type { RegistrarCuentaInput } from "../data/repos/auth";
import { repositorios } from "../data/index";
import { supabase } from "../config/supabase";

export interface AppState {
  inicializado: boolean;
  cargando: boolean;
  error: string | null;
  // Indica que la hidratación de sesión ha terminado (sesión válida o inválida).
  listo: boolean;
  errorSesion: string | null;
  servicios: Service[];
  turnos: BookingEvent[];
  logs: ActivityLog[];
  equipo: DayAvailability[];
  profesionales: Profesional[];
  // Para superadmin: array de todas las sucursales de sus negocios
  // Para admin_negocio: array con 1 elemento (su sucursal asignada)
  sucursalesIds: string[];
  // Sucursal actualmente seleccionada en el panel (selector en header para superadmin)
  sucursalActivaId: string | null;
  sesion: SesionDTO | null;
  misTurnos: MisTurnoDTO[];
  misTurnosCargando: boolean;
  ausencias: AusenciaDTO[];
  usuarios: UsuarioAdminDTO[];
  // Indica si el admin_negocio autenticado ya tiene negocio configurado
  tieneNegocio: boolean | null;
  // Nombre del comercio o sucursal activa
  nombreNegocio: string | null;
}

const estadoInicial: AppState = {
  inicializado: false,
  cargando: true,
  error: null,
  listo: false,
  errorSesion: null,
  servicios: [],
  turnos: [],
  logs: [],
  equipo: [],
  profesionales: [],
  sucursalesIds: [],
  sucursalActivaId: null,
  sesion: null,
  misTurnos: [],
  misTurnosCargando: false,
  ausencias: [],
  usuarios: [],
  tieneNegocio: null,
  nombreNegocio: null,
};

let estado: AppState = estadoInicial;
const listeners = new Set<() => void>();

function setEstado(actualizador: (e: AppState) => AppState): void {
  estado = actualizador(estado);
  listeners.forEach((l) => l());
}

export function getEstado(): AppState {
  return estado;
}

export function useStore<T>(selector: (estado: AppState) => T): T {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => selector(estado),
  );
}

function logDeTurno(turno: BookingEvent, titulo: string): ActivityLog {
  return {
    id: `log-${turno.id}`,
    timeSpan: "Justo ahora",
    icon: "clock",
    iconColor: "text-indigo-400",
    title: titulo,
    detail: `${turno.clientName} - ${turno.serviceName}`,
  };
}

interface CargaEstricta<T> {
  datos: T;
  conError: boolean;
}

// Carga estricta: en modo API jamás cae a datos quemados. Si la consulta
// falla, devuelve un array vacío y marca el error para que la UI muestre
// estados vacíos reales en lugar de semillas de prueba (regla desacople mocks).
async function cargarEstricto<T>(
  origen: () => Promise<T>,
): Promise<CargaEstricta<T>> {
  try {
    return { datos: await origen(), conError: false };
  } catch {
    return { datos: [] as unknown as T, conError: true };
  }
}

const sinCarga = (): { datos: never[]; conError: boolean } => ({
  datos: [],
  conError: false,
});

// Profesional de la sucursal vinculado al usuario autenticado (si es empleado)
const resolverProfesionalPropio = (
  profesionales: Profesional[],
  sesion: SesionDTO | null,
): Profesional | null => {
  if (!sesion || sesion.usuario.rol !== "empleado") {
    return null;
  }
  return profesionales.find((p) => p.usuarioId === sesion.usuario.id) || null;
};

export async function iniciarApp(): Promise<void> {
  if (estado.listo) {
    return;
  }
  setEstado((e) => ({ ...e, cargando: true, listo: false }));

  // Si no hay sesión de OptiTurno persistida pero hay una sesión de Supabase
  // (después de un redirect de Google OAuth), sincronizarla con el backend.
  const sesionOptiTurno = await repositorios.auth.recuperarSesion();
  if (!sesionOptiTurno && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      try {
        await repositorios.auth.sincronizarGoogle(session.access_token);
      } catch {
        // Si falla la sincronización, limpiar la sesión de Supabase.
        await supabase.auth.signOut().catch(() => undefined);
      }
    }
  }

  // 1. Restaurar la sesión persistida (regla #1: siempre vía el repo de auth/session.ts)
  const sesion = await repositorios.auth.recuperarSesion();

  // 2. Validar la sesión contra el backend si existe en localStorage.
  //    Si el token expiró o el usuario fue eliminado, limpiamos la sesión.
  if (sesion) {
    try {
      const perfilValidado = await repositorios.auth.obtenerPerfil();
      // Reemplazamos la sesión con el perfil actualizado del backend.
      sesion.usuario = perfilValidado;
    } catch {
      // Sesión inválida/expirada: limpiar y continuar sin sesión.
      repositorios.auth.logout();
      setEstado((e) => ({
        ...e,
        sesion: null,
        errorSesion: "Tu sesión ha expirado. Inicia sesión nuevamente.",
      }));
    }
  }

  const esAdmin = Boolean(sesion && sesion.usuario.rol !== "cliente");

  // 2. Resolver sucursales según el rol:
  // - superadmin: todas las sucursales de sus negocios (para selector en header)
  // - admin_negocio: solo su sucursal asignada (desde usuario.sucursal_id)
  // - empleado: primera sucursal disponible (fallback)
  let sucursalesIds: string[] = [];
  let sucursalActivaId: string | null = null;
  let tieneNegocio: boolean | null = null;

  if (sesion) {
    if (sesion.usuario.rol === "superadmin") {
      // Superadmin: cargar todas las sucursales de sus negocios
      try {
        const sucursales = await repositorios.sucursales.listarSucursales();
        sucursalesIds = sucursales.map((s) => s.id);
        sucursalActivaId = sucursalesIds[0] || null;
      } catch {
        sucursalesIds = [];
        sucursalActivaId = null;
      }
      tieneNegocio = true;
    } else if (sesion.usuario.rol === "admin_negocio") {
      // Admin de sede: solo su sucursal asignada
      const miSucursalId = sesion.usuario.sucursal_id;
      if (miSucursalId) {
        sucursalesIds = [miSucursalId];
        sucursalActivaId = miSucursalId;
      }
      // Verificar si tiene negocio configurado (ya debería tener sucursal si pasó onboarding)
      try {
        const miNegocio = await repositorios.sucursales.obtenerMiNegocio();
        tieneNegocio = !!miNegocio;
      } catch {
        tieneNegocio = false;
      }
    } else if (sesion.usuario.rol === "empleado") {
      // Empleado: sucursal principal de su perfil
      const miSucursalId = sesion.usuario.sucursal_id;
      if (miSucursalId) {
        sucursalesIds = [miSucursalId];
        sucursalActivaId = miSucursalId;
      }
      tieneNegocio = true;
    }
  }

  // Fallback: si no hay sucursal activa, usar la primera del sistema.
  // El superadmin ya cargó todas sus sucursales vía listarSucursales(),
  // por lo que no necesita (ni debe) llamar a /api/sucursales/mi-sucursal,
  // que devuelve 404 para superadmin (no pertenece a una sola sucursal).
  let nombreNegocio: string | null = null;
  if (sesion?.usuario.rol !== "superadmin") {
    try {
      const sucursal = await repositorios.sucursales.obtenerSucursalActiva();
      if (sucursal) {
        if (!sucursalActivaId) {
          sucursalActivaId = sucursal.id;
        }
        if (!sucursalesIds.includes(sucursal.id)) {
          sucursalesIds = [sucursal.id, ...sucursalesIds];
        }
        nombreNegocio =
          (sucursal.negocios as { nombre?: string })?.nombre || sucursal.nombre;
      }
    } catch {
      // Si falla, continuar con null
    }
  }

  // 3. Catálogos base: siempre (servicios y profesionales de la sucursal activa)
  const [rServicios, rProfesionales] = await Promise.all([
    cargarEstricto(() =>
      repositorios.servicios.listarServicios(sucursalActivaId || undefined),
    ),
    cargarEstricto(() =>
      repositorios.profesionales.listarProfesionales(
        sucursalActivaId || undefined,
      ),
    ),
  ]);

  // 4. Datos del panel admin: solo se cargan para cuentas de comercio
  const rTurnos = esAdmin
    ? await cargarEstricto(() => repositorios.turnos.listarTurnos())
    : sinCarga();

  const rActividad = esAdmin
    ? await cargarEstricto(() => repositorios.actividad.listarActividad())
    : sinCarga();

  const propioEmpleado = resolverProfesionalPropio(
    rProfesionales.datos,
    sesion,
  );

  const rEquipo = esAdmin
    ? await cargarEstricto(() =>
        propioEmpleado
          ? repositorios.profesionales.obtenerHorarioSemanal(propioEmpleado.id)
          : repositorios.disponibilidad.listarDisponibilidad(),
      )
    : sinCarga();

  const rAusencias = esAdmin
    ? await cargarEstricto(() => repositorios.ausencias.listarAusencias())
    : sinCarga();

  const conError = esAdmin
    ? [
        rServicios,
        rProfesionales,
        rTurnos,
        rActividad,
        rEquipo,
        rAusencias,
      ].some((r) => r.conError)
    : [rServicios, rProfesionales].some((r) => r.conError);

  setEstado((e) => ({
    ...e,
    inicializado: true,
    listo: true,
    cargando: false,
    sucursalesIds,
    sucursalActivaId,
    tieneNegocio,
    nombreNegocio,
    servicios: rServicios.datos,
    profesionales: rProfesionales.datos,
    turnos: rTurnos.datos,
    logs: rActividad.datos,
    equipo: rEquipo.datos,
    sesion,
    ausencias: rAusencias.datos,
    error: conError
      ? "La API del backend no respondió. Revisá tu conexión e intentá de nuevo."
      : null,
  }));
}

// Recarga los datos del panel tras login/registro de un comercio.
// Re-resuelve las sucursales (puede cambiar) y refresca todo lo del admin.
export async function refrescarDatosAdmin(): Promise<void> {
  const sesion = getEstado().sesion;
  if (!sesion) {
    return;
  }

  if (sesion.usuario.rol === "superadmin") {
    try {
      const sucursales = await repositorios.sucursales.listarSucursales();
      const ids = sucursales.map((s) => s.id);
      setEstado((e) => ({
        ...e,
        sucursalesIds: ids,
        sucursalActivaId: ids[0] || null,
      }));
    } catch {
      // mantener estado actual
    }
  } else if (sesion.usuario.rol === "admin_negocio") {
    const miSucursalId = sesion.usuario.sucursal_id;
    if (miSucursalId) {
      setEstado((e) => ({
        ...e,
        sucursalesIds: [miSucursalId],
        sucursalActivaId: miSucursalId,
      }));
    }
  }

  // Obtener sucursal activa actual del estado
  const estadoActual = getEstado();
  const sucursalActivaIdActual = estadoActual.sucursalActivaId;

  // 3. Catálogos base: siempre (servicios y profesionales de la sucursal activa)
  const [rServicios, rProfesionales] = await Promise.all([
    cargarEstricto(() =>
      repositorios.servicios.listarServicios(
        sucursalActivaIdActual || undefined,
      ),
    ),
    cargarEstricto(() =>
      repositorios.profesionales.listarProfesionales(
        sucursalActivaIdActual || undefined,
      ),
    ),
  ]);

  const esAdmin = sesion.usuario.rol !== "cliente";
  let turnos = getEstado().turnos;
  let logs = getEstado().logs;
  let equipo = getEstado().equipo;
  let ausencias = getEstado().ausencias;

  if (esAdmin) {
    const propio = resolverProfesionalPropio(rProfesionales.datos, sesion);
    const [rTurnos, rAct, rDisp, rAus] = await Promise.all([
      cargarEstricto(() => repositorios.turnos.listarTurnos()),
      cargarEstricto(() => repositorios.actividad.listarActividad()),
      cargarEstricto(() =>
        propio
          ? repositorios.profesionales.obtenerHorarioSemanal(propio.id)
          : repositorios.disponibilidad.listarDisponibilidad(),
      ),
      cargarEstricto(() => repositorios.ausencias.listarAusencias()),
    ]);
    turnos = rTurnos.datos;
    logs = rAct.datos;
    equipo = rDisp.datos;
    ausencias = rAus.datos;
    ausencias = rAus.datos;
  }

  setEstado((e) => ({
    ...e,
    sucursalesIds: e.sucursalesIds,
    sucursalActivaId: sucursalActivaIdActual,
    servicios: rServicios.datos,
    profesionales: rProfesionales.datos,
    turnos,
    logs,
    equipo,
    ausencias,
  }));
}

export async function login(
  email: string,
  password: string,
): Promise<SesionDTO> {
  const sesion = await repositorios.auth.login(email, password);
  setEstado((e) => ({ ...e, sesion }));
  if (sesion.usuario.rol !== "cliente") {
    await refrescarDatosAdmin().catch(() => undefined);
  }
  return sesion;
}

export async function registrar(
  datos: RegistrarCuentaInput,
): Promise<SesionDTO> {
  const sesion = await repositorios.auth.registrar(datos);
  setEstado((e) => ({ ...e, sesion }));
  if (sesion.usuario.rol !== "cliente") {
    await refrescarDatosAdmin().catch(() => undefined);
  }
  return sesion;
}

export async function googleOAuth(): Promise<void> {
  await repositorios.auth.googleOAuth();
  // signInWithOAuth redirige al navegador. Si no redirige (modo prueba),
  // la sesión ya se configuró en el repo; leerla y setearla.
  const sesion = await repositorios.auth.recuperarSesion();
  if (sesion) {
    setEstado((e) => ({ ...e, sesion }));
    if (sesion.usuario.rol !== "cliente") {
      await refrescarDatosAdmin().catch(() => undefined);
    }
  }
}

export async function logout(): Promise<void> {
  await repositorios.auth.logout();
  setEstado((e) => ({ ...e, sesion: null, misTurnos: [] }));
}

// Turnos propios del cliente (GET /turnos/mios)
export async function cargarMisTurnos(): Promise<MisTurnoDTO[]> {
  setEstado((e) => ({ ...e, misTurnosCargando: true }));
  try {
    const turnos = await repositorios.turnos.listarMisTurnos(
      getEstado().sesion?.usuario.id || "",
    );
    setEstado((e) => ({ ...e, misTurnos: turnos, misTurnosCargando: false }));
    return turnos;
  } catch (err) {
    setEstado((e) => ({ ...e, misTurnosCargando: false }));
    throw err;
  }
}

// Cancelación de un turno propio del cliente
export async function cancelarTurnoCliente(
  id: string,
  motivo?: string,
): Promise<void> {
  const actualizado = await repositorios.turnos.cancelarTurnoCliente(
    id,
    motivo,
  );
  setEstado((e) => ({
    ...e,
    misTurnos: e.misTurnos.map((t) => (t.id === id ? actualizado : t)),
  }));
}

// Reagendamiento de un turno propio del cliente
// El backend marca el turno original como "reagendado" y crea uno nuevo con
// estado "confirmado" (el que devuelve la API). El store refleja ambos: el
// original pasa al historial y el nuevo queda activo con botones de acción.
export async function reagendarTurnoCliente(
  id: string,
  nuevaFecha: string,
  nuevaHoraInicio: string,
): Promise<MisTurnoDTO> {
  const nuevoTurno = await repositorios.turnos.reagendarTurnoCliente(
    id,
    nuevaFecha,
    nuevaHoraInicio,
  );
  setEstado((e) => ({
    ...e,
    misTurnos: [
      ...e.misTurnos.map((t) =>
        t.id === id ? { ...t, estado: "reagendado" as const } : t,
      ),
      nuevoTurno,
    ],
  }));
  return nuevoTurno;
}

// Actualización del perfil propio (nombre/teléfono/foto)
export async function actualizarPerfil(datos: {
  nombre?: string;
  telefono?: string;
  imagen_perfil?: string | null;
}): Promise<UsuarioSesionDTO> {
  const perfil = await repositorios.auth.actualizarPerfil(datos);
  setEstado((e) =>
    e.sesion
      ? {
          ...e,
          sesion: { ...e.sesion, usuario: { ...e.sesion.usuario, ...perfil } },
        }
      : e,
  );
  return perfil;
}

export async function guardarServicio(
  svc: Omit<Service, "id"> & { id?: string },
): Promise<Service> {
  const existe = svc.id && estado.servicios.some((s) => s.id === svc.id);
  if (existe) {
    const actualizado = await repositorios.servicios.actualizarServicio(
      svc as Service,
    );
    setEstado((e) => ({
      ...e,
      servicios: e.servicios.map((s) =>
        s.id === actualizado.id ? { ...actualizado } : s,
      ),
    }));
    return actualizado;
  }
  const creado = await repositorios.servicios.crearServicio(
    {
      ...svc,
      sucursalId: svc.sucursalId || getEstado().sucursalActivaId || undefined,
    },
    getEstado().sucursalActivaId || undefined,
  );
  setEstado((e) => ({
    ...e,
    servicios: [{ ...creado }, ...e.servicios],
  }));
  return creado;
}

export async function eliminarServicio(id: string): Promise<void> {
  await repositorios.servicios.eliminarServicio(id);
  setEstado((e) => ({
    ...e,
    servicios: e.servicios.filter((s) => s.id !== id),
  }));
}

export async function reservarTurno(
  input: ReservarTurnoInput,
): Promise<ReservarTurnoResultado> {
  const resultado = await repositorios.turnos.reservarTurno(input);
  setEstado((e) => ({
    ...e,
    turnos: [resultado.turno, ...e.turnos],
    logs: [logDeTurno(resultado.turno, "Nueva Cita"), ...e.logs].slice(0, 8),
  }));
  return resultado;
}

export async function cancelarTurno(
  id: string,
  motivo?: string,
): Promise<void> {
  await repositorios.turnos.cancelarTurno(id, motivo);
  await refrescarTurnos();
}

// El comercio cierra un turno (completado / no_asistio)
export async function actualizarEstadoTurno(
  id: string,
  estado: "completado" | "no_asistio",
): Promise<void> {
  await repositorios.turnos.cambiarEstadoTurno(id, estado);
  await refrescarTurnos();
}

// El comercio reagenda un turno a nueva fecha/hora
export async function reagendarTurnoAdmin(
  id: string,
  nuevaFecha: string,
  nuevaHoraInicio: string,
): Promise<void> {
  await repositorios.turnos.reagendarTurnoAdmin(
    id,
    nuevaFecha,
    nuevaHoraInicio,
  );
  await refrescarTurnos();
}

// Recarga en frío la lista de turnos del panel (mantiene consistency con el
// backend: reagendar marca el original como reagendado y crea un turno nuevo).
async function refrescarTurnos(): Promise<void> {
  try {
    const turnos = await repositorios.turnos.listarTurnos();
    setEstado((e) => ({ ...e, turnos }));
  } catch {
    setEstado((e) => ({ ...e }));
  }
}

// Refresco silencioso (sin parpadeo de skeletons) para la suscripción
// Realtime: se llama cuando la tabla turnos cambia en la base de datos.
export async function refrescarTurnosAdmin(): Promise<void> {
  try {
    const turnos = await repositorios.turnos.listarTurnos();
    setEstado((e) => ({ ...e, turnos }));
  } catch {
    // Sin sesión/admin rozado o red caída: se conserva el estado actual.
  }
}

// Refresco silencioso de los turnos del cliente para Reactivity Realtime:
// las cancelaciones/reagendamientos hechos desde el panel se reflejan al
// instante sin tocar el flag misTurnosCargando.
export async function refrescarMisTurnos(): Promise<void> {
  const usuarioId = getEstado().sesion?.usuario.id;
  if (!usuarioId) {
    return;
  }
  try {
    const turnos = await repositorios.turnos.listarMisTurnos(usuarioId);
    setEstado((e) => ({ ...e, misTurnos: turnos }));
  } catch {
    // Red caída: se conserva el estado actual.
  }
}

export async function guardarDisponibilidad(
  schedule: DayAvailability[],
): Promise<void> {
  const guardado =
    await repositorios.disponibilidad.guardarDisponibilidad(schedule);
  setEstado((e) => ({ ...e, equipo: guardado }));
}

export function agregarLog(log: ActivityLog): void {
  setEstado((e) => ({ ...e, logs: [log, ...e.logs].slice(0, 8) }));
}

export async function listarProfesionales(
  sucursalId?: string,
): Promise<Profesional[]> {
  const profesionales =
    await repositorios.profesionales.listarProfesionales(sucursalId);
  return profesionales;
}

// Alta de un profesional en la sucursal activa (pestaña Equipo)
export async function crearProfesional(
  datos: DatosCrearProfesional,
): Promise<Profesional> {
  const sucursalActivaId = getEstado().sucursalActivaId;
  if (!sucursalActivaId) {
    throw new Error(
      "Aún no hay una sucursal activa. Crea o selecciona una sucursal primero.",
    );
  }
  const creado = await repositorios.profesionales.crearProfesional(
    datos,
    sucursalActivaId,
  );
  setEstado((e) => ({
    ...e,
    profesionales: [...e.profesionales, creado],
  }));
  return creado;
}

// Actualización de un profesional existente (pestaña Equipo)
export async function editarProfesional(
  id: string,
  datos: DatosEditarProfesional,
): Promise<Profesional> {
  const actualizado = await repositorios.profesionales.editarProfesional(
    id,
    datos,
  );
  setEstado((e) => ({
    ...e,
    profesionales: e.profesionales.map((p) =>
      p.id === id ? { ...actualizado } : p,
    ),
  }));
  return actualizado;
}

// Eliminación de un profesional (pestaña Equipo)
export async function eliminarProfesional(id: string): Promise<void> {
  await repositorios.profesionales.eliminarProfesional(id);
  setEstado((e) => ({
    ...e,
    profesionales: e.profesionales.filter((p) => p.id !== id),
  }));
}

// Ausencias: consulta, alta y baja (panel empleado)
export async function cargarAusencias(): Promise<AusenciaDTO[]> {
  const ausencias = await repositorios.ausencias.listarAusencias();
  setEstado((e) => ({ ...e, ausencias }));
  return ausencias;
}

export async function crearAusencia(
  datos: CrearAusenciaDTO,
): Promise<AusenciaDTO[]> {
  const creadas = await repositorios.ausencias.crearAusencias(datos);
  setEstado((e) => ({
    ...e,
    ausencias: [...e.ausencias, ...creadas].sort((a, b) =>
      a.fecha.localeCompare(b.fecha),
    ),
  }));
  return creadas;
}

export async function eliminarAusencia(id: string): Promise<void> {
  await repositorios.ausencias.eliminarAusencia(id);
  setEstado((e) => ({
    ...e,
    ausencias: e.ausencias.filter((a) => a.id !== id),
  }));
}

// Semana laboral del empleado autenticado (su propio horario)
export async function cargarHorarioEmpleado(): Promise<void> {
  const estadoActual = getEstado();
  const propio = resolverProfesionalPropio(
    estadoActual.profesionales,
    estadoActual.sesion,
  );
  if (!propio) {
    return;
  }
  const horario = await repositorios.profesionales.obtenerHorarioSemanal(
    propio.id,
  );
  setEstado((e) => ({ ...e, equipo: horario }));
}

export async function guardarHorarioEmpleado(
  schedule: DayAvailability[],
): Promise<void> {
  const estadoActual = getEstado();
  const propio = resolverProfesionalPropio(
    estadoActual.profesionales,
    estadoActual.sesion,
  );
  if (!propio) {
    throw new Error("No se encontró tu perfil de profesional.");
  }
  const guardado = await repositorios.profesionales.guardarHorarioSemanal(
    propio.id,
    schedule,
  );
  setEstado((e) => ({ ...e, equipo: guardado }));
}

// Gestión de usuarios (panel superadmin)
export async function cargarUsuarios(): Promise<UsuarioAdminDTO[]> {
  const usuarios = await repositorios.usuarios.listarUsuarios();
  setEstado((e) => ({ ...e, usuarios }));
  return usuarios;
}

export async function editarUsuario(
  id: string,
  datos: EditarUsuarioInputDTO,
): Promise<UsuarioAdminDTO> {
  const actualizado = await repositorios.usuarios.editarUsuario(id, datos);
  setEstado((e) => ({
    ...e,
    usuarios: e.usuarios.map((u) => (u.id === id ? actualizado : u)),
  }));
  return actualizado;
}
