import React, { useState, useEffect } from "react";
import {
  Save,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  Coffee,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import { DayAvailability } from "../types";
import {
  guardarDisponibilidad,
  guardarHorarioEmpleado,
  cargarHorarioEmpleado,
  useStore,
} from "../store";
import AdminAusencias from "./AdminAusencias";
import { useToast } from "../contexts/toast";
import { mensajeDeError } from "../api/dto";

export default function AdminAvailability() {
  const schedule = useStore((s) => s.equipo);
  const sesion = useStore((s) => s.sesion);
  const esEmpleado = sesion?.usuario.rol === "empleado";
  const [isLoading, setIsLoading] = useState(false);
  const { mostrarToast } = useToast();

  // El empleado edita su propia semana laboral; los dueños la sucursal completa
  const guardar = (nuevo: DayAvailability[]) =>
    esEmpleado ? guardarHorarioEmpleado(nuevo) : guardarDisponibilidad(nuevo);

  useEffect(() => {
    if (esEmpleado) {
      cargarHorarioEmpleado().catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleDay = (day: string) => {
    guardar(
      schedule.map((item) =>
        item.day === day ? { ...item, enabled: !item.enabled } : item,
      ),
    ).catch((err) => {
      mostrarToast(
        mensajeDeError(err, "No se pudo actualizar la disponibilidad."),
        "error",
      );
    });
  };

  const handleValueChange = (
    day: string,
    field: keyof DayAvailability,
    value: string,
  ) => {
    guardar(
      schedule.map((item) =>
        item.day === day ? { ...item, [field]: value } : item,
      ),
    ).catch((err) => {
      mostrarToast(
        mensajeDeError(err, "No se pudo actualizar la disponibilidad."),
        "error",
      );
    });
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await guardar(schedule);
      mostrarToast("Disponibilidad guardada correctamente.", "exito");
    } catch (err) {
      mostrarToast(
        mensajeDeError(err, "No se pudo guardar la disponibilidad."),
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getCardClass = (enabled: boolean, index: number): string => {
    const base =
      "min-w-0 p-4 md:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 transition-colors";
    const par = index % 2 === 0;
    if (enabled) {
      return `${base} ${
        par
          ? "bg-white dark:bg-slate-950/20"
          : "bg-slate-50 dark:bg-slate-900/40"
      }`;
    }
    return `${base} ${
      par
        ? "bg-slate-100 dark:bg-slate-900/50"
        : "bg-slate-200/70 dark:bg-slate-800/50"
    }`;
  };

  const getStatusClass = (enabled: boolean): string => {
    if (enabled) {
      return "text-emerald-600 dark:text-emerald-400";
    }
    return "text-rose-600 dark:text-rose-400";
  };

  const getInputClass = (): string => {
    return "min-w-0 w-full bg-surface border border-border-subtle rounded-xl py-2 sm:py-2.5 px-2 sm:px-3 pl-7 sm:pl-8 text-base sm:text-sm font-mono font-semibold tabular-nums text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 min-h-[44px] transition-colors";
  };

  const getToggleClass = (enabled: boolean): string => {
    if (enabled) {
      return "text-emerald-500 cursor-pointer";
    }
    return "text-slate-500 dark:text-slate-600 cursor-pointer";
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 flex flex-col relative pb-12 transition-colors duration-200">
      {/* Header card with alert block */}
      <div className="min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 shadow-sm dark:shadow-xl space-y-4 transition-colors duration-200">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400 mt-1 shrink-0">
            <Sparkles size={18} className="animate-pulse" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Define Tu Disponibilidad Laboral
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Configura tus jornadas laborales y franjas de almuerzo o descanso.
              Estos límites se exportan automáticamente a tus canales de
              agendamiento y plataformas de reservas instantáneas.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-amber-500/10 border border-amber-500/20 p-3 rounded-lg text-amber-600 dark:text-amber-500 animate-fade-in">
          <AlertTriangle size={16} className="shrink-0" />
          <p className="text-[11px] font-semibold leading-relaxed">
            Nota: Al pausar un día laborable, se cancelarán las sugerencias
            automáticas de bloques para ese día en el calendario de clientes.
          </p>
        </div>
      </div>

      {/* Working Matrix */}
      <div className="min-w-0 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm dark:shadow-xl transition-colors duration-200">
        <div className="p-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <span className="text-xs uppercase tracking-wider font-bold text-slate-700 dark:text-slate-300">
            Horarios Operacionales por Día
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
            {esEmpleado ? "Modo: Mi Semana" : "Modo: Semana Estándar"}
          </span>
        </div>

        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/60">
          {schedule.map((slot, index) => {
            const enabled = slot.enabled;
            const cardClass = getCardClass(enabled, index);
            const statusClass = getStatusClass(enabled);
            const toggleClass = getToggleClass(enabled);
            const opacity = enabled ? "" : "opacity-50";

            return (
              <div key={slot.day} className={cardClass}>
                {/* Day info name & status check */}
                <div className="flex items-center justify-between pointer-events-auto w-full gap-3 md:w-auto md:justify-start md:shrink-0">
                  <button
                    onClick={() => handleToggleDay(slot.day)}
                    className={`flex items-center flex-shrink-0 ${toggleClass}`}
                  >
                    {enabled ? (
                      <ToggleRight size={24} />
                    ) : (
                      <ToggleLeft size={24} />
                    )}
                  </button>
                  <div className="flex-shrink-0">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {slot.day}
                    </h4>
                    <p
                      className={`text-[10px] font-semibold uppercase tracking-wider ${statusClass}`}
                    >
                      {enabled ? "Abierto" : "No Laborable"}
                    </p>
                  </div>
                </div>

                {/* Work shift bounds */}
                <div
                  className={`mt-1 md:mt-0 w-full md:w-auto flex flex-row items-center gap-1.5 sm:gap-2 select-none ${opacity}`}
                >
                  <span className="text-[10px] sm:text-xs uppercase tracking-normal sm:tracking-wider font-bold text-slate-500 dark:text-slate-400 flex-shrink-0 w-[72px]">
                    Turno:
                  </span>
                  <div className="flex min-w-0 items-center gap-1 sm:gap-1.5 flex-1 select-none">
                    <div className="relative min-w-0 flex-1">
                      <span className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center text-slate-400 dark:text-slate-600 pointer-events-none">
                        <Sun size={12} />
                      </span>
                      <input
                        type="text"
                        disabled={!enabled}
                        value={slot.openTime}
                        onChange={(e) =>
                          handleValueChange(
                            slot.day,
                            "openTime",
                            e.target.value,
                          )
                        }
                        className={getInputClass()}
                      />
                    </div>
                    <span className="text-xs text-slate-400 dark:text-slate-600 font-bold">
                      -
                    </span>
                    <div className="relative min-w-0 flex-1">
                      <span className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center text-slate-400 dark:text-slate-600 pointer-events-none">
                        <Moon size={12} />
                      </span>
                      <input
                        type="text"
                        disabled={!enabled}
                        value={slot.closeTime}
                        onChange={(e) =>
                          handleValueChange(
                            slot.day,
                            "closeTime",
                            e.target.value,
                          )
                        }
                        className={getInputClass()}
                      />
                    </div>
                  </div>
                </div>

                {/* Rest shift bounds */}
                <div
                  className={`mt-1 md:mt-0 w-full md:w-auto flex flex-row items-center gap-1.5 sm:gap-2 select-none ${opacity}`}
                >
                  <span className="text-[10px] sm:text-xs uppercase tracking-normal sm:tracking-wider font-bold text-slate-500 dark:text-slate-400 flex-shrink-0 w-[72px] flex items-center gap-0.5">
                    <Coffee size={10} className="shrink-0 text-amber-500" />
                    Almuerzo:
                  </span>
                  <div className="flex min-w-0 items-center gap-1 sm:gap-1.5 flex-1">
                    <input
                      type="text"
                      disabled={!enabled}
                      value={slot.restStart}
                      onChange={(e) =>
                        handleValueChange(slot.day, "restStart", e.target.value)
                      }
                      className={getInputClass()}
                    />
                    <span className="text-xs text-slate-400 dark:text-slate-600 font-bold">
                      -
                    </span>
                    <input
                      type="text"
                      disabled={!enabled}
                      value={slot.restEnd}
                      onChange={(e) =>
                        handleValueChange(slot.day, "restEnd", e.target.value)
                      }
                      className={getInputClass()}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Control row */}
      <div className="flex justify-end p-2">
        <button
          onClick={handleSave}
          disabled={isLoading}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 py-3 font-semibold text-xs uppercase tracking-wider transition-all disabled:opacity-50 shadow-lg shadow-indigo-600/15 active:scale-[0.98] w-full md:w-auto"
        >
          {isLoading ? (
            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
          ) : (
            <Save size={14} />
          )}
          {isLoading ? "Sincronizando..." : "Guardar Configuración de Horas"}
        </button>
      </div>

      {/* Ausencias y vacaciones: se reflejan en el cliente al instante */}
      {esEmpleado && <AdminAusencias />}
    </div>
  );
}
