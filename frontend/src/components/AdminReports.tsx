import { useEffect, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  FileSpreadsheet,
  FileText,
  Receipt,
  TrendingUp,
  UserX,
  XCircle,
} from "lucide-react";
import { obtenerInformeKpi } from "../api/informes.api";
import type { InformeKpiDTO } from "../api/informes.api";
import { useStore } from "../store";
import { esErrorInline, mensajeDeError } from "../api/dto";

const ETIQUETA_ESTADO: Record<string, string> = {
  confirmado: "Confirmado",
  pendiente_pago: "Pendiente de pago",
  cancelado: "Cancelado",
  completado: "Completado",
  no_asistio: "No asistió",
  reagendado: "Reagendado",
  pendiente_reagendamiento: "Pendiente de reagendar",
};

const ESTADOS_FILTRO = [
  "confirmado",
  "completado",
  "cancelado",
  "no_asistio",
  "pendiente_pago",
];

const hoyISO = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const inicioMesISO = (): string => hoyISO().slice(0, 8) + "01";

const haceNDiasISO = (n: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatearMoneda = (n: number): string => `$${n.toLocaleString("es-CO")}`;

const INPUT_CLS =
  "w-full min-w-0 bg-surface border border-border-subtle rounded-xl py-2.5 px-3 text-base md:text-sm font-semibold text-text-primary focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors";

export default function AdminReports() {
  const profesionales = useStore((s) => s.profesionales);
  const nombreNegocio = useStore((s) => s.nombreNegocio);

  const [fechaInicio, setFechaInicio] = useState(inicioMesISO());
  const [fechaFin, setFechaFin] = useState(hoyISO());
  const [profesionalId, setProfesionalId] = useState("");
  const [estado, setEstado] = useState("");

  const [informe, setInforme] = useState<InformeKpiDTO | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    setError(null);
    obtenerInformeKpi({
      fecha_inicio: fechaInicio || undefined,
      fecha_fin: fechaFin || undefined,
      profesional_id: profesionalId || undefined,
      estado: estado || undefined,
    })
      .then((datos) => {
        if (vivo) {
          setInforme(datos);
        }
      })
      .catch((err) => {
        if (vivo) {
          setInforme(null);
          setError(
            esErrorInline(err)
              ? mensajeDeError(err, "No se pudo generar el informe.")
              : "No se pudo generar el informe. Intenta de nuevo.",
          );
        }
      })
      .finally(() => {
        if (vivo) {
          setCargando(false);
        }
      });
    return () => {
      vivo = false;
    };
  }, [fechaInicio, fechaFin, profesionalId, estado]);

  const negocio = nombreNegocio || "Mi Comercio";
  const resumen = informe?.resumen;

  // xlsx/jspdf son pesados: se descargan solo cuando el admin exporta.
  const exportar = async (tipo: "xlsx" | "pdf") => {
    if (!informe) {
      return;
    }
    const { exportarPdf, exportarXlsx } =
      await import("../utils/exportInformes");
    if (tipo === "xlsx") {
      exportarXlsx(informe, negocio, fechaInicio, fechaFin);
    } else {
      exportarPdf(informe, negocio, fechaInicio, fechaFin);
    }
  };

  const kpis = [
    {
      etiqueta: "Ventas del período",
      valor: resumen ? formatearMoneda(resumen.ventasTotales) : "—",
      icono: TrendingUp,
      color: "text-emerald-600 dark:text-emerald-400",
      fondo: "bg-emerald-500/10",
    },
    {
      etiqueta: "Completados",
      valor: resumen ? String(resumen.completados) : "—",
      icono: Receipt,
      color: "text-indigo-600 dark:text-indigo-400",
      fondo: "bg-indigo-500/10",
    },
    {
      etiqueta: "Cancelaciones",
      valor: resumen ? String(resumen.cancelados) : "—",
      icono: XCircle,
      color: "text-red-600 dark:text-red-400",
      fondo: "bg-red-500/10",
    },
    {
      etiqueta: "No asistencias",
      valor: resumen ? String(resumen.noAsistencias) : "—",
      icono: UserX,
      color: "text-amber-600 dark:text-amber-400",
      fondo: "bg-amber-500/10",
    },
    {
      etiqueta: "Total reservas",
      valor: resumen ? String(resumen.totalReservas) : "—",
      icono: CalendarDays,
      color: "text-sky-600 dark:text-sky-400",
      fondo: "bg-sky-500/10",
    },
    {
      etiqueta: "Ticket promedio",
      valor: resumen ? formatearMoneda(resumen.ticketPromedio) : "—",
      icono: BarChart3,
      color: "text-violet-600 dark:text-violet-400",
      fondo: "bg-violet-500/10",
    },
  ];

  const atajos = [
    {
      etiqueta: "Hoy",
      aplicar: () => {
        setFechaInicio(hoyISO());
        setFechaFin(hoyISO());
      },
    },
    {
      etiqueta: "Últimos 7 días",
      aplicar: () => {
        setFechaInicio(haceNDiasISO(6));
        setFechaFin(hoyISO());
      },
    },
    {
      etiqueta: "Este mes",
      aplicar: () => {
        setFechaInicio(inicioMesISO());
        setFechaFin(hoyISO());
      },
    },
  ];

  return (
    <div className="min-w-0 space-y-6 animate-fade-in text-slate-800 dark:text-slate-100">
      {/* Header + exportación */}
      <div className="flex min-w-0 flex-col md:flex-row md:items-center md:justify-between gap-3 p-4 bg-surface border border-border-subtle rounded-xl shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 p-2.5 bg-indigo-500/10 rounded-xl text-indigo-600 dark:text-indigo-400">
            <BarChart3 size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="break-words text-sm font-bold text-text-primary">
              Informes y KPIs
            </h3>
            <p className="break-words text-[10px] text-text-muted">
              Rendimiento de turnos de {negocio}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void exportar("xlsx")}
            disabled={!informe}
            className="flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-3 py-2.5 text-xs font-bold text-text-primary hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <FileSpreadsheet size={14} />
            Exportar XLSX
          </button>
          <button
            type="button"
            onClick={() => void exportar("pdf")}
            disabled={!informe}
            className="flex flex-1 md:flex-none items-center justify-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2.5 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-indigo-600/15 transition-colors"
          >
            <FileText size={14} />
            Exportar PDF
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="min-w-0 p-4 bg-surface border border-border-subtle rounded-xl shadow-sm space-y-4">
        <div className="flex flex-wrap gap-2">
          {atajos.map((a) => (
            <button
              key={a.etiqueta}
              type="button"
              onClick={a.aplicar}
              className="px-3 py-1.5 rounded-lg border border-border-subtle text-[10px] font-bold text-text-primary hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
            >
              {a.etiqueta}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
              Desde
            </label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
              Hasta
            </label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
              Profesional (opcional)
            </label>
            <select
              value={profesionalId}
              onChange={(e) => setProfesionalId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Todos</option>
              {profesionales.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-bold text-text-muted tracking-wider block">
              Estado (opcional)
            </label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">Todos</option>
              {ESTADOS_FILTRO.map((e) => (
                <option key={e} value={e}>
                  {ETIQUETA_ESTADO[e] || e}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[11px] font-semibold text-red-600 dark:text-red-400"
        >
          {error}
        </div>
      )}

      {/* Tarjetas KPI */}
      <div className="grid min-w-0 grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {kpis.map((k) => (
          <div
            key={k.etiqueta}
            className="min-w-0 rounded-xl border border-border-subtle bg-white p-3 sm:p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              <span
                className={`shrink-0 rounded-lg ${k.fondo} p-1.5 ${k.color}`}
              >
                <k.icono size={14} />
              </span>
              <span className="min-w-0 truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {k.etiqueta}
              </span>
            </div>
            <p
              className={`mt-2 break-words text-lg sm:text-2xl font-bold ${cargando ? "text-slate-300 dark:text-slate-700" : k.color}`}
            >
              {cargando ? "…" : k.valor}
            </p>
          </div>
        ))}
      </div>

      {/* Detalle: tarjetas en móvil, tabla en desktop */}
      <div className="min-w-0 bg-surface border border-border-subtle rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border-subtle dark:border-slate-800/80">
          <span className="label-overline block">
            Detalle de turnos ({informe?.turnos.length ?? 0})
          </span>
        </div>

        {/* Móvil: lista de tarjetas (sin scroll horizontal) */}
        <div className="block md:hidden divide-y divide-border-subtle dark:divide-slate-800/50">
          {informe?.turnos.map((t) => (
            <div key={t.id} className="p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-xs font-bold text-text-primary">
                  {t.servicio}
                </p>
                <span className="shrink-0 font-mono font-bold text-xs text-text-primary">
                  {formatearMoneda(t.precio)}
                </span>
              </div>
              <p className="text-[10px] text-text-muted">
                {t.fecha} · {t.hora_inicio} - {t.hora_fin} ·{" "}
                {ETIQUETA_ESTADO[t.estado] || t.estado}
              </p>
              <p className="text-[10px] text-text-muted truncate">
                {t.cliente} · {t.profesional}
              </p>
            </div>
          ))}
          {informe && informe.turnos.length === 0 && (
            <p className="p-8 text-center text-xs text-text-muted">
              No hay turnos en el rango seleccionado.
            </p>
          )}
        </div>

        {/* Desktop: tabla */}
        <div className="hidden md:block overflow-x-auto">
          <table className="min-w-full w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 text-[10px] uppercase font-bold text-text-muted tracking-wider border-b border-border-subtle dark:border-slate-800/80">
                <th className="p-4">Fecha</th>
                <th className="p-4">Horario</th>
                <th className="p-4">Servicio</th>
                <th className="p-4">Precio</th>
                <th className="p-4">Estado</th>
                <th className="p-4">Cliente</th>
                <th className="p-4">Profesional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle dark:divide-slate-800/30">
              {informe?.turnos.map((t) => (
                <tr
                  key={t.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/10 transition-colors"
                >
                  <td className="p-4 text-xs font-semibold text-text-primary whitespace-nowrap">
                    {t.fecha}
                  </td>
                  <td className="p-4 text-xs font-mono text-text-muted whitespace-nowrap">
                    {t.hora_inicio} - {t.hora_fin}
                  </td>
                  <td className="p-4 text-xs font-bold text-text-primary">
                    {t.servicio}
                  </td>
                  <td className="p-4 text-xs font-mono font-bold text-text-primary whitespace-nowrap">
                    {formatearMoneda(t.precio)}
                  </td>
                  <td className="p-4 text-[11px] font-bold text-text-muted whitespace-nowrap">
                    {ETIQUETA_ESTADO[t.estado] || t.estado}
                  </td>
                  <td className="p-4 text-xs text-text-muted">{t.cliente}</td>
                  <td className="p-4 text-xs text-text-muted">
                    {t.profesional}
                  </td>
                </tr>
              ))}
              {informe && informe.turnos.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="p-8 text-center text-xs text-text-muted"
                  >
                    No hay turnos en el rango seleccionado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
