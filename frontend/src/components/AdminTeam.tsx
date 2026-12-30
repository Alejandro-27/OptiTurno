import React, { useEffect, useState } from "react";
import {
  UserPlus,
  Users,
  Search,
  Edit3,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { cargarProfesionales, useStore } from "../store";
import type { Profesional } from "../types";
import AdminTableSkeleton from "./skeletons/AdminTableSkeleton";
import AdminTeamForm from "./AdminTeamForm";
import AdminTeamEliminar from "./AdminTeamEliminar";

export default function AdminTeam() {
  const profesionales = useStore((s) => s.profesionales);
  const sucursalActivaId = useStore((s) => s.sucursalActivaId);
  const inicializado = useStore((s) => s.inicializado);

  // Revalida el equipo al montar y al cambiar de sucursal (sin F5).
  useEffect(() => {
    void cargarProfesionales();
  }, [sucursalActivaId]);

  const [searchQuery, setSearchQuery] = useState("");

  const [formAbierto, setFormAbierto] = useState(false);
  const [editingProf, setEditingProf] = useState<Profesional | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Profesional | null>(null);

  const openAddDrawer = () => {
    setEditingProf(null);
    setFormAbierto(true);
  };

  const openEditDrawer = (prof: Profesional) => {
    setEditingProf(prof);
    setFormAbierto(true);
  };

  const filtered = profesionales.filter((p) => {
    const q = searchQuery.toLowerCase();
    return (
      p.nombre.toLowerCase().includes(q) ||
      (p.especialidad || "").toLowerCase().includes(q) ||
      (p.email || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-w-0 space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 flex h-full overflow-hidden relative transition-colors duration-200">
      <div className="min-w-0 flex-1 space-y-6 overflow-y-auto overflow-x-hidden pr-2 custom-scrollbar">
        {sucursalActivaId && profesionales.length === 0 && (
          <div className="flex items-start gap-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            <span className="min-w-0 break-words">
              Aún no hay profesionales. Agrega el primero para habilitar
              reservas.
            </span>
          </div>
        )}

        {/* Header + acción */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 bg-surface border border-border-subtle rounded-xl shadow-sm dark:shadow-xl transition-colors duration-200 md:flex-nowrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 p-2.5 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
              <Users size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="break-words text-sm font-bold text-text-primary dark:text-slate-100">
                Equipo de profesionales
              </h3>
              <p className="break-words text-[10px] text-text-muted">
                {sucursalActivaId
                  ? `${profesionales.length} profesional(es) activos en tu sucursal`
                  : "Sin sucursal activa asignada"}
              </p>
            </div>
          </div>
          <button
            onClick={openAddDrawer}
            disabled={!sucursalActivaId}
            className="flex w-full md:w-auto shrink-0 items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl px-4 py-3 font-semibold text-xs whitespace-nowrap transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98] md:whitespace-normal"
          >
            <UserPlus size={14} />
            Agregar Profesional
          </button>
        </div>

        {!inicializado ? (
          <AdminTableSkeleton columnas={4} />
        ) : (
          <div className="min-w-0 bg-surface border border-border-subtle rounded-xl shadow-sm dark:shadow-xl transition-colors duration-200">
            {/* Search */}
            <div className="relative w-full min-w-0 p-4 border-b border-border-subtle dark:border-slate-800/80">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-muted pointer-events-none">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Buscar profesional…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full min-w-0 truncate text-base md:text-sm bg-surface border border-border-subtle rounded-xl pl-10 pr-3 py-3 font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors"
              />
            </div>

            {/* VISTA TARJETAS — MÓVIL */}
            <div className="block md:hidden space-y-3">
              {filtered.map((p) => (
                <div
                  key={p.id}
                  className="p-4 bg-surface border border-border-subtle rounded-xl shadow-sm dark:shadow-xl hover:bg-slate-50/80 dark:hover:bg-slate-900/10 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold flex-shrink-0">
                        {p.nombre
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-text-primary dark:text-slate-100 truncate">
                          {p.nombre}
                        </p>
                        <p className="mt-0.5 text-[10px] text-text-muted truncate">
                          {p.especialidad || "Sin especialidad"}
                        </p>
                        {p.email && (
                          <p className="mt-0.5 text-[10px] text-text-muted font-mono tabular-nums truncate">
                            {p.email}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        onClick={() => openEditDrawer(p)}
                        title="Editar"
                        className="p-2 rounded-md text-text-muted hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => setPendingDelete(p)}
                        title="Eliminar"
                        className="p-2 rounded-md text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {filtered.length === 0 && (
                <div className="p-8 text-center text-xs text-text-muted">
                  {profesionales.length === 0
                    ? "Aún no hay profesionales registrados para esta sucursal."
                    : "No se encontraron profesionales que coincidan con los filtros."}
                </div>
              )}
            </div>

            {/* VISTA TABLA — ESCRITORIO */}
            <div className="hidden md:block overflow-x-auto">
              <table className="min-w-full w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-text-muted tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                    <th className="p-4 w-1/3">Profesional</th>
                    <th className="p-4 hidden md:table-cell">Especialidad</th>
                    <th className="p-4 hidden lg:table-cell">Email</th>
                    <th className="p-4 w-[120px] text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle dark:divide-slate-800/30">
                  {filtered.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/10 group transition-colors"
                    >
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold flex-shrink-0">
                            {p.nombre
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-text-primary dark:text-slate-100 truncate">
                              {p.nombre}
                            </p>
                            <p className="text-[10px] text-text-muted truncate">
                              {p.especialidad || "Sin especialidad"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 hidden md:table-cell">
                        <span className="text-xs bg-slate-100 dark:bg-slate-900 border border-border-subtle dark:border-slate-800 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 font-medium">
                          {p.especialidad || "—"}
                        </span>
                      </td>
                      <td className="p-4 hidden lg:table-cell text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                        {p.email || "—"}
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        <div className="flex gap-1">
                          <button
                            onClick={() => openEditDrawer(p)}
                            title="Editar"
                            className="p-2 rounded-md text-text-muted hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            onClick={() => setPendingDelete(p)}
                            title="Eliminar"
                            className="p-2 rounded-md text-text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-xs text-text-muted"
                      >
                        {profesionales.length === 0
                          ? "Aún no hay profesionales registrados para esta sucursal."
                          : "No se encontraron profesionales que coincidan con los filtros."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <AdminTeamForm
        abierto={formAbierto}
        profesional={editingProf}
        onCerrar={() => setFormAbierto(false)}
      />
      <AdminTeamEliminar
        profesional={pendingDelete}
        onCerrar={() => setPendingDelete(null)}
      />
    </div>
  );
}
