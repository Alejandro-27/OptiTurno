import React, { useState } from "react";
import { Clock, ChevronDown, ChevronUp } from "lucide-react";
import type { Service } from "../../types";

interface Props {
  svc: Service;
  onSelect: (svc: Service) => void;
}

/** Card de servicio del catálogo de reserva (design.md §6.2). */
export default function ServiceCard({ svc, onSelect }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [imagenActiva, setImagenActiva] = useState(svc.imagenes?.[0] || null);

  const tieneImagen = svc.imagenes && svc.imagenes.length > 0;
  const cantidadImagenes = svc.imagenes?.length ?? 0;

  return (
    <div
      className="card flex flex-row items-stretch justify-between gap-3 overflow-hidden min-w-0
                 shadow-sm transition-all hover:border-slate-300 dark:hover:border-slate-700 p-4"
    >
      {/* Columna izquierda: contenido */}
      <div className="flex-1 min-w-0 flex flex-col justify-between p-4">
        {/* Header del servicio */}
        <div>
          <span className="inline-block rounded border border-indigo-500/10 bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 mb-1.5">
            {svc.category}
          </span>
          <h4 className="text-xs font-bold leading-snug text-slate-900 dark:text-slate-50 mb-1">
            {svc.name}
          </h4>
          <div className="flex items-center gap-3 text-[10px] text-slate-500 dark:text-slate-400 mb-2">
            <span className="flex items-center gap-0.5">
              <Clock size={10} /> {svc.duration} min
            </span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
              ${svc.price.toLocaleString("es-CO")} COP
            </span>
          </div>
        </div>

        {/* Footer: botón Agendar + disparador */}
        <div className="flex items-center gap-2 mt-auto">
          {/* Botón ver galería (solo si hay 2+ imágenes) */}
          {tieneImagen && cantidadImagenes > 1 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-lg border border-border-subtle dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {expanded ? (
                <>
                  <ChevronUp size={10} />
                  <span>Ocultar</span>
                </>
              ) : (
                <>
                  <ChevronDown size={10} />
                  <span>Galería</span>
                </>
              )}
            </button>
          )}

          {/* Botón Agendar - siempre visible */}
          <button
            onClick={() => onSelect(svc)}
            className="btn btn-primary px-3 py-1 flex-shrink-0 min-w-[70px] sm:w-auto"
          >
            Agendar
          </button>
        </div>
      </div>

      {/* Columna derecha: miniatura de imagen */}
      {tieneImagen && (
        <div className="w-28 sm:w-40 md:w-48 shrink-0 self-stretch">
          <img
            src={imagenActiva || svc.imagenes?.[0]}
            alt={svc.name}
            className="h-full w-full object-cover object-top"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = "none";
            }}
          />
        </div>
      )}

      {/* Acordeón de galería mobile */}
      {expanded && (
        <div className="md:hidden absolute inset-x-4 bottom-4 top-auto mb-4 p-3 pt-0 border-t border-border-subtle dark:border-slate-800 bg-white dark:bg-slate-900 rounded-b-lg shadow-lg">
          {/* Galería de imágenes */}
          {tieneImagen && cantidadImagenes > 1 && (
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                Galería
              </span>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {svc.imagenes?.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setImagenActiva(img)}
                    className={`flex-shrink-0 w-10 h-10 rounded-lg overflow-hidden border-2 transition-colors ${
                      imagenActiva === img
                        ? "border-indigo-500"
                        : "border-border-subtle dark:border-slate-800"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${svc.name} ${idx + 1}`}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Información adicional */}
          <div className="flex items-center gap-4 text-[10px] text-slate-500 dark:text-slate-400 mb-2">
            <span className="flex items-center gap-0.5">
              <Clock size={10} /> {svc.duration} min
            </span>
            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
              ${svc.price.toLocaleString("es-CO")} COP
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
