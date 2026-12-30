import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  ShieldAlert,
  Hourglass,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { Service } from "../types";
import {
  guardarServicio,
  eliminarServicio,
  cargarServicios,
  useStore,
} from "../store";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";
import AdminTableSkeleton from "./skeletons/AdminTableSkeleton";
import { UploadImagen } from "./UploadImagen";

const ESTADO_BADGE: Record<string, { bg: string; text: string; dot: string }> =
  {
    Activo: {
      bg: "bg-emerald-100 dark:bg-emerald-900/20",
      text: "text-emerald-600 dark:text-emerald-400",
      dot: "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]",
    },
    Pausado: {
      bg: "bg-slate-100 dark:bg-slate-900/20",
      text: "text-slate-600 dark:text-slate-400",
      dot: "bg-slate-400",
    },
  };

export default function AdminCatalog() {
  const servicios = useStore((s) => s.servicios);
  const inicializado = useStore((s) => s.inicializado);
  const sucursalActivaId = useStore((s) => s.sucursalActivaId);
  const { mostrarToast } = useToast();

  // Revalida el catálogo al montar y al cambiar de sucursal (el backend
  // invalida su caché en cada mutación; aquí se refresca el estado local).
  useEffect(() => {
    void cargarServicios();
  }, [sucursalActivaId]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "all" | "activo" | "pausado"
  >("all");
  const [operationError, setOperationError] = useState<string | null>(null);

  // Right Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);

  // Form Fields State
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("Estética Masculina");
  const [formPrice, setFormPrice] = useState<number>(35000);
  const [formDuration, setFormDuration] = useState<number>(30);
  const [formStatus, setFormStatus] = useState<"Activo" | "Pausado">("Activo");
  const [formImagenes, setFormImagenes] = useState<string[]>([]);

  // Estado de carga para evitar doble clic / reenvíos concurrentes
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handle delete
  const handleDelete = async (id: string) => {
    setOperationError(null);
    try {
      await eliminarServicio(id);
      mostrarToast("Servicio eliminado correctamente.", "exito");
    } catch (err) {
      mostrarToast(
        mensajeDeError(err, "No se pudo eliminar el servicio."),
        "error",
      );
    }
  };

  // Open drawer for adding service
  const openAddDrawer = () => {
    setEditingService(null);
    setFormName("");
    setFormCategory("Estética Masculina");
    setFormPrice(35000);
    setFormDuration(30);
    setFormStatus("Activo");
    setFormImagenes([]);
    setIsDrawerOpen(true);
  };

  // Open drawer for editing existing service
  const openEditDrawer = (svc: Service) => {
    setEditingService(svc);
    setFormName(svc.name);
    setFormCategory(svc.category);
    setFormPrice(svc.price);
    setFormDuration(svc.duration);
    setFormStatus(svc.status);
    setFormImagenes(svc.imagenes ?? []);
    setIsDrawerOpen(true);
  };

  const handleToggleStatus = (svc: Service) => {
    const actualizado: Service = {
      ...svc,
      status: svc.status === "Activo" ? "Pausado" : "Activo",
    };
    guardarServicio(actualizado)
      .then(() => mostrarToast("Estado del servicio actualizado.", "exito"))
      .catch((err) => {
        mostrarToast(
          mensajeDeError(err, "No se pudo actualizar el estado."),
          "error",
        );
      });
  };

  // Submit Drawer Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      return;
    }
    if (isSubmitting) {
      return; // Evita reenvíos concurrentes por doble clic
    }
    setOperationError(null);
    setIsSubmitting(true);

    try {
      await guardarServicio({
        id: editingService?.id,
        name: formName,
        category: formCategory,
        price: Number(formPrice),
        duration: Number(formDuration),
        status: formStatus,
        icon: editingService?.icon || "scissors",
        imagenes: formImagenes,
      });
      setIsDrawerOpen(false);
      mostrarToast(
        editingService
          ? "Servicio actualizado correctamente."
          : "Servicio creado correctamente.",
        "exito",
      );
    } catch (err) {
      if (esErrorInline(err)) {
        setOperationError(
          mensajeDeError(err, "No se pudo guardar el servicio."),
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredServices = servicios.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.category.toLowerCase().includes(searchQuery.toLowerCase());

    if (activeFilter === "activo") {
      return matchesSearch && s.status === "Activo";
    }
    if (activeFilter === "pausado") {
      return matchesSearch && s.status === "Pausado";
    }
    return matchesSearch;
  });

  return (
    <div className="min-w-0 space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 flex h-full overflow-hidden relative transition-colors duration-200">
      {/* List Container */}
      <div className="min-w-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden pr-2 custom-scrollbar">
        {/* Search and Filters bar */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 bg-surface border border-border-subtle rounded-xl shadow-sm dark:shadow-none transition-colors duration-200">
          <div className="relative col-span-1 md:col-span-3 w-full min-w-0">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted pointer-events-none">
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="Buscar servicio…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-w-0 text-base md:text-sm bg-surface border border-border-subtle rounded-xl pl-11 pr-4 py-3 font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
            />
          </div>

          <div className="flex bg-surface border border-border-subtle rounded-xl p-1 flex-col md:flex-row md:items-center gap-1">
            <button
              onClick={() => setActiveFilter("all")}
              className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition-colors active:scale-[0.95] ${
                activeFilter === "all"
                  ? "bg-white dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm dark:shadow-none"
                  : "text-text-muted hover:text-text-primary-dark dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setActiveFilter("activo")}
              className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition-colors active:scale-[0.95] ${
                activeFilter === "activo"
                  ? "bg-white dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm dark:shadow-none"
                  : "text-text-muted hover:text-text-primary-dark dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Activos
            </button>
            <button
              onClick={() => setActiveFilter("pausado")}
              className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition-colors active:scale-[0.95] ${
                activeFilter === "pausado"
                  ? "bg-white dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm dark:shadow-none"
                  : "text-text-muted hover:text-text-primary-dark dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Pausados
            </button>
          </div>

          <button
            onClick={openAddDrawer}
            className="flex w-full md:w-auto items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-4 py-3 font-semibold text-xs whitespace-nowrap transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98] md:whitespace-normal"
          >
            <Plus size={14} />
            Agregar Servicio
          </button>
        </div>

        {/* Catalog: cards mobile, table desktop */}
        {!inicializado ? (
          <AdminTableSkeleton columnas={6} />
        ) : (
          <>
            {/* VISTA TARJETAS — MÓVIL */}
            <div className="block md:hidden space-y-3">
              {filteredServices.map((svc) => {
                const estado = ESTADO_BADGE[svc.status];
                return (
                  <div
                    key={svc.id}
                    className="p-4 bg-surface border border-border-subtle rounded-xl shadow-sm dark:shadow-xl hover:bg-slate-50/80 dark:hover:bg-slate-900/10 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold flex-shrink-0">
                          ✂️
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-text-primary dark:text-slate-100 truncate">
                            {svc.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-text-muted truncate">
                            {svc.category}
                          </p>
                        </div>
                        <div className="flex-shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold ${estado.bg} ${estado.text}`}
                          >
                            {svc.status}
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          onClick={() => handleToggleStatus(svc)}
                          title="Alternar Estado"
                          className="p-2 rounded-md text-text-muted hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                        >
                          {svc.status === "Activo" ? (
                            <ToggleRight size={14} />
                          ) : (
                            <ToggleLeft size={14} />
                          )}
                        </button>
                        <button
                          onClick={() => openEditDrawer(svc)}
                          title="Editar"
                          className="p-2 rounded-md text-text-muted hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(svc.id)}
                          title="Eliminar"
                          className="p-2 rounded-md text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                      <div className="flex items-center gap-1">
                        <Hourglass size={12} className="text-text-muted" />
                        <span className="font-mono tabular-nums text-text-muted">
                          {svc.duration} min
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-1">
                        <span className="font-mono tabular-nums font-bold text-text-primary dark:text-slate-100">
                          ${svc.price.toLocaleString("es-CO")}
                        </span>
                        <span className="text-text-muted">COP</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* VISTA TABLA — ESCRITORIO */}
            <div className="hidden md:block overflow-x-auto">
              <table className="min-w-full w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-text-muted tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                    <th className="p-4 w-1/3">Nombre del Servicio</th>
                    <th className="p-4 hidden md:table-cell">Categoría</th>
                    <th className="p-4 hidden lg:table-cell">Duración</th>
                    <th className="p-4">Precio (COP)</th>
                    <th className="p-4 text-center">Estado</th>
                    <th className="p-4 w-[120px] text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle dark:divide-slate-800/30">
                  {filteredServices.map((svc) => {
                    const estado = ESTADO_BADGE[svc.status];
                    return (
                      <tr
                        key={svc.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/10 group transition-colors"
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold flex-shrink-0">
                              ✂️
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-text-primary dark:text-slate-100 truncate">
                                {svc.name}
                              </p>
                              <p className="text-[10px] text-text-muted truncate">
                                Standard Tier
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 hidden md:table-cell">
                          <span className="text-xs bg-slate-100 dark:bg-slate-900 border border-border-subtle dark:border-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 font-medium">
                            {svc.category}
                          </span>
                        </td>
                        <td className="p-4 text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 hidden lg:table-cell">
                          {svc.duration} min
                        </td>
                        <td className="p-4 text-xs font-mono font-bold text-text-primary dark:text-slate-100 tabular-nums">
                          ${svc.price.toLocaleString("es-CO")}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <span
                              className={`inline-block w-2 h-2 rounded-full ${estado.dot}`}
                            ></span>
                            <span
                              className={`text-[11px] font-bold ${estado.text}`}
                            >
                              {svc.status}
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end items-center gap-1">
                            <button
                              onClick={() => handleToggleStatus(svc)}
                              title="Alternar Estado"
                              className="p-2 rounded-md text-text-muted hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-colors"
                            >
                              {svc.status === "Activo" ? (
                                <ToggleRight size={16} />
                              ) : (
                                <ToggleLeft size={16} />
                              )}
                            </button>
                            <button
                              onClick={() => openEditDrawer(svc)}
                              title="Editar"
                              className="p-2 rounded-md text-text-muted hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(svc.id)}
                              title="Eliminar"
                              className="p-2 rounded-md text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredServices.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-xs text-text-muted"
                      >
                        No se encontraron servicios que coincidan con los
                        filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Drawer: Crear/Editar Servicio */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsDrawerOpen(false);
            }
          }}
        >
          <div className="bg-surface border border-border-subtle rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto flex flex-col animate-scale-up">
            <div className="min-w-0 p-4 sm:p-6">
              <div className="flex justify-between items-center gap-2 pb-4 border-b border-border-subtle dark:border-slate-800/80">
                <div className="flex min-w-0 items-center gap-2">
                  <Sparkles
                    size={16}
                    className="shrink-0 text-indigo-600 dark:text-indigo-400"
                  />
                  <h3 className="break-words text-sm font-bold text-text-primary dark:text-slate-100">
                    {editingService ? "Editar Servicio" : "Nuevo Servicio"}
                  </h3>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="shrink-0 p-1.5 rounded-lg text-text-muted hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-bold text-text-muted tracking-wider block">
                    Nombre del Servicio
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full min-w-0 bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base sm:text-sm font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
                    placeholder="Ej. Corte de caballero"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-bold text-text-muted tracking-wider block">
                    Categoría
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-w-0 bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base sm:text-sm font-semibold text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
                  >
                    <option value="Estética Masculina">
                      Estética Masculina
                    </option>
                    <option value="Barbería">Barbería</option>
                    <option value="Peluquería">Peluquería</option>
                    <option value="Masajes">Masajes</option>
                    <option value="Estética">Estética</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[9px] uppercase font-bold text-text-muted tracking-wider block">
                      Precio (COP)
                    </label>
                    <input
                      type="number"
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(Number(e.target.value))}
                      className="w-full min-w-0 bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base sm:text-sm font-mono font-bold text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] uppercase font-bold text-text-muted tracking-wider block">
                      Duración (min)
                    </label>
                    <input
                      type="number"
                      required
                      value={formDuration}
                      onChange={(e) => setFormDuration(Number(e.target.value))}
                      className="w-full min-w-0 bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base sm:text-sm font-mono font-bold text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
                      placeholder="30"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-bold text-text-muted tracking-wider block">
                    Estado
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) =>
                      setFormStatus(e.target.value as "Activo" | "Pausado")
                    }
                    className="w-full min-w-0 bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base sm:text-sm font-semibold text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Pausado">Pausado</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[9px] uppercase font-bold text-text-muted tracking-wider block">
                    Fotos del servicio
                  </label>
                  <UploadImagen
                    imagenesExistentes={formImagenes}
                    maxImagenes={3}
                    carpeta="optiturno/servicios"
                    onCambio={setFormImagenes}
                    etiquetaBoton="Subir fotos"
                    miniaturas
                  />
                </div>

                {operationError && (
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                    <ShieldAlert size={14} />
                    {operationError}
                  </div>
                )}

                <div className="mt-2 pt-4 border-t border-border-subtle dark:border-slate-800/80 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-xl border border-border-subtle bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800 text-text-primary dark:text-slate-300 text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98]"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-1.5">
                        <span className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                        Guardando…
                      </span>
                    ) : editingService ? (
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
    </div>
  );
}
