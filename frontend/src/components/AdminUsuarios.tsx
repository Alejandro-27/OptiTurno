import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Mail,
  Phone,
  Plus,
  ShieldAlert,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import {
  crearUsuarioAdmin,
  eliminarUsuarioAdmin,
  actualizarUsuarioAdmin,
  listarUsuariosAdmin,
} from "../api/negocios.api";
import type {
  CrearUsuarioAdminInputDTO,
  ActualizarUsuarioAdminInputDTO,
  UsuarioAdminDTO,
  Rol,
} from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";
import { useStore } from "../store";

const INPUT_CLS =
  "w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors";

const SEARCH_CLS =
  "w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors";

const BADGE_BY_ROL: Record<string, { bg: string; text: string }> = {
  superadmin: {
    bg: "bg-purple-100 dark:bg-purple-900/20",
    text: "text-purple-600 dark:text-purple-400",
  },
  admin_negocio: {
    bg: "bg-indigo-100 dark:bg-indigo-900/20",
    text: "text-indigo-600 dark:text-indigo-400",
  },
  empleado: {
    bg: "bg-blue-100 dark:bg-blue-900/20",
    text: "text-blue-600 dark:text-blue-400",
  },
  cliente: {
    bg: "bg-emerald-100 dark:bg-emerald-900/20",
    text: "text-emerald-600 dark:text-emerald-400",
  },
};

function Campo({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
        {label}
      </label>
      {children}
    </div>
  );
}

export default function AdminUsuarios() {
  const { mostrarToast } = useToast();
  const sesion = useStore((s) => s.sesion);

  const [usuarios, setUsuarios] = useState<UsuarioAdminDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [limite] = useState(10);
  const [paginas, setPaginas] = useState(1);
  const [busqueda, setBusqueda] = useState("");
  const [rolFiltro, setRolFiltro] = useState<Rol | "">("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal de crear/editar
  const [modalAbierto, setModalAbierto] = useState(false);
  const [esEdicion, setEsEdicion] = useState(false);
  const [usuarioEditando, setUsuarioEditando] =
    useState<UsuarioAdminDTO | null>(null);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [rol, setRol] = useState<Rol>("cliente");
  const [password, setPassword] = useState("");
  const [sucursal_id, setSucursal_id] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Modal de eliminar
  const [usuarioEliminar, setUsuarioEliminar] =
    useState<UsuarioAdminDTO | null>(null);
  const [eliminando, setEliminando] = useState<string | null>(null);

  const cargarUsuarios = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const datos = await listarUsuariosAdmin(
        pagina,
        limite,
        busqueda,
        rolFiltro as Rol,
      );
      setUsuarios(datos.datos);
      setTotal(datos.total);
      setPaginas(datos.paginas);
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudieron cargar los usuarios."));
      }
    } finally {
      setCargando(false);
    }
  }, [pagina, limite, busqueda, rolFiltro, mostrarToast]);

  useEffect(() => {
    cargarUsuarios();
  }, [cargarUsuarios]);

  const handleCambiarPagina = (delta: number) => {
    const nueva = pagina + delta;
    if (nueva >= 1 && nueva <= paginas) {
      setPagina(nueva);
    }
  };

  const handleCambiarRolFiltro = (r: Rol | "") => {
    setRolFiltro(r);
    setPagina(1);
  };

  const abrirCrear = () => {
    setEsEdicion(false);
    setUsuarioEditando(null);
    setNombre("");
    setEmail("");
    setTelefono("");
    setRol("cliente");
    setPassword("");
    setSucursal_id(null);
    setModalAbierto(true);
  };

  const abrirEditar = (u: UsuarioAdminDTO) => {
    setEsEdicion(true);
    setUsuarioEditando(u);
    setNombre(u.nombre);
    setEmail(u.email);
    setTelefono(u.telefono || "");
    setRol(u.rol);
    setPassword("");
    setSucursal_id(u.sucursal_id);
    setModalAbierto(true);
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !email.trim()) {
      setError("Nombre y correo son obligatorios.");
      return;
    }
    if (!esEdicion && !password) {
      setError("La contraseña es obligatoria.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      // Normaliza strings vacíos a null/undefined antes de enviarlos al backend.
      const telefonoLimpio = telefono.trim() || undefined;
      const sucursalLimpio = sucursal_id || null;

      if (esEdicion && usuarioEditando) {
        const inputActualizar: ActualizarUsuarioAdminInputDTO = {
          nombre: nombre.trim(),
          email: email.trim(),
          telefono: telefonoLimpio,
          rol,
          sucursal_id: sucursalLimpio,
        };
        await actualizarUsuarioAdmin(usuarioEditando.id, inputActualizar);
        mostrarToast("Usuario actualizado correctamente.", "exito");
        setModalAbierto(false);
        cargarUsuarios();
      } else {
        const input: CrearUsuarioAdminInputDTO = {
          nombre: nombre.trim(),
          email: email.trim(),
          telefono: telefonoLimpio,
          rol,
          password,
          sucursal_id: sucursalLimpio,
        };
        await crearUsuarioAdmin(input);
        mostrarToast("Usuario creado correctamente.", "exito");
        setModalAbierto(false);
        cargarUsuarios();
      }
    } catch (err) {
      const mensaje = esErrorInline(err)
        ? mensajeDeError(err, "No se pudo guardar el usuario.")
        : mensajeDeError(err, "Error inesperado al guardar el usuario.");
      setError(mensaje);
      // Mostrar también en toast para errores no-inline (red, 5xx, etc.)
      if (!esErrorInline(err)) {
        mostrarToast(mensaje, "error");
      }
    } finally {
      setGuardando(false);
    }
  };

  const abrirEliminar = (u: UsuarioAdminDTO) => {
    setUsuarioEliminar(u);
  };

  const handleEliminar = async () => {
    if (!usuarioEliminar) {
      return;
    }
    setEliminando(usuarioEliminar.id);
    try {
      await eliminarUsuarioAdmin(usuarioEliminar.id);
      mostrarToast("Usuario eliminado correctamente.", "exito");
      setUsuarioEliminar(null);
      cargarUsuarios();
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo eliminar el usuario."));
      }
    } finally {
      setEliminando(null);
    }
  };

  if (!sesion || sesion.usuario.rol !== "superadmin") {
    return null;
  }

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 max-w-7xl mx-auto transition-colors duration-200">
      {/* Título + acción principal */}
      <div className="flex items-center justify-between gap-3 p-4 bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl shadow-sm dark:shadow-xl md:flex-nowrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
            <UserPlus size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Gestión de Usuarios
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              Crea, edita y elimina usuarios de la plataforma
            </p>
          </div>
        </div>
        <button
          onClick={abrirCrear}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 font-semibold text-xs transition-all shadow-md shadow-indigo-600/15 active:scale-95 whitespace-nowrap"
        >
          <Plus size={14} />
          Nuevo Usuario
        </button>
      </div>

      {/* Barra de búsqueda y filtro de rol (mobile-first: búsqueda ocupa fila propia) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 md:p-0 bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl shadow-sm dark:shadow-xl">
        <div className="relative col-span-1 md:col-span-2 w-full">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
            <Mail size={16} />
          </span>
          <input
            type="text"
            placeholder="Buscar por nombre, correo o teléfono…"
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setPagina(1);
            }}
            className={`${SEARCH_CLS} pl-11`}
          />
          {busqueda && (
            <button
              onClick={() => {
                setBusqueda("");
                setPagina(1);
              }}
              className="absolute inset-y-0 right-2 flex items-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="col-span-1 md:col-span-1">
          <select
            value={rolFiltro}
            onChange={(e) => handleCambiarRolFiltro(e.target.value as Rol | "")}
            className={INPUT_CLS}
          >
            <option value="">Todos los roles</option>
            <option value="cliente">Cliente</option>
            <option value="admin_negocio">Admin Negocio</option>
            <option value="empleado">Empleado</option>
            <option value="superadmin">Superadmin</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
          <ShieldAlert size={14} />
          {error}
        </div>
      )}

      <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl overflow-hidden shadow-sm dark:shadow-xl">
        <div className="overflow-x-auto">
          <table className="min-w-full w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                <th className="p-4 w-1/3">Nombre</th>
                <th className="p-4">Correo</th>
                <th className="p-4">Teléfono</th>
                <th className="p-4">Rol</th>
                <th className="p-4">Sucursal</th>
                <th className="p-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/30">
              {cargando ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-xs text-slate-500"
                  >
                    Cargando usuarios…
                  </td>
                </tr>
              ) : usuarios.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-xs text-slate-500"
                  >
                    No se encontraron usuarios.
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/10 transition-colors"
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-900 flex items-center justify-center text-[10px] font-bold text-slate-600 dark:text-slate-400">
                          {u.nombre
                            .split(" ")
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {u.nombre}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 font-mono truncate">
                        {u.email}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-[10px] text-slate-600 dark:text-slate-400">
                        {u.telefono || "—"}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${BADGE_BY_ROL[u.rol].bg} ${BADGE_BY_ROL[u.rol].text}`}
                      >
                        {u.rol}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                        {u.sucursal_id || "—"}
                      </span>
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <div className="flex gap-1">
                        <button
                          onClick={() => abrirEditar(u)}
                          title="Editar usuario"
                          className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                        >
                          <User size={14} />
                        </button>
                        <button
                          onClick={() => abrirEliminar(u)}
                          title="Eliminar usuario"
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-border-subtle dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-4">
            <span className="text-[10px] text-slate-600 dark:text-slate-400">
              Mostrando {Math.min((pagina - 1) * limite + 1, total)} a{" "}
              {Math.min(pagina * limite, total)} de {total} resultados
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => handleCambiarPagina(-1)}
                disabled={pagina === 1}
                className="px-2 py-1.5 rounded text-[10px] font-bold transition-colors ${
                  pagina === 1
                    ? 'text-slate-400 dark:text-slate-500 opacity-50 cursor-not-allowed'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-50 dark:hover:bg-slate-800'
                }"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                onClick={() => handleCambiarPagina(1)}
                disabled={pagina >= paginas}
                className="px-2 py-1.5 rounded text-[10px] font-bold transition-colors ${
                  pagina >= paginas
                    ? 'text-slate-400 dark:text-slate-500 opacity-50 cursor-not-allowed'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 bg-slate-50 dark:hover:bg-slate-800'
                }"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Crear/Editar Usuario */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setModalAbierto(false);
            }
          }}
        >
          <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col animate-scale-up">
            <div className="p-6">
              <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <UserPlus
                    size={16}
                    className="text-indigo-600 dark:text-indigo-400"
                  />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {esEdicion ? "Editar Usuario" : "Crear Usuario"}
                  </h3>
                </div>
                <button
                  onClick={() => setModalAbierto(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleGuardar} className="mt-6 space-y-4">
                <Campo label="Nombre">
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className={INPUT_CLS}
                  />
                </Campo>

                <Campo label="Correo Electrónico">
                  <div className="relative">
                    <Mail
                      size={14}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>
                </Campo>

                <Campo label="Teléfono">
                  <div className="relative">
                    <Phone
                      size={14}
                      className="absolute left-3 top-3 text-slate-400"
                    />
                    <input
                      type="tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      className={`${INPUT_CLS} pl-10`}
                    />
                  </div>
                </Campo>

                <Campo label="Rol">
                  <select
                    value={rol}
                    onChange={(e) => setRol(e.target.value as Rol)}
                    className={INPUT_CLS}
                  >
                    <option value="cliente">Cliente</option>
                    <option value="admin_negocio">Admin Negocio</option>
                    <option value="empleado">Empleado</option>
                    <option value="superadmin">Superadmin</option>
                  </select>
                </Campo>

                {!esEdicion && (
                  <Campo label="Contraseña">
                    <div className="relative">
                      <Phone
                        size={14}
                        className="absolute left-3 top-3 text-slate-400"
                      />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${INPUT_CLS} pl-10`}
                        placeholder="Mínimo 6 caracteres"
                      />
                    </div>
                  </Campo>
                )}

                <Campo label="Sucursal (opcional)">
                  <input
                    type="text"
                    value={sucursal_id || ""}
                    onChange={(e) => setSucursal_id(e.target.value || null)}
                    placeholder="ID de sucursal (opcional)"
                    className={INPUT_CLS}
                  />
                </Campo>

                <div className="flex gap-4 pt-4 border-t border-slate-100 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    disabled={guardando}
                    className="flex-1 py-2.5 border border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15"
                  >
                    {guardando ? (
                      <span className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                    ) : esEdicion ? (
                      "Actualizar"
                    ) : (
                      "Crear"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal Eliminar Usuario */}
      {usuarioEliminar && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setUsuarioEliminar(null);
            }
          }}
        >
          <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4 animate-scale-up">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-rose-500/10 rounded-xl text-rose-600 dark:text-rose-400">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminar Usuario
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Esta acción es irreversible y eliminará al usuario
                  <span className="font-bold">{usuarioEliminar.nombre}</span>
                  del sistema.
                </p>
              </div>
            </div>
            <div className="flex gap-4 pt-2">
              <button
                type="button"
                onClick={() => setUsuarioEliminar(null)}
                disabled={eliminando !== null}
                className="flex-1 py-2.5 border border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleEliminar}
                disabled={eliminando !== null}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md shadow-rose-600/15"
              >
                {eliminando ? "Eliminando…" : "Eliminar Usuario"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
