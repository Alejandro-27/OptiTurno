import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldAlert,
  X,
  Globe,
  MapPin,
  Phone,
  FileText,
  AlertCircle,
} from "lucide-react";
import { crearSolicitudNegocio } from "../api/negocios.api";
import { slugify } from "../utils/slugify";
import type { CrearSolicitudNegocioInputDTO } from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";
import { useStore } from "../store";

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  onEnviado: () => void;
}

const INPUT_CLS =
  "w-full bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base md:text-sm font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors";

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

// Formulario para que un usuario autenticado solicite que su comercio
// use OptiTurno. El superadmin revisará y aprobará/rechazará la solicitud.
// Requiere sesión de usuario; si no hay, redirige a login/registro primero.
const CATEGORIAS_PREDEFINIDAS = [
  "Estética & Barberías",
  "Salud & Spa",
  "Clínicas Dentales",
  "Consultorios Médicos",
];

export default function SolicitarNegocioForm({
  abierto,
  onCerrar,
  onEnviado,
}: Props) {
  const navigate = useNavigate();
  const sesion = useStore((s) => s.sesion);
  const formRef = useRef<HTMLFormElement>(null);
  const { mostrarToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nombreNegocio, setNombreNegocio] = useState("");
  const [slugSugerido, setSlugSugerido] = useState("");
  const [categoria, setCategoria] = useState("");
  const [categoriaCustom, setCategoriaCustom] = useState("");
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [telefono, setTelefono] = useState("");
  const [direccionSede, setDireccionSede] = useState("");
  const [descripcion, setDescripcion] = useState("");

  useEffect(() => {
    if (!sesion) {
      navigate("/?redirect=/solicitar-negocio");
      return;
    }
    if (!abierto) {
      return;
    }
    setSaving(false);
    setError(null);
    setNombreNegocio("");
    setSlugSugerido("");
    setTelefono("");
    setDireccionSede("");
    setDescripcion("");
  }, [sesion, abierto, navigate]);

  if (!sesion) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
        <div className="mx-auto max-w-md px-6 py-12 text-center">
          <AlertCircle size={32} className="mx-auto text-amber-500 mb-4" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-2">
            Se requiere iniciar sesión
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            Necesitas una cuenta de usuario para solicitar permisos de comercio.
            Serás redirigido para iniciar sesión o crear tu cuenta.
          </p>
          <a
            href="/?redirect=/solicitar-negocio"
            className="btn btn-primary w-full py-3"
          >
            Ir a Iniciar sesión / Registrarse
          </a>
        </div>
      </div>
    );
  }

  if (!abierto) {
    return null;
  }

  const handleSlugChange = (valor: string) => {
    setSlugSugerido(valor.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreNegocio.trim() || !slugSugerido.trim()) {
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const datos: CrearSolicitudNegocioInputDTO = {
        nombre_negocio: nombreNegocio.trim(),
        slug_sugerido: slugSugerido.trim(),
        categoria:
          categoria === "Otra (especificar)" && categoriaCustom.trim()
            ? categoriaCustom.trim()
            : categoria || null,
        telefono: telefono.trim() || undefined,
        direccion_sede: direccionSede.trim() || undefined,
        descripcion: descripcion.trim() || undefined,
      };
      await crearSolicitudNegocio(datos);
      mostrarToast(
        "Solicitud enviada correctamente. Te notificaremos cuando sea revisada.",
        "exito",
      );
      onEnviado();
      onCerrar();
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo enviar la solicitud."));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCerrar();
        }
      }}
    >
      <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 w-full max-w-md max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl rounded-2xl animate-scale-up flex flex-col">
        <div className="p-6">
          <div className="flex justify-between items-center pb-4 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2">
              <FileText
                size={16}
                className="text-indigo-600 dark:text-indigo-400"
              />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Solicitar OptiTurno para mi comercio
              </h3>
            </div>
            <button
              onClick={onCerrar}
              className="p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="mt-6 space-y-4"
          >
            <Campo label="Categoría Comercial">
              <div className="relative">
                <select
                  value={categoria || ""}
                  onChange={(e) => {
                    setCategoria(e.target.value);
                    if (e.target.value === "Otra (especificar)") {
                      setShowCustomCategory(true);
                    } else {
                      setShowCustomCategory(false);
                      setCategoriaCustom("");
                    }
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">Seleccionar categoría</option>
                  {CATEGORIAS_PREDEFINIDAS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="Otra (especificar)">Otra (especificar)</option>
                </select>
                {showCustomCategory && (
                  <input
                    type="text"
                    value={categoriaCustom}
                    onChange={(e) => setCategoriaCustom(e.target.value)}
                    placeholder="Escribe tu categoría..."
                    className={INPUT_CLS}
                    style={{ marginTop: "0.5rem" }}
                  />
                )}
              </div>
              <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5">
                Selecciona una categoría existente o elige "Otra" para escribir
                una personalizada.
              </p>
            </Campo>

            <Campo label="Nombre del negocio">
              <input
                type="text"
                required
                placeholder="Ej. Barbería El Elegante"
                value={nombreNegocio}
                onChange={(e) => setNombreNegocio(e.target.value)}
                className={INPUT_CLS}
              />
            </Campo>

            <Campo label="Slug sugerido (URL del negocio)">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Globe
                    size={14}
                    className="absolute left-3 top-3 text-slate-400"
                  />
                  <input
                    type="text"
                    required
                    placeholder="ej: barberia-el-elegante"
                    value={slugSugerido}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    className={`${INPUT_CLS} pl-10`}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSlugSugerido(slugify(nombreNegocio))}
                  disabled={!nombreNegocio.trim()}
                  title="Generar a partir del nombre del negocio"
                  className="shrink-0 rounded-xl border border-border-subtle px-3 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Generar slug
                </button>
              </div>
              <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5">
                Dirección web pública de tu negocio en OptiTurno. Puedes
                escribirla o modificarla libremente.
              </p>
            </Campo>

            <Campo label="Teléfono de contacto">
              <div className="relative">
                <Phone
                  size={14}
                  className="absolute left-3 top-3 text-slate-400"
                />
                <input
                  type="tel"
                  placeholder="Ej. 3101234567"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className={`${INPUT_CLS} pl-10`}
                />
              </div>
            </Campo>

            <Campo label="Dirección de la sede principal">
              <div className="relative">
                <MapPin
                  size={14}
                  className="absolute left-3 top-3 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Ej. Calle 4 #5-12, Anapoima"
                  value={direccionSede}
                  onChange={(e) => setDireccionSede(e.target.value)}
                  className={`${INPUT_CLS} pl-10`}
                />
              </div>
            </Campo>

            <Campo label="Descripción (opcional)">
              <textarea
                rows={3}
                placeholder="Cuenta brevemente de qué se trata tu negocio..."
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className={INPUT_CLS}
              />
            </Campo>
          </form>
        </div>

        <div className="mt-auto bg-slate-50 dark:bg-slate-950/60 p-4 border-t border-border-subtle dark:border-slate-800 flex flex-col gap-3 rounded-b-2xl">
          {error && (
            <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              <ShieldAlert size={14} />
              {error}
            </div>
          )}
          <div className="flex gap-4">
            <button
              type="button"
              onClick={onCerrar}
              disabled={saving}
              className="flex-1 py-2.5 border border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-text-primary dark:text-slate-300 rounded-xl text-sm font-bold uppercase tracking-wider transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => formRef.current?.requestSubmit()}
              disabled={saving}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Enviando..." : "Enviar solicitud"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
