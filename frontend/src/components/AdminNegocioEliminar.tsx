import React, { useEffect, useState } from "react";
import { AlertTriangle, ShieldAlert, Trash2 } from "lucide-react";
import { eliminarNegocio } from "../api/negocios.api";
import type { NegocioAdminDTO } from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";

interface Props {
  negocio: NegocioAdminDTO | null;
  onCerrar: () => void;
  onEliminado: () => void;
}

// Confirmación de eliminación de un negocio.
// Ofrece dos opciones: desactivar (soft delete) o eliminar permanentemente (hard delete).
// El borrado permanente requiere escribir el nombre del comercio para confirmar.
export default function AdminNegocioEliminar({
  negocio,
  onCerrar,
  onEliminado,
}: Props) {
  const { mostrarToast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modo, setModo] = useState<"soft" | "hard">("soft");
  const [confirmText, setConfirmText] = useState("");

  useEffect(() => {
    if (negocio) {
      setDeleting(false);
      setError(null);
      setModo("soft");
      setConfirmText("");
    }
  }, [negocio]);

  if (!negocio) {
    return null;
  }

  const puedeConfirmarHard =
    modo === "hard" && confirmText.trim() === negocio.nombre;

  const handleDelete = async (permanente: boolean) => {
    setDeleting(true);
    setError(null);
    try {
      await eliminarNegocio(negocio.id, permanente);
      mostrarToast(
        permanente
          ? "Negocio eliminado permanentemente."
          : "Negocio desactivado correctamente.",
        "exito",
      );
      onEliminado();
      onCerrar();
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo eliminar el negocio."));
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCerrar();
        }
      }}
    >
      <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4 animate-scale-up">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/10 rounded-xl text-rose-600 dark:text-rose-400">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Eliminar negocio
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Elija cómo desea proceder con
              <span className="font-bold">{negocio.nombre}</span>.
            </p>
          </div>
        </div>

        {/* Selector de modo */}
        <div className="flex gap-2">
          <button
            onClick={() => setModo("soft")}
            className={`flex-1 py-2.5 rounded border text-xs font-semibold active:scale-[0.95] transition-colors ${
              modo === "soft"
                ? "bg-indigo-600 text-white border-indigo-600"
                : "bg-transparent text-slate-600 dark:text-slate-400 border-border-subtle hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            Desactivar (soft delete)
          </button>
          <button
            onClick={() => setModo("hard")}
            className={`flex-1 py-2.5 rounded border text-xs font-semibold active:scale-[0.95] transition-colors ${
              modo === "hard"
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-transparent text-slate-600 dark:text-slate-400 border-border-subtle hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Trash2 size={12} />
            Eliminar permanentemente
          </button>
        </div>

        {modo === "soft" && (
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Se desactivará
            <span className="font-bold">{negocio.nombre}</span> y todas sus
            sucursales. No aparecerá en los listados públicos, pero se conserva
            el historial.
          </p>
        )}

        {modo === "hard" && (
          <>
            <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
              <strong>Atención:</strong> esta acción es irreversible. Se
              eliminará el comercio, sus sucursales, servicios, turnos y
              profesionales asociados de la base de datos.
            </p>
            <Campo label="Escriba el nombre del comercio para confirmar">
              <input
                type="text"
                placeholder={negocio.nombre}
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                className={INPUT_CLS}
              />
            </Campo>
          </>
        )}

        {error && (
          <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            <ShieldAlert size={14} />
            {error}
          </div>
        )}
        <div className="flex gap-4 pt-2">
          <button
            type="button"
            onClick={onCerrar}
            disabled={deleting}
            className="flex-1 py-3 rounded-xl border border-border-subtle bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800 text-text-primary dark:text-slate-300 text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => handleDelete(modo === "hard")}
            disabled={deleting || (modo === "hard" && !puedeConfirmarHard)}
            className={`flex-1 py-3 rounded-xl text-sm font-bold uppercase tracking-wider transition-all shadow-md ${
              modo === "hard"
                ? "bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white shadow-rose-600/15 active:scale-[0.98] disabled:cursor-not-allowed"
                : "bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-indigo-600/15 active:scale-[0.98] disabled:cursor-not-allowed"
            }`}
          >
            {deleting
              ? modo === "hard"
                ? "Eliminando..."
                : "Desactivando..."
              : modo === "hard"
                ? "Eliminar permanentemente"
                : "Desactivar"}
          </button>
        </div>
      </div>
    </div>
  );
}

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

const INPUT_CLS =
  "w-full bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base md:text-sm font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors";
