import React, { useState, useRef } from "react";
import {
  Sparkles,
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  ShieldAlert,
  Coins,
  Hourglass,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { Service } from "../types";
import { guardarServicio, eliminarServicio, useStore } from "../store";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";
import AdminTableSkeleton from "./skeletons/AdminTableSkeleton";

export default function AdminCatalog() {
  const servicios = useStore((s) => s.servicios);
  const inicializado = useStore((s) => s.inicializado);
  const { mostrarToast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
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
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 flex h-full overflow-hidden relative transition-colors duration-200">
      {/* List Container */}
      <div className="flex-1 space-y-6 overflow-y-auto pr-2 custom-scrollbar">
        {/* Search and Filters bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900/40 border border-border-subtle dark:border-slate-800 rounded-xl shadow-sm dark:shadow-none transition-colors duration-200">
          <div className="relative flex-1 max-w-md">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="Buscar por servicio o categoría..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg pl-10 pr-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div className="flex items-center gap-3 self-end md:self-auto">
            <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-border-subtle dark:border-slate-800">
              <button
                onClick={() => setActiveFilter("all")}
                className={`px-3 py-1 text-[11px] font-bold rounded transition-colors ${activeFilter === "all" ? "bg-white dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm dark:shadow-none" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
              >
                Todos
              </button>
              <button
                onClick={() => setActiveFilter("activo")}
                className={`px-3 py-1 text-[11px] font-bold rounded transition-colors ${activeFilter === "activo" ? "bg-white dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm dark:shadow-none" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
              >
                Activos
              </button>
              <button
                onClick={() => setActiveFilter("pausado")}
                className={`px-3 py-1 text-[11px] font-bold rounded transition-colors ${activeFilter === "pausado" ? "bg-white dark:bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm dark:shadow-none" : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}
              >
                Pausados
              </button>
            </div>

            <button
              onClick={openAddDrawer}
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 font-semibold text-xs transition-all shadow-md shadow-indigo-600/15 active:scale-95"
            >
              <Plus size={14} />
              Agregar Servicio
            </button>
          </div>
        </div>

        {/* Catalog Table */}
        {!inicializado ? (
          <AdminTableSkeleton columnas={6} />
        ) : (
          <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl overflow-hidden shadow-sm dark:shadow-xl transition-colors duration-200">
            <div className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                    <th className="p-4 w-1/3">Nombre del Servicio</th>
                    <th className="p-4 hidden md:table-cell">Categoría</th>
                    <th className="p-4 hidden lg:table-cell">Duración</th>
                    <th className="p-4">Precio (COP)</th>
                    <th className="p-4 text-center">Estado</th>
                    <th className="p-4 w-[120px] text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/30">
                  {filteredServices.map((svc) => (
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
                            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {svc.name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-medium">
                              Standard Tier
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="text-xs bg-slate-100 dark:bg-slate-900 border border-border-subtle dark:border-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-350 font-medium">
                          {svc.category}
                        </span>
                      </td>
                      <td className="p-4 text-xs font-mono font-semibold text-slate-600 dark:text-slate-300 hidden lg:table-cell">
                        {svc.duration} min
                      </td>
                      <td className="p-4 text-xs font-mono font-bold text-slate-900 dark:text-slate-100">
                        ${svc.price.toLocaleString("es-CO")}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <span
                            className={`inline-block w-2 h-2 rounded-full ${svc.status === "Activo" ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]" : "bg-rose-500"}`}
                          ></span>
                          <span
                            className={`text-[11px] font-bold ${svc.status === "Activo" ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"}`}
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
                            className="p-1 px-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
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
                            className="p-1 px-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(svc.id)}
                            title="Eliminar"
                            className="p-1 px-1.5 rounded hover:bg-rose-50 dark:hover:bg-red-950 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredServices.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-8 text-center text-xs text-slate-500"
                      >
                        No se encontraron servicios que coincidan con los
                        filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Modal centrado: crear / editar servicio */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsDrawerOpen(false);
            }
          }}
        >
          <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md flex flex-col justify-between overflow-hidden animate-scale-up">
            <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar">
              <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <Sparkles
                    size={16}
                    className="text-indigo-600 dark:text-indigo-400"
                  />
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {editingService
                      ? "Editar Servicio"
                      : "Agregar Nuevo Servicio"}
                  </h3>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Form schema */}
              <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                    Nombre del Servicio
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Corte de Cabello Signature"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                    Categoría
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors cursor-pointer"
                  >
                    <option value="Estética Masculina">
                      Estética Masculina
                    </option>
                    <option value="Cuidado de Piel">Cuidado de Piel</option>
                    <option value="Colorimetría">Colorimetría</option>
                    <option value="Estética Femenina">Estética Femenina</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1">
                      <Hourglass
                        size={10}
                        className="text-indigo-600 dark:text-indigo-400"
                      />
                      Duración (min)
                    </label>
                    <input
                      type="number"
                      required
                      min={5}
                      max={360}
                      value={formDuration}
                      onChange={(e) => setFormDuration(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2.5 px-3 text-xs font-semibold font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider flex items-center gap-1">
                      <Coins
                        size={10}
                        className="text-emerald-600 dark:text-emerald-400"
                      />
                      Precio (COP)
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formPrice}
                      onChange={(e) => setFormPrice(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2.5 px-3 text-xs font-semibold font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-2">
                  <label className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider block">
                    Estado Inicial
                  </label>
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => setFormStatus("Activo")}
                      className={`flex-1 py-2 text-center rounded-lg text-xs font-bold transition-all border ${
                        formStatus === "Activo"
                          ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500"
                          : "bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 border-border-subtle dark:border-slate-800"
                      }`}
                    >
                      Activo
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormStatus("Pausado")}
                      className={`flex-1 py-2 text-center rounded-lg text-xs font-bold transition-all border ${
                        formStatus === "Pausado"
                          ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500"
                          : "bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 border-border-subtle dark:border-slate-800"
                      }`}
                    >
                      Pausado
                    </button>
                  </div>
                </div>
              </form>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/60 p-4 border-t border-border-subtle dark:border-slate-800 flex flex-col gap-3 rounded-b-2xl">
              {operationError && (
                <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
                  <ShieldAlert size={14} />
                  {operationError}
                </div>
              )}
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="flex-1 py-2.5 border border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => formRef.current?.requestSubmit()}
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-1.5">
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      Guardando...
                    </span>
                  ) : (
                    "Guardar"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
