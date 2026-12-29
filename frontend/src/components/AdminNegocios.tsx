import React, { useState, useEffect, useCallback } from "react";
import {
  Building2,
  Plus,
  Search,
  ChevronDown,
  ChevronRight,
  Pencil,
  Trash2,
  Mail,
  Eye,
  EyeOff,
} from "lucide-react";
import { repositorios } from "../data/index";
import { useStore } from "../store";
import type {
  NegocioAdminDTO,
  SucursalAdminDTO,
  SolicitudNegocioDTO,
} from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";
import AdminTableSkeleton from "./skeletons/AdminTableSkeleton";
import AdminNegocioExpandido from "./AdminNegocioExpandido";
import AdminNegocioForm from "./AdminNegocioForm";
import AdminNegocioEliminar from "./AdminNegocioEliminar";
import AdminSucursalForm from "./AdminSucursalForm";
import AdminSucursalEliminar from "./AdminSucursalEliminar";

interface UsuarioNegocio {
  id: string;
  nombre: string;
  email: string;
  rol: string;
}

export default function AdminNegocios() {
  const { mostrarToast } = useToast();

  const [negocios, setNegocios] = useState<NegocioAdminDTO[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandido, setExpandido] = useState<string | null>(null);
  const [usuariosNegocio, setUsuariosNegocio] = useState<
    Record<string, UsuarioNegocio[]>
  >({});
  const [cargandoEquipo, setCargandoEquipo] = useState(false);

  // Estados de modales
  const [negocioForm, setNegocioForm] = useState<{
    abierto: boolean;
    negocio: NegocioAdminDTO | null;
  }>({ abierto: false, negocio: null });
  const [negocioEliminar, setNegocioEliminar] =
    useState<NegocioAdminDTO | null>(null);
  const [sucursalForm, setSucursalForm] = useState<{
    abierto: boolean;
    negocioId: string | null;
    negocioNombre: string | null;
    sucursal: SucursalAdminDTO | null;
  }>({ abierto: false, negocioId: null, negocioNombre: null, sucursal: null });
  const [sucursalEliminar, setSucursalEliminar] =
    useState<SucursalAdminDTO | null>(null);

  // Estados de solicitudes de negocio (superadmin)
  const [solicitudesTab, setSolicitudesTab] = useState<boolean>(false);
  const [solicitudes, setSolicitudes] = useState<SolicitudNegocioDTO[]>([]);
  const [solicitudesCargando, setSolicitudesCargando] = useState(false);

  // IDs de negocios que se están activando/desactivando (estado de carga por fila)
  const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());

  const recargarSolicitudes = useCallback(async () => {
    setSolicitudesCargando(true);
    try {
      const data = await repositorios.negocios.listarSolicitudesNegocio();
      setSolicitudes(data);
    } catch (err) {
      if (esErrorInline(err)) {
        mostrarToast(
          mensajeDeError(err, "No se pudieron cargar las solicitudes."),
          "error",
        );
      }
    } finally {
      setSolicitudesCargando(false);
    }
  }, [mostrarToast]);

  const aprobarSolicitud = async (id: string) => {
    try {
      await repositorios.negocios.aprobarSolicitudNegocio(id);
      mostrarToast("Solicitud aprobada. Negocio creado.", "exito");
      await recargar();
      await recargarSolicitudes();
    } catch (err) {
      if (esErrorInline(err)) {
        mostrarToast(
          mensajeDeError(err, "No se pudo aprobar la solicitud."),
          "error",
        );
      }
    }
  };

  const rechazarSolicitud = async (id: string, motivo: string) => {
    try {
      await repositorios.negocios.rechazarSolicitudNegocio(id, motivo);
      mostrarToast("Solicitud rechazada.", "exito");
      await recargarSolicitudes();
    } catch (err) {
      if (esErrorInline(err)) {
        mostrarToast(
          mensajeDeError(err, "No se pudo rechazar la solicitud."),
          "error",
        );
      }
    }
  };

  const handleToggleEstado = async (
    negocioId: string,
    nuevoEstado: boolean,
  ) => {
    setTogglingIds((prev) => new Set([...prev, negocioId]));
    try {
      const actualizado = await repositorios.negocios.cambiarEstadoNegocio(
        negocioId,
        nuevoEstado,
      );
      setNegocios((prev) =>
        prev.map((n) =>
          n.id === negocioId
            ? {
                ...actualizado,
                sucursales: actualizado.sucursales.map((s) => ({ ...s })),
              }
            : n,
        ),
      );
      mostrarToast(
        nuevoEstado ? "Comercio activado." : "Comercio desactivado.",
        "exito",
      );
    } catch (err) {
      if (esErrorInline(err)) {
        setErrorText(
          mensajeDeError(err, "No se pudo cambiar el estado del comercio."),
        );
      }
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(negocioId);
        return next;
      });
    }
  };

  const recargar = useCallback(async () => {
    try {
      setCargando(true);
      const data = await repositorios.negocios.listarNegocios();
      const lista = Array.isArray(data) ? data : data.datos;
      setNegocios(lista);
      setErrorText(null);
    } catch (err) {
      if (esErrorInline(err)) {
        setErrorText(
          mensajeDeError(err, "No se pudieron cargar los negocios."),
        );
      }
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargar();
    // Precarga las solicitudes: el badge aparece sin abrir la pestaña
    recargarSolicitudes();
  }, [recargar, recargarSolicitudes]);

  const cargarEquipo = async (negocioId: string) => {
    if (usuariosNegocio[negocioId]) {
      return;
    }
    setCargandoEquipo(true);
    try {
      const data = await repositorios.negocios.listarUsuariosNegocio(negocioId);
      setUsuariosNegocio((prev) => ({ ...prev, [negocioId]: data }));
    } catch (err) {
      if (esErrorInline(err)) {
        mostrarToast(
          mensajeDeError(err, "No se pudo cargar el equipo."),
          "error",
        );
      }
    } finally {
      setCargandoEquipo(false);
    }
  };

  const handleToggleExpandir = (negocioId: string) => {
    if (expandido === negocioId) {
      setExpandido(null);
    } else {
      setExpandido(negocioId);
      cargarEquipo(negocioId);
    }
  };

  const filtered = negocios.filter((n) => {
    const q = searchQuery.toLowerCase();
    const sucursalCoincide = n.sucursales.some(
      (s) =>
        s.nombre.toLowerCase().includes(q) ||
        (s.direccion || "").toLowerCase().includes(q),
    );
    return n.nombre.toLowerCase().includes(q) || sucursalCoincide;
  });

  const sesion = useStore((s) => s.sesion);

  if (!sesion || sesion.usuario.rol !== "superadmin") {
    return null;
  }

  return (
    <div className="min-w-0 space-y-6 animate-fade-in text-text-primary dark:text-slate-100 transition-colors duration-200">
      {errorText && (
        <div
          className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"
          role="alert"
        >
          {errorText}
        </div>
      )}

      {/* Título + acción principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-surface border border-border-subtle rounded-xl shadow-sm dark:shadow-xl md:flex-nowrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0 p-2.5 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
            <Building2 size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="break-words text-sm font-bold text-text-primary dark:text-slate-100">
              Negocios de la plataforma
            </h3>
            <p className="break-words text-[10px] text-text-muted">
              {negocios.length} negocio(s). Crea, edita y desactiva negocios y
              sucursales.
            </p>
          </div>
        </div>
        <button
          onClick={() => setNegocioForm({ abierto: true, negocio: null })}
          className="flex w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-4 py-3 font-semibold text-xs whitespace-nowrap transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98] md:whitespace-normal"
        >
          <Plus size={14} />
          Crear negocio
        </button>
      </div>

      {/* Pestañas: Negocios / Solicitudes pendientes */}
      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        <button
          onClick={() => setSolicitudesTab(false)}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors active:scale-[0.95] ${
            solicitudesTab
              ? "text-slate-500 border-transparent"
              : "text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400"
          }`}
        >
          Negocios
        </button>
        <button
          onClick={() => {
            setSolicitudesTab(true);
            recargarSolicitudes();
          }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-colors active:scale-[0.95] ${
            solicitudesTab
              ? "text-indigo-600 dark:text-indigo-400 border-indigo-600 dark:border-indigo-400"
              : "text-slate-500 border-transparent"
          }`}
        >
          <Mail size={14} /> Solicitudes pendientes
          {solicitudes.filter((s) => s.estado === "pendiente").length > 0 && (
            <span className="ml-2 px-1.5 py-0.5 bg-rose-600 text-white text-[9px] rounded-full">
              {solicitudes.filter((s) => s.estado === "pendiente").length}
            </span>
          )}
        </button>
      </div>

      {solicitudesTab ? (
        <div className="bg-surface border border-border-subtle rounded-xl overflow-hidden shadow-sm dark:shadow-xl transition-colors duration-200">
          <div className="p-4 border-b border-border-subtle dark:border-slate-800/80">
            <h4 className="text-[10px] uppercase font-bold text-text-muted tracking-wider">
              Solicitudes de comercios para usar OptiTurno
            </h4>
            <p className="text-[10px] text-text-muted mt-0.5">
              Los usuarios solicitan ser responsables de un nuevo negocio.
              Apruebe para crear el negocio automáticamente o rechace con un
              motivo.
            </p>
          </div>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="min-w-full w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-text-muted tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                  <th className="p-4 w-1/3">Solicitante</th>
                  <th className="p-4">Negocio solicitado</th>
                  <th className="p-4 text-center">Estado</th>
                  <th className="p-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle dark:divide-slate-800/30">
                {solicitudesCargando ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="p-8 text-center text-xs text-text-muted"
                    >
                      Cargando solicitudes…
                    </td>
                  </tr>
                ) : solicitudes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="p-8 text-center text-xs text-text-muted"
                    >
                      No hay solicitudes de negocios.
                    </td>
                  </tr>
                ) : (
                  solicitudes.map((s) => (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/10 transition-colors"
                    >
                      <td className="p-4">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-text-primary dark:text-slate-100 truncate">
                            {s.usuarios?.nombre || "Usuario"}
                          </p>
                          <p className="text-[9px] text-text-muted font-mono tabular-nums truncate">
                            {s.usuarios?.email || s.usuario_id}
                          </p>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-text-primary dark:text-slate-100 truncate">
                            {s.nombre_negocio}
                          </p>
                          {s.slug_sugerido && (
                            <p className="text-[9px] text-text-muted font-mono truncate">
                              /{s.slug_sugerido}
                            </p>
                          )}
                          {s.direccion_sede && (
                            <p className="text-[9px] text-text-muted truncate">
                              {s.direccion_sede}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                            s.estado === "pendiente"
                              ? "text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10"
                              : s.estado === "aprobada"
                                ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                : "text-rose-600 dark:text-rose-400 border-rose-500/30 bg-rose-500/10"
                          }`}
                        >
                          {s.estado === "pendiente"
                            ? "Pendiente"
                            : s.estado === "aprobada"
                              ? "Aprobada"
                              : "Rechazada"}
                        </span>
                        {s.estado === "rechazada" && s.motivo_rechazo && (
                          <p className="text-[9px] text-rose-500 dark:text-rose-400 mt-1">
                            {s.motivo_rechazo}
                          </p>
                        )}
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        {s.estado === "pendiente" ? (
                          <div className="flex gap-1 justify-end">
                            <button
                              onClick={() => {
                                rechazarSolicitud(s.id, undefined);
                              }}
                              className="px-2 py-1.5 rounded text-[9px] text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 border border-rose-200 dark:border-rose-800 transition-colors active:scale-[0.95]"
                            >
                              Rechazar
                            </button>
                            <button
                              onClick={() => aprobarSolicitud(s.id)}
                              className="px-2 py-1.5 rounded text-[9px] text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-800 transition-colors active:scale-[0.95]"
                            >
                              Aprobar
                            </button>
                          </div>
                        ) : (
                          <span className="text-[9px] text-text-muted">
                            Procesada
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-border-subtle rounded-xl overflow-hidden shadow-sm dark:shadow-xl transition-colors duration-200">
          <div className="p-4 border-b border-border-subtle dark:border-slate-800/80">
            <div className="relative max-w-md">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted pointer-events-none">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Buscar por negocio o sucursal…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-base md:text-sm bg-surface border border-border-subtle rounded-xl pl-11 pr-4 py-3 font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
              />
            </div>
          </div>

          {cargando ? (
            <AdminTableSkeleton columnas={4} />
          ) : (
            <div className="overflow-x-auto custom-scrollbar">
              <table className="min-w-full w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-text-muted tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                    <th className="p-4 w-1/3">Negocio</th>
                    <th className="p-4">Sucursales</th>
                    <th className="p-4 text-center">Estado</th>
                    <th className="p-4 w-[140px] text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle dark:divide-slate-800/30">
                  {filtered.map((n) => (
                    <React.Fragment key={n.id}>
                      <tr
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/10 group transition-colors ${
                          expandido === n.id
                            ? "bg-indigo-50/50 dark:bg-indigo-500/10"
                            : ""
                        }`}
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <button
                              onClick={() => handleToggleExpandir(n.id)}
                              aria-expanded={expandido === n.id}
                              className="text-text-muted hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors flex-shrink-0"
                              title={
                                expandido === n.id
                                  ? "Ocultar sucursales"
                                  : "Ver sucursales"
                              }
                            >
                              {expandido === n.id ? (
                                <ChevronDown size={16} />
                              ) : (
                                <ChevronRight size={16} />
                              )}
                            </button>
                            <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold flex-shrink-0">
                              {n.nombre
                                .split(" ")
                                .map((w) => w[0])
                                .slice(0, 2)
                                .join("")
                                .toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-text-primary dark:text-slate-100 truncate">
                                {n.nombre}
                              </p>
                              <p className="text-[10px] text-text-muted font-mono tabular-nums truncate">
                                /{n.slug}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-border-subtle dark:border-slate-700">
                            {n.sucursales.length} sucursal(es)
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              n.activo
                                ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                                : "text-rose-600 dark:text-rose-400 border-rose-500/30 bg-rose-500/10"
                            }`}
                          >
                            {n.activo ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <button
                            onClick={() =>
                              setNegocioForm({ abierto: true, negocio: n })
                            }
                            title="Editar negocio"
                            className="p-2 rounded-md text-text-muted hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={() => setNegocioEliminar(n)}
                            title="Desactivar negocio"
                            className="p-2 rounded-md text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                          <button
                            onClick={() => handleToggleEstado(n.id, !n.activo)}
                            disabled={togglingIds.has(n.id)}
                            title={
                              n.activo
                                ? "Desactivar comercio"
                                : "Activar comercio"
                            }
                            className={`p-2 rounded-md transition-colors active:scale-[0.95] ${
                              togglingIds.has(n.id)
                                ? "opacity-50 cursor-not-allowed"
                                : n.activo
                                  ? "text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                                  : "text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            }`}
                          >
                            {togglingIds.has(n.id) ? (
                              <span className="relative flex items-center justify-center w-4 h-4">
                                <span className="absolute inset-0 rounded-full border-2 border-current border-t-transparent animate-spin"></span>
                              </span>
                            ) : n.activo ? (
                              <Eye size={14} />
                            ) : (
                              <EyeOff size={14} />
                            )}
                          </button>
                        </td>
                      </tr>

                      {expandido === n.id && (
                        <AdminNegocioExpandido
                          negocio={n}
                          usuarios={usuariosNegocio[n.id] || []}
                          cargandoEquipo={cargandoEquipo}
                          onNuevaSucursal={() =>
                            setSucursalForm({
                              abierto: true,
                              negocioId: n.id,
                              negocioNombre: n.nombre,
                              sucursal: null,
                            })
                          }
                          onEditarSucursal={(s) =>
                            setSucursalForm({
                              abierto: true,
                              negocioId: n.id,
                              negocioNombre: n.nombre,
                              sucursal: s,
                            })
                          }
                          onEliminarSucursal={(s) => setSucursalEliminar(s)}
                        />
                      )}
                    </React.Fragment>
                  ))}

                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-xs text-text-muted"
                      >
                        No se encontraron negocios que coincidan con los
                        filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modales */}
      <AdminNegocioForm
        abierto={negocioForm.abierto}
        negocio={negocioForm.negocio}
        onCerrar={() => setNegocioForm({ abierto: false, negocio: null })}
        onGuardado={recargar}
      />
      <AdminNegocioEliminar
        negocio={negocioEliminar}
        onCerrar={() => setNegocioEliminar(null)}
        onEliminado={recargar}
      />
      <AdminSucursalForm
        abierto={sucursalForm.abierto}
        negocioId={sucursalForm.negocioId}
        negocioNombre={sucursalForm.negocioNombre}
        sucursal={sucursalForm.sucursal}
        onCerrar={() =>
          setSucursalForm({
            abierto: false,
            negocioId: null,
            negocioNombre: null,
            sucursal: null,
          })
        }
        onGuardado={recargar}
      />
      <AdminSucursalEliminar
        sucursal={sucursalEliminar}
        onCerrar={() => setSucursalEliminar(null)}
        onEliminado={recargar}
      />
    </div>
  );
}
