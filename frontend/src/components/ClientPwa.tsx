import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  MapPin,
  Search,
} from "lucide-react";
import { repositorios } from "../data/index";
import type { Service, Profesional } from "../types";
import type { NegocioAdminDTO, SucursalPublicaDTO } from "../api/dto";
import { reservarTurno, listarProfesionales, useStore } from "../store";
import type { DisponibilidadDTO } from "../api/dto";
import { guardarUltimoTurno } from "../utils/ultimoTurno";
import BookingSteps from "./booking/BookingSteps";
import ServiceCard from "./booking/ServiceCard";
import ProfesionalPicker from "./booking/ProfesionalPicker";
import SlotScheduler from "./booking/SlotScheduler";
import BookingWizardSkeleton from "./skeletons/BookingWizardSkeleton";

const INPUT_CLS =
  "w-full min-w-0 bg-slate-50 dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-lg py-2.5 px-3 text-base sm:text-xs font-semibold text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-colors";

function Campo({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </span>
      {children}
    </div>
  );
}

const SACAR_HORA_24H = (hora12: string): string => {
  const [hora, minutos] = hora12
    .replace(/\s*(AM|PM)/i, "")
    .split(":")
    .map(Number);
  const esPM = /PM/i.test(hora12);
  const hora24 = esPM ? (hora % 12) + 12 : hora % 12;
  return `${String(hora24).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
};

const DIAS_LARGO = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
const MESES_CORTO = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

const fechaDesdeOffset = (
  offset: number,
): { etiqueta: string; iso: string } => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const iso = d.toISOString().slice(0, 10);
  const etiqueta = `${DIAS_LARGO[d.getDay()]}, ${MESES_CORTO[d.getMonth()]} ${d.getDate()}`;
  return { etiqueta, iso };
};

export default function ClientPwa() {
  const sesion = useStore((s) => s.sesion);
  const inicializado = useStore((s) => s.inicializado);
  const nombreNegocio = useStore((s) => s.nombreNegocio);
  const navigate = useNavigate();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  const [negocioSeleccionado, setNegocioSeleccionado] =
    useState<NegocioAdminDTO | null>(null);
  const [sucursalSeleccionada, setSucursalSeleccionada] =
    useState<SucursalPublicaDTO | null>(null);
  const [negociosPublico, setNegociosPublico] = useState<NegocioAdminDTO[]>([]);
  const [serviciosFiltrados, setServiciosFiltrados] = useState<Service[]>([]);
  const servicios = useStore((s) => s.servicios);
  const [cargandoServicios, setCargandoServicios] = useState(false);

  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [profesionales, setProfesionales] = useState<Profesional[]>([]);
  const [profesionalesCargando, setProfesionalesCargando] = useState(false);
  const [selectedProfesional, setSelectedProfesional] =
    useState<Profesional | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedDateISO, setSelectedDateISO] = useState<string>("");
  const [selectedHour, setSelectedHour] = useState<string>("");
  const [disponibilidad, setDisponibilidad] =
    useState<DisponibilidadDTO | null>(null);
  const [disponibilidadCargando, setDisponibilidadCargando] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fechas = Array.from({ length: 14 }, (_, i) => fechaDesdeOffset(i));

  // Cargar negocios públicos
  useEffect(() => {
    repositorios.negocios
      .listarNegociosPublico()
      .then((datos) => setNegociosPublico(datos.datos))
      .catch(() => setNegociosPublico([]));
  }, []);

  // Cargar servicios directamente de la API cuando cambia la sucursal
  const cargarServicios = useCallback(async (sucursalId: string) => {
    if (!sucursalId) {
      setServiciosFiltrados([]);
      return;
    }
    setCargandoServicios(true);
    try {
      const serviciosApi =
        await repositorios.servicios.listarServicios(sucursalId);
      setServiciosFiltrados(serviciosApi);
    } catch {
      setError("No pudimos cargar los servicios. Intenta de nuevo.");
      setServiciosFiltrados([]);
    } finally {
      setCargandoServicios(false);
    }
  }, []);

  // Cuando cambia el negocio: auto-seleccionar sucursal única y cargar servicios
  useEffect(() => {
    if (!negocioSeleccionado) {
      setSucursalSeleccionada(null);
      setServiciosFiltrados([]);
      return;
    }
    const sucursalesActivas =
      negocioSeleccionado.sucursales?.filter((s) => s.activo !== false) ?? [];
    if (sucursalesActivas.length === 1) {
      const unicaSucursal = sucursalesActivas[0];
      setSucursalSeleccionada(unicaSucursal);
      cargarServicios(unicaSucursal.id);
    }
  }, [negocioSeleccionado, cargarServicios]);

  // Cuando cambia la sucursal seleccionada
  useEffect(() => {
    if (!sucursalSeleccionada) {
      setServiciosFiltrados([]);
      return;
    }
    cargarServicios(sucursalSeleccionada.id);
  }, [sucursalSeleccionada, cargarServicios]);

  // Mantener compatibilidad: filtrar servicios del store por sucursal seleccionada (fallback)
  useEffect(() => {
    if (!sucursalSeleccionada || serviciosFiltrados.length > 0) {
      return;
    }
    const filtro = servicios.filter(
      (s) => s.sucursalId === sucursalSeleccionada.id,
    );
    if (filtro.length > 0) {
      setServiciosFiltrados(filtro);
    }
  }, [sucursalSeleccionada, servicios, serviciosFiltrados]);

  useEffect(() => {
    if (step !== 2) {
      return;
    }
    setProfesionalesCargando(true);
    setError(null);
    const sucursalId = sucursalSeleccionada?.id;
    if (!sucursalId) {
      setProfesionalesCargando(false);
      return;
    }
    listarProfesionales(sucursalId)
      .then((lista) => {
        setProfesionales(lista);
        if (lista.length === 1) {
          setSelectedProfesional(lista[0]);
          setStep(3);
        }
      })
      .catch(() => {
        setError("No pudimos cargar los profesionales. Intenta de nuevo.");
      })
      .finally(() => setProfesionalesCargando(false));
  }, [step, sucursalSeleccionada?.id]);

  useEffect(() => {
    if (step !== 3 || !selectedProfesional || !selectedDateISO) {
      return;
    }
    setDisponibilidadCargando(true);
    setSelectedHour("");
    setDisponibilidad(null);
    (async () => {
      try {
        const d = await repositorios.turnos.obtenerDisponibilidad(
          selectedProfesional.id,
          selectedDateISO,
        );
        setDisponibilidad(d);
      } catch {
        setDisponibilidad(null);
      } finally {
        setDisponibilidadCargando(false);
      }
    })();
  }, [step, selectedProfesional, selectedDateISO]);

  const handleElegirServicio = (svc: Service) => {
    if (!sucursalSeleccionada || svc.sucursalId !== sucursalSeleccionada.id) {
      setError("Selecciona primero una sede válida.");
      return;
    }
    setSelectedService(svc);
    setSelectedProfesional(null);
    setSelectedDate("");
    setSelectedDateISO("");
    setSelectedHour("");
    setStep(2);
  };

  const handleElegirHora = async () => {
    if (!selectedHour) {
      setError("Selecciona una hora disponible.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const clienteId = sesion?.usuario.id;
      if (!clienteId) {
        setError("Sesión no válida. Inicia sesión nuevamente.");
        return;
      }
      await reservarTurno({
        cliente_id: clienteId,
        profesional_id: selectedProfesional!.id,
        servicio_id: selectedService!.id,
        fecha: selectedDateISO,
        hora_inicio: SACAR_HORA_24H(selectedHour),
        cliente_nombre: sesion?.usuario.nombre || "",
        servicio_nombre: selectedService!.name,
        servicio_precio: selectedService!.price,
        acepto_condiciones: true,
      });
      guardarUltimoTurno({
        servicioNombre: selectedService.name,
        servicioPrecio: selectedService.price,
        servicioDuracion: selectedService.duration,
        profesionalNombre: selectedProfesional?.nombre || "—",
        hora: selectedHour,
        fecha: selectedDate,
        fechaISO: selectedDateISO,
        horaInicio: SACAR_HORA_24H(selectedHour),
      });
      navigate("/confirmacion");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo pre-reservar el turno.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const pasoAnterior = () => {
    setError(null);
    setStep((prev) => Math.max(1, prev - 1) as 1 | 2 | 3);
  };

  const infoServicio = selectedService ? (
    <div className="space-y-1 text-left">
      <span className="label-overline block">{selectedService.category}</span>
      <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-50">
        {selectedService.name}
      </h3>
      {step === 3 && selectedProfesional && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Con{" "}
          <span className="font-bold text-slate-700 dark:text-slate-200">
            {selectedProfesional.nombre}
          </span>{" "}
          — elige día y hora.
        </p>
      )}
      {step === 2 && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Elige el profesional que atenderá tu cita.
        </p>
      )}
    </div>
  ) : null;

  return (
    <div className="mx-auto w-full select-none">
      <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="relative flex flex-grow flex-col overflow-y-auto bg-slate-50 custom-scrollbar dark:bg-slate-950">
          {/* Header Bar */}
          <div className="sticky top-0 z-40 flex min-w-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/85 p-4 backdrop-blur-lg transition-colors dark:border-slate-800/80 dark:bg-slate-900/85">
            {step > 1 ? (
              <button
                onClick={pasoAnterior}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-2 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition-colors hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-slate-100"
              >
                <ArrowLeft size={15} />
                Volver
              </button>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {nombreNegocio || ""}
                </span>
              </div>
            )}
            <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-indigo-600 dark:border-indigo-500/20 dark:bg-indigo-500/15 dark:text-indigo-400">
              Reservar Cita
            </span>
          </div>

          {/* Progreso */}
          <div className="px-4 pt-4">
            <BookingSteps paso={step} />
          </div>

          {error && (
            <div
              role="alert"
              className="mx-4 mt-3 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-600 dark:text-red-400"
            >
              <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
              <p className="text-[11px] font-semibold leading-relaxed">
                {error}
              </p>
            </div>
          )}

          {step === 0 ? (
            <div className="flex flex-grow flex-col space-y-6 p-4">
              {!inicializado ? (
                <div className="flex flex-grow flex-col space-y-6 p-4">
                  <BookingWizardSkeleton />
                </div>
              ) : (
                <div className="min-w-0 bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl shadow-sm dark:shadow-xl p-4 sm:p-6">
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-6">
                    Selecciona tu negocio y sede
                  </h3>

                  {/* Selector de negocio */}
                  <div className="space-y-6">
                    <Campo label="Negocio">
                      <select
                        value={negocioSeleccionado?.id || ""}
                        onChange={(e) => {
                          const id = e.target.value;
                          const neg = negociosPublico.find((n) => n.id === id);
                          setNegocioSeleccionado(neg || null);
                          setSucursalSeleccionada(null);
                        }}
                        className={INPUT_CLS}
                      >
                        <option value="">Seleccionar negocio</option>
                        {negociosPublico.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.nombre}
                          </option>
                        ))}
                      </select>
                    </Campo>
                    {negocioSeleccionado?.logo_url && (
                      <div className="flex items-center justify-center">
                        <img
                          src={negocioSeleccionado.logo_url}
                          alt="Logo del negocio"
                          className="h-16 w-auto rounded-xl object-contain bg-slate-100 dark:bg-slate-800 border border-border-subtle"
                        />
                      </div>
                    )}
                  </div>

                  {/* Selector de sucursal */}
                  {negocioSeleccionado && (
                    <div className="space-y-4">
                      <Campo label="Sucursal">
                        <select
                          value={sucursalSeleccionada?.id || ""}
                          onChange={(e) => {
                            const id = e.target.value;
                            const suc = negocioSeleccionado.sucursales?.find(
                              (s) => s.id === id,
                            );
                            setSucursalSeleccionada(suc || null);
                          }}
                          className={INPUT_CLS}
                        >
                          <option value="">Seleccionar sede</option>
                          {negocioSeleccionado.sucursales?.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nombre}
                            </option>
                          ))}
                        </select>
                      </Campo>
                    </div>
                  )}

                  {/* Botón continuar */}
                  {negocioSeleccionado && sucursalSeleccionada && (
                    <div className="mt-6 flex justify-end">
                      <button
                        onClick={() => setStep(1)}
                        className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 sm:py-2 rounded-lg font-bold text-xs uppercase tracking-wider"
                      >
                        Seleccionar y continuar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* STEP 1: CATÁLOGO DE SERVICIOS */}
              {step === 1 && (
                <div className="flex flex-grow flex-col space-y-6 p-4">
                  {!inicializado ? (
                    <div className="flex flex-grow flex-col space-y-6 p-4">
                      <BookingWizardSkeleton />
                    </div>
                  ) : (
                    <>
                      <div className="relative flex h-28 flex-col justify-end overflow-hidden rounded-2xl border border-indigo-400/20 bg-gradient-to-r from-indigo-600 to-purple-600 p-4 shadow-sm dark:border-slate-800 dark:from-purple-900 dark:to-slate-950">
                        <div className="relative z-20 space-y-1">
                          <div className="flex items-center">
                            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold text-white">
                              {serviciosFiltrados.length} servicios disponibles
                            </span>
                            <span className="pl-2 text-[9px] font-bold text-white/90">
                              Agenda en tiempo real
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-semibold leading-none text-white">
                            {negocioSeleccionado?.nombre || "Negocio"}
                          </h3>
                          <p className="flex items-center gap-1 text-[10px] text-indigo-100 dark:text-slate-300">
                            <MapPin size={10} />
                            {sucursalSeleccionada?.nombre || "Seleccionar sede"}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <span className="label-overline block">
                          Servicios Disponibles
                        </span>

                        {/* Estado de carga */}
                        {cargandoServicios ? (
                          <div className="space-y-4">
                            {[...Array(3)].map((_, i) => (
                              <div
                                key={i}
                                className="h-24 bg-slate-200 dark:bg-slate-700 rounded-lg animate-pulse"
                              />
                            ))}
                          </div>
                        ) : serviciosFiltrados.length === 0 ? (
                          /* Estado vacío explícito */
                          <div className="flex flex-col items-center justify-center py-12 text-center">
                            <div className="w-16 h-16 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center mb-3">
                              <Search className="w-8 h-8 text-slate-400" />
                            </div>
                            <h4 className="text-lg font-bold text-slate-900 dark:text-slate-50 mb-2">
                              No hay servicios disponibles
                            </h4>
                            <p className="text-slate-500 dark:text-slate-400 max-w-xs">
                              Este comercio aún no ha configurado servicios para
                              reservar. Por favor, vuelve más tarde o contacta
                              directamente.
                            </p>
                          </div>
                        ) : (
                          /* Lista de servicios */
                          <div className="space-y-3">
                            {serviciosFiltrados.map((svc) => (
                              <ServiceCard
                                key={svc.id}
                                svc={svc}
                                onSelect={handleElegirServicio}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
              {/* STEP 2: SELECT PROFESSIONAL */}
              {step === 2 && (
                <div className="flex flex-grow flex-col space-y-6 p-4 text-left">
                  {infoServicio}
                  <ProfesionalPicker
                    profesionales={profesionales}
                    cargando={profesionalesCargando}
                    seleccionado={selectedProfesional}
                    onSelect={setSelectedProfesional}
                  />
                  <div className="mt-auto flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800/80">
                    <button
                      disabled={!selectedProfesional}
                      onClick={() => setStep(3)}
                      className="btn btn-primary py-2 px-4"
                    >
                      Continuar
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              )}
              {/* STEP 3: SELECT DATE AND HOUR SLOT */}
              {step === 3 && (
                <div className="flex flex-grow flex-col space-y-6 p-4 text-left">
                  {infoServicio}
                  <SlotScheduler
                    disponibilidad={disponibilidad}
                    cargando={disponibilidadCargando}
                    fechas={fechas}
                    fechaSeleccionadaISO={selectedDateISO}
                    horaSeleccionada={selectedHour}
                    onSelectFecha={(iso, etiqueta) => {
                      setSelectedDate(etiqueta);
                      setSelectedDateISO(iso);
                    }}
                    onSelectHora={setSelectedHour}
                  />
                  <div className="mt-auto flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={handleElegirHora}
                      disabled={!selectedHour}
                      className="btn btn-primary py-2 px-4"
                    >
                      {isSubmitting ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                      ) : (
                        <>
                          Continuar
                          <ArrowRight size={12} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
