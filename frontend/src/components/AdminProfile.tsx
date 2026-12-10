import React, { useCallback, useEffect, useState } from "react";
import { Building2, MapPin, Phone, Globe, X } from "lucide-react";
import { useToast } from "../contexts/toast";
import {
  obtenerMiNegocio,
  actualizarNegocio,
  listarNegocios,
} from "../api/negocios.api";
import type { NegocioAdminDTO, ActualizarNegocioInputDTO } from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useStore } from "../store";

const INPUT_CLS =
  "w-full bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base md:text-sm font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors";

const CATEGORIAS_PREDEFINIDAS = [
  "Estética & Barberías",
  "Salud & Spa",
  "Clínicas Dentales",
  "Consultorios Médicos",
  "Academias y Gimnasios",
  "Estética de Uñas",
  "Masajes y Bienestar",
];

interface NegocioEditable {
  id: string;
  nombre: string;
  slug: string;
  categoria: string | null;
  sucursales: Array<{
    id: string;
    nombre: string;
    direccion: string;
    telefono: string;
  }>;
}

// Normaliza un negocio del panel superadmin al shape editable del perfil
const desdeAdmin = (n: NegocioAdminDTO): NegocioEditable => ({
  id: n.id,
  nombre: n.nombre,
  slug: n.slug,
  categoria: n.categoria,
  sucursales: n.sucursales.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    direccion: s.direccion ?? "",
    telefono: s.telefono ?? "",
  })),
});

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

// Configuración del comercio (admin_negocio / superadmin).
// Carga los datos reales desde la API (obtenerMiNegocio) y permite editarlos.
export default function AdminProfile() {
  const { mostrarToast } = useToast();
  const esSuperadmin = useStore((s) => s.sesion?.usuario.rol === "superadmin");
  const [negocio, setNegocio] = useState<NegocioEditable | null>(null);
  const [negocios, setNegocios] = useState<NegocioAdminDTO[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Campos del formulario
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [categoryCustom, setCategoryCustom] = useState("");
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [subdomain, setSubdomain] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  const aplicarNegocio = useCallback((data: NegocioEditable) => {
    setNegocio(data);
    setName(data.nombre);
    setCategory(data.categoria || "");
    setShowCustomCategory(
      Boolean(data.categoria) &&
        !CATEGORIAS_PREDEFINIDAS.includes(data.categoria || ""),
    );
    setCategoryCustom(
      !CATEGORIAS_PREDEFINIDAS.includes(data.categoria || "")
        ? data.categoria || ""
        : "",
    );
    setSubdomain(data.slug);
    const primeraSucursal = data.sucursales?.[0];
    setAddress(primeraSucursal?.direccion || "");
    setPhone(primeraSucursal?.telefono || "");
  }, []);

  const cargarNegocio = useCallback(async () => {
    try {
      setCargando(true);
      setError(null);
      // El superadmin no pertenece a un negocio: elige cuál editar
      if (esSuperadmin) {
        const { datos } = await listarNegocios(1, 100);
        setNegocios(datos);
        if (datos.length === 0) {
          setError(
            "No hay comercios registrados. Creá uno desde la sección Negocios.",
          );
          return;
        }
        aplicarNegocio(desdeAdmin(datos[0]));
        return;
      }
      const data = await obtenerMiNegocio();
      if (!data) {
        setError(
          "No tienes un negocio configurado. Completa el onboarding primero.",
        );
        return;
      }
      aplicarNegocio(data);
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo cargar el comercio."));
      }
    } finally {
      setCargando(false);
    }
  }, [esSuperadmin, aplicarNegocio]);

  useEffect(() => {
    cargarNegocio();
  }, [cargarNegocio]);

  const handleCategoryChange = (valor: string) => {
    setCategory(valor);
    if (valor === "Otra (especificar)") {
      setShowCustomCategory(true);
    } else {
      setShowCustomCategory(false);
      setCategoryCustom("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subdomain.trim()) {
      setError("Nombre y subdominio son obligatorios.");
      return;
    }
    const categoriaFinal =
      category === "Otra (especificar)" && categoryCustom.trim()
        ? categoryCustom.trim()
        : category || null;
    const campos: ActualizarNegocioInputDTO = {
      nombre: name.trim(),
      slug: subdomain.trim(),
      categoria: categoriaFinal,
    };
    setSaving(true);
    setError(null);
    try {
      if (!negocio) {
        return;
      }
      await actualizarNegocio(negocio.id, campos);
      mostrarToast("Comercio actualizado correctamente.", "exito");
      setNegocio((n) =>
        n
          ? {
              ...n,
              nombre: name.trim(),
              categoria: categoriaFinal,
              slug: subdomain.trim(),
            }
          : n,
      );
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo actualizar el comercio."));
      }
    } finally {
      setSaving(false);
    }
  };

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Cargando comercio...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="w-full max-w-md bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <X size={20} className="text-rose-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Error al cargar
            </h3>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
            {error}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="btn btn-primary w-full py-3"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (!negocio) {
    return null;
  }

  return (
    <div className="space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 max-w-4xl mx-auto transition-colors duration-200">
      {esSuperadmin && negocios.length > 0 && (
        <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl p-6 shadow-sm dark:shadow-xl">
          <Campo label="Comercio a editar">
            <select
              value={negocio.id}
              onChange={(e) => {
                const elegido = negocios.find((n) => n.id === e.target.value);
                if (elegido) {
                  aplicarNegocio(desdeAdmin(elegido));
                }
              }}
              className={INPUT_CLS}
            >
              {negocios.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.nombre}
                </option>
              ))}
            </select>
          </Campo>
        </div>
      )}

      <div className="bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl p-6 shadow-sm dark:shadow-xl">
        <div className="flex items-center gap-2 mb-4">
          <Building2
            size={16}
            className="text-indigo-600 dark:text-indigo-400"
          />
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-200">
            Datos del Comercio
          </h4>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Campo label="Nombre de Marca">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={INPUT_CLS}
              />
            </Campo>

            <Campo label="Categoría Comercial">
              <div className="relative">
                <select
                  value={category || ""}
                  onChange={(e) => handleCategoryChange(e.target.value)}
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
                    value={categoryCustom}
                    onChange={(e) => setCategoryCustom(e.target.value)}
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

            <Campo label="Subdominio Exclusivo">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500 pointer-events-none">
                  <Globe size={14} />
                </span>
                <input
                  type="text"
                  required
                  value={subdomain}
                  onChange={(e) =>
                    setSubdomain(
                      e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ""),
                    )
                  }
                  className={`${INPUT_CLS} pl-11 pr-24`}
                />
                <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-[10px] text-slate-400 dark:text-slate-500 font-bold font-mono">
                  .optiturno.com
                </span>
              </div>
            </Campo>
          </div>

          <div className="space-y-1.5">
            <Campo label="Dirección Física de la Sede">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500 pointer-events-none">
                  <MapPin size={14} />
                </span>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={`${INPUT_CLS} pl-11`}
                />
              </div>
              <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5">
                Actualiza la dirección desde la gestión de sucursales si cambias
                de sede.
              </p>
            </Campo>

            <Campo label="Teléfono de Soporte (WhatsApp)">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 dark:text-slate-500 pointer-events-none">
                  <Phone size={14} />
                </span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`${INPUT_CLS} pl-11`}
                />
              </div>
            </Campo>
          </div>

          {error && (
            <div className="flex items-center gap-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              <X size={14} />
              {error}
            </div>
          )}

          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800/80">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl px-6 py-3 font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98]"
            >
              {saving ? (
                <span className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
              ) : (
                "Guardar Cambios"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
