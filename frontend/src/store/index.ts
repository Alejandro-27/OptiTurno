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
import {
  HAY_SUPABASE,
  haySesionSupabase,
  obtenerSupabase,
} from "../config/supabase";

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
  // Logo del comercio (para mostrar en header del admin y vistas públicas)
  logoUrl: string | null;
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
  logoUrl: null,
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

export const MENSAJE_ERROR_CONEXION =
  "No pudimos completar la solicitud. Revisá tu conexión e intentá de nuevo.";

// Carga de baja prioridad: se aplica al llegar y la UI no la espera.
// `opcional` evita el banner de error en consultas que pueden fallar sin
// romper la pantalla (p. ej. resolver una sucursal que no existe todavía).
function enSegundoPlano<T>(
  origen: () => Promise<T>,
  aplicar: (datos: T) => void,
  opcional = false,
): Promise<void> {
  return origen()
    .then(aplicar)
    .catch(() => {
      if (!opcional) {
        setEstado((e) =>
          e.error ? e : { ...e, error: MENSAJE_ERROR_CONEXION },
        );
      }
    });
}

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

// Hidrata catálogos y datos del panel DESPUÉS del primer render. Cada bloque
// se aplica en cuanto llega, así la vista visible pinta sin esperar al resto.
function hidratarDatos(sesion: SesionDTO | null): void {
  const esAdmin = Boolean(sesion && sesion.usuario.rol !== "cliente");

  // Nombre del comercio y sucursal de respaldo (opcional: puede no existir).
  if (sesion && sesion.usuario.rol !== "superadmin") {
    void enSegundoPlano(
      () => repositorios.sucursales.obtenerSucursalActiva(),
      (sucursal) => {
        if (!sucursal) {
          return;
        }
        setEstado((e) => ({
          ...e,
          sucursalActivaId: e.sucursalActivaId ?? sucursal.id,
          sucursalesIds: e.sucursalesIds.includes(sucursal.id)
            ? e.sucursalesIds
            : [sucursal.id, ...e.sucursalesIds],
          nombreNegocio:
            (sucursal.negocios as { nombre?: string })?.nombre ||
            sucursal.nombre,
        }));
      },
      true,
    );
  }

  // Datos del panel admin, todos en paralelo.
  if (esAdmin) {
    void enSegundoPlano(
      () => repositorios.turnos.listarTurnos(),
      (turnos) => setEstado((e) => ({ ...e, turnos })),
    );
    // GET /actividad solo permite admin_negocio/superadmin: el empleado NO la
    // llama (evita un 403 seguro en consola). Ausencias sí admite empleado.
    const rol = sesion?.usuario.rol;
    if (rol === "admin_negocio" || rol === "superadmin") {
      // Actividad es informativa: si falla NO muestra el banner de conexión.
      void enSegundoPlano(
        () => repositorios.actividad.listarActividad(),
        (logs) => setEstado((e) => ({ ...e, logs })),
        true,
      );
    }
    void enSegundoPlano(
      () => repositorios.ausencias.listarAusencias(),
      (ausencias) => setEstado((e) => ({ ...e, ausencias })),
      true,
    );
  }

  // Catálogos base. `inicializado` se marca cuando ambos terminan (con datos
  // o con error) para que los skeletons del catálogo no queden colgados.
  let pendientes = 2;
  const marcarListo = () => {
    pendientes -= 1;
    if (pendientes === 0) {
      setEstado((e) => ({ ...e, inicializado: true }));
    }
  };

  void enSegundoPlano(
    () =>
      repositorios.servicios.listarServicios(
        getEstado().sucursalActivaId ?? undefined,
      ),
    (servicios) => setEstado((e) => ({ ...e, servicios })),
  ).finally(marcarListo);

  void enSegundoPlano(
    () =>
      repositorios.profesionales.listarProfesionales(
        getEstado().sucursalActivaId ?? undefined,
      ),
    (profesionales) => {
      setEstado((e) => ({ ...e, profesionales }));
      // La semana laboral del empleado depende de su propio perfil.
      if (esAdmin) {
        const propio = resolverProfesionalPropio(profesionales, sesion);
        void enSegundoPlano(
          () =>
            propio
              ? repositorios.profesionales.obtenerHorarioSemanal(propio.id)
              : repositorios.disponibilidad.listarDisponibilidad(),
          (equipo) => setEstado((e) => ({ ...e, equipo })),
        );
      }
    },
  ).finally(marcarListo);
}

export async function iniciarApp(): Promise<void> {
  if (estado.listo) {
    return;
  }
  // Un arranque nuevo empieza sin banner de error heredado.
  setEstado((e) => ({ ...e, cargando: true, listo: false, error: null }));

  // Si no hay sesión de OptiTurno persistida pero sí una sesión de Supabase
  // (después de un redirect de Google OAuth), sincronizarla con el backend.
  // El SDK solo se descarga si hay callback o token: el landing no lo paga.
  let sesion = await repositorios.auth.recuperarSesion();
  if (!sesion && HAY_SUPABASE && haySesionSupabase()) {
    const supabase = await obtenerSupabase();
    const {
      data: { session },
    } = supabase
      ? await supabase.auth.getSession()
      : { data: { session: null } };
    if (session?.access_token) {
      try {
        await repositorios.auth.sincronizarGoogle(session.access_token);
        sesion = await repositorios.auth.recuperarSesion();
      } catch {
        // Si falla la sincronización, limpiar la sesión de Supabase.
        await supabase?.auth.signOut().catch(() => undefined);
      }
    }
  }

  // Fase bloqueante mínima: validar la sesión y resolver el gate de routing.
  // Servicios, turnos, actividad, equipo y ausencias se hidratan después.
  let sesionValida = sesion;
  let errorSesion: string | null = null;
  let tieneNegocio: boolean | null = null;
  let sucursalesIds: string[] = [];

  if (sesion) {
    const rol = sesion.usuario.rol;
    if (rol === "empleado") {
      tieneNegocio = true;
    }

    // Validar la sesión contra el backend PRIMERO: si el token expiró o el
    // usuario fue eliminado, no se hacen más llamadas protegidas y la
    // sesión se invalida. Esto evita que múltiples peticiones paralelas
    // (obtenerPerfil + obtenerMiNegocio / listarSucursales) disparen 401
    // simultáneos y toasts/redirecciones duplicadas.
    let perfilValido = true;
    try {
      const perfil = await repositorios.auth.obtenerPerfil();
      // Reemplazamos la sesión con el perfil actualizado del backend.
      sesion!.usuario = perfil;
    } catch {
      sesionValida = null;
      errorSesion = "Tu sesión ha expirado. Inicia sesión nuevamente.";
      await repositorios.auth.logout();
      perfilValido = false;
    }

    // Solo si el perfil es válido, resolver lo que decide la ruta.
    if (perfilValido) {
      const resolverRuta =
        rol === "superadmin"
          ? repositorios.sucursales
              .listarSucursales()
              .then((sucursales) => {
                sucursalesIds = sucursales.map((s) => s.id);
              })
              .catch(() => undefined)
          : rol === "admin_negocio"
            ? repositorios.sucursales
                .obtenerMiNegocio()
                .then((negocio) => {
                  tieneNegocio = Boolean(negocio);
                })
                .catch(() => {
                  tieneNegocio = false;
                })
            : Promise.resolve();

      await resolverRuta;
    }
  }

  // admin_negocio y empleado solo ven su sucursal asignada en la sesión.
  let sucursalActivaId: string | null = null;
  if (sesionValida) {
    if (sesionValida.usuario.rol === "superadmin") {
      sucursalActivaId = sucursalesIds[0] ?? null;
    } else {
      sucursalActivaId = sesionValida.usuario.sucursal_id ?? null;
      if (sucursalActivaId) {
        sucursalesIds = [sucursalActivaId];
      }
    }
  }

  // Primer render ya con la sesión resuelta; el panel se llena solo.
  setEstado((e) => ({
    ...e,
    listo: true,
    cargando: false,
    sesion: sesionValida,
    tieneNegocio,
    sucursalesIds,
    sucursalActivaId,
    errorSesion: sesionValida ? null : errorSesion,
  }));

  // Sin sesión no se consulta nada: el landing es estático y cualquier
  // llamada acá (401/404) solo demoraría la primera pintura.
  if (sesionValida) {
    hidratarDatos(sesionValida);
  }
}

// Recarga el routing del panel tras login/registro de un comercio y delega
// los datos a la hidratación en segundo plano (sin bloquear la navegación).
export async function refrescarDatosAdmin(): Promise<void> {
  const sesion = getEstado().sesion;
  if (!sesion) {
    return;
  }

  let sucursalesIds: string[] = [];
  let sucursalActivaId: string | null = null;
  let tieneNegocio: boolean | null = null;

  if (sesion.usuario.rol === "superadmin") {
    try {
      const sucursales = await repositorios.sucursales.listarSucursales();
      sucursalesIds = sucursales.map((s) => s.id);
      sucursalActivaId = sucursalesIds[0] ?? null;
    } catch {
      // mantener estado actual
    }
    tieneNegocio = true;
  } else if (sesion.usuario.rol === "admin_negocio") {
    const miSucursalId = sesion.usuario.sucursal_id;
    if (miSucursalId) {
      sucursalesIds = [miSucursalId];
      sucursalActivaId = miSucursalId;
    }
    try {
      tieneNegocio = Boolean(await repositorios.sucursales.obtenerMiNegocio());
    } catch {
      tieneNegocio = false;
    }
  } else {
    tieneNegocio = true;
    sucursalActivaId = sesion.usuario.sucursal_id ?? null;
    if (sucursalActivaId) {
      sucursalesIds = [sucursalActivaId];
    }
  }

  setEstado((e) => ({
    ...e,
    sucursalesIds,
    sucursalActivaId,
    tieneNegocio,
    // Reconfigurar el panel (login/registro de comercio) reinicia el banner.
    error: null,
  }));
  hidratarDatos(sesion);
}

export async function login(
  email: string,
  password: string,
): Promise<SesionDTO> {
  const sesion = await repositorios.auth.login(email, password);
  // error:null — el banner de la sesión anterior no debe sobrevivir al login
  setEstado((e) => ({ ...e, sesion, error: null }));
  if (sesion.usuario.rol === "cliente") {
    hidratarDatos(sesion);
  } else {
    await refrescarDatosAdmin().catch(() => undefined);
  }
  return sesion;
}

export async function registrar(
  datos: RegistrarCuentaInput,
): Promise<SesionDTO> {
  const sesion = await repositorios.auth.registrar(datos);
  setEstado((e) => ({ ...e, sesion, error: null }));
  if (sesion.usuario.rol === "cliente") {
    hidratarDatos(sesion);
  } else {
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
    setEstado((e) => ({ ...e, sesion, error: null }));
    if (sesion.usuario.rol === "cliente") {
      hidratarDatos(sesion);
    } else {
      await refrescarDatosAdmin().catch(() => undefined);
    }
  }
}

export async function logout(): Promise<void> {
  await repositorios.auth.logout();
  // Limpiar datos de la cuenta anterior: nada suyo debe sobrevivir al logout.
  setEstado((e) => ({
    ...e,
    sesion: null,
    inicializado: false,
    servicios: [],
    profesionales: [],
    turnos: [],
    logs: [],
    equipo: [],
    ausencias: [],
    misTurnos: [],
    usuarios: [],
    sucursalesIds: [],
    sucursalActivaId: null,
    tieneNegocio: null,
    nombreNegocio: null,
    error: null,
  }));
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
// El backend edita el registro existente (mismo id, nueva fecha/hora y estado
// confirmado), así que el store solo reemplaza la fila en su posición: nunca
// se duplica el turno en "Mis Turnos" ni en los KPIs.
export async function reagendarTurnoCliente(
  id: string,
  nuevaFecha: string,
  nuevaHoraInicio: string,
): Promise<MisTurnoDTO> {
  const actualizado = await repositorios.turnos.reagendarTurnoCliente(
    id,
    nuevaFecha,
    nuevaHoraInicio,
  );
  setEstado((e) => ({
    ...e,
    misTurnos: e.misTurnos.map((t) => (t.id === id ? actualizado : t)),
  }));
  return actualizado;
}

// Actualización del perfil propio (nombre/teléfono)
export async function actualizarPerfil(datos: {
  nombre?: string;
  telefono?: string;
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

export function actualizarLogoNegocio(logoUrl: string | null): void {
  setEstado((e) => ({
    ...e,
    logoUrl,
  }));
}

// Revalidación de catálogos contra la API (el backend invalida su caché en
// cada mutación): se llama al montar Calendario/Catálogo/Equipo y tras cada
// creación/edición/eliminación para que la UI nunca quede con datos stale.
export async function cargarServicios(): Promise<void> {
  try {
    const servicios = await repositorios.servicios.listarServicios(
      getEstado().sucursalActivaId ?? undefined,
    );
    setEstado((e) => ({ ...e, servicios }));
  } catch {
    // Sin red: se conserva el estado local ya aplicado.
  }
}

export async function cargarProfesionales(): Promise<void> {
  try {
    const profesionales = await repositorios.profesionales.listarProfesionales(
      getEstado().sucursalActivaId ?? undefined,
    );
    setEstado((e) => ({ ...e, profesionales }));
  } catch {
    // Sin red: se conserva el estado local ya aplicado.
  }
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
    void cargarServicios();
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
  void cargarServicios();
  return creado;
}

export async function eliminarServicio(id: string): Promise<void> {
  await repositorios.servicios.eliminarServicio(id);
  setEstado((e) => ({
    ...e,
    servicios: e.servicios.filter((s) => s.id !== id),
  }));
  void cargarServicios();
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
  // Patch optimista: diaria y semanal reflejan el estado al instante
  // (ambas vistas leen este mismo s.turnos); el refresco confirma contra el
  // backend y corrige cualquier diferencia.
  setEstado((e) => ({
    ...e,
    turnos: e.turnos.map((t) =>
      t.id === id ? { ...t, estado: "cancelado" as const } : t,
    ),
  }));
  await refrescarTurnos();
}

// El comercio (o el empleado asignado al turno) cierra un turno
// (completado / no_asistio)
export async function actualizarEstadoTurno(
  id: string,
  estado: "completado" | "no_asistio",
): Promise<void> {
  await repositorios.turnos.cambiarEstadoTurno(id, estado);
  setEstado((e) => ({
    ...e,
    turnos: e.turnos.map((t) => (t.id === id ? { ...t, estado } : t)),
  }));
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
  void cargarProfesionales();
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
  void cargarProfesionales();
  return actualizado;
}

// Eliminación de un profesional (pestaña Equipo)
export async function eliminarProfesional(id: string): Promise<void> {
  await repositorios.profesionales.eliminarProfesional(id);
  setEstado((e) => ({
    ...e,
    profesionales: e.profesionales.filter((p) => p.id !== id),
  }));
  void cargarProfesionales();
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
