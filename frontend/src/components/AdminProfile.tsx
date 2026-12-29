import React, { useCallback, useEffect, useState } from "react";
import { Building2, MapPin, Phone, Globe, X, Cloud } from "lucide-react";
import { useToast } from "../contexts/toast";
import {
  obtenerMiNegocio,
  actualizarNegocio,
  listarNegocios,
} from "../api/negocios.api";
import {
  obtenerFirmaSubida,
  subirImagenCloudinary,
} from "../api/cloudinary.api";
import type { NegocioAdminDTO, ActualizarNegocioInputDTO } from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useStore, actualizarLogoNegocio } from "../store";

const INPUT_CLS =
  "w-full bg-surface border border-border-subtle rounded-xl py-3 px-3 text-base md:text-sm font-semibold text-text-primary placeholder-text-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-colors";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

/** Valida los magic bytes (cabecera binaria) de un archivo de imagen */
async function validarMagicBytes(archivo: File): Promise<boolean> {
  const cabecera = archivo.slice(0, 12);
  const bytes = await cabecera.arrayBuffer();
  const arr = new Uint8Array(bytes);

  switch (archivo.type) {
    case "image/jpeg":
    case "image/jpg":
      return arr[0] === 0xff && arr[1] === 0xd8 && arr[2] === 0xff;
    case "image/png":
      return (
        arr[0] === 0x89 && arr[1] === 0x50 && arr[2] === 0x4e && arr[3] === 0x47
      );
    case "image/webp":
      return (
        arr[0] === 0x52 &&
        arr[1] === 0x49 &&
        arr[2] === 0x46 &&
        arr[3] === 0x46 &&
        arr[8] === 0x57 &&
        arr[9] === 0x45 &&
        arr[10] === 0x42 &&
        arr[11] === 0x50
      );
    default:
      return false;
  }
}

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
  logo_url?: string | null;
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
  logo_url: n.logo_url ?? null,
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
    <div className="min-w-0 space-y-1.5">
      <label className="break-words text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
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
  const sesion = useStore((s) => s.sesion);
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

  // Estados del logo del comercio
  const [logoArchivo, setLogoArchivo] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [logoUrlNuevo, setLogoUrlNuevo] = useState<string | null>(null);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [logoEliminado, setLogoEliminado] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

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
    // Resetear estados del logo al cambiar de comercio
    setLogoArchivo(null);
    setLogoUrlNuevo(data.logo_url || null);
    setLogoEliminado(false);
    setLogoError(null);
  }, []);

  const cargarNegocio = useCallback(async () => {
    // Sin sesión válida no se hacen llamadas protegidas (evita 401 en
    // /onboarding/mi-negocio o /usuarios/me cuando el token expiró).
    if (!sesion) {
      setCargando(false);
      return;
    }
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

    // Liberar URL de objeto al desmontar
    return () => {
      if (logoPreviewUrl) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [cargarNegocio, logoPreviewUrl]);

  const handleCategoryChange = (valor: string) => {
    setCategory(valor);
    if (valor === "Otra (especificar)") {
      setShowCustomCategory(true);
    } else {
      setShowCustomCategory(false);
      setCategoryCustom("");
    }
  };

  // ---- Logo del comercio ----

  const manejarSeleccionLogo = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const archivo = e.target.files?.[0] ?? null;
    e.target.value = "";
    setLogoError(null);

    if (!archivo) {
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(archivo.type)) {
      setLogoError(
        `Tipo de archivo no válido: ${archivo.name}. Usa JPG, PNG o WEBP.`,
      );
      return;
    }
    if (archivo.size > MAX_FILE_SIZE) {
      setLogoError(`Archivo demasiado grande: ${archivo.name}. Máximo 5 MB.`);
      return;
    }

    const esValido = await validarMagicBytes(archivo);
    if (!esValido) {
      setLogoError(`Archivo no es una imagen válida: ${archivo.name}.`);
      return;
    }

    setLogoArchivo(archivo);
    setLogoEliminado(false);
    setLogoPreviewUrl(URL.createObjectURL(archivo));
  };

  const subirLogo = async () => {
    if (!logoArchivo) {
      return;
    }
    setSubiendoLogo(true);
    setLogoError(null);
    try {
      // eslint-disable-next-line no-console
      console.log("[Logo] Solicitando firma de subida a Cloudinary:", {
        archivo: logoArchivo.name,
        tipo: logoArchivo.type,
        tamano: logoArchivo.size,
        carpeta: "optiturno/logos",
      });
      const firma = await obtenerFirmaSubida("optiturno/logos");
      // eslint-disable-next-line no-console
      console.log("[Logo] Firma obtenida:", {
        timestamp: firma.timestamp,
        carpeta: firma.folder,
        cloudName: firma.cloudName,
        url: firma.url,
      });

      const url = await subirImagenCloudinary(logoArchivo, firma);
      // eslint-disable-next-line no-console
      console.log("[Logo] Subida a Cloudinary completada:", {
        url,
        archivo: logoArchivo.name,
      });
      setLogoUrlNuevo(url);
      setLogoArchivo(null);
      setLogoPreviewUrl(null);
      setLogoEliminado(false);
      mostrarToast("Logo subido a Cloudinary correctamente.", "exito");
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : "Error al subir el logo.";
      // eslint-disable-next-line no-console
      console.error("[Logo] Error en subida a Cloudinary:", {
        archivo: logoArchivo.name,
        error: mensaje,
      });
      setLogoError(mensaje);
      mostrarToast(mensaje, "error");
    } finally {
      setSubiendoLogo(false);
    }
  };

  const quitarLogo = () => {
    setLogoArchivo(null);
    setLogoPreviewUrl(null);
    setLogoUrlNuevo(null);
    setLogoEliminado(true);
    setLogoError(null);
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

    // Construir el payload solo con campos que tienen valor real.
    // No enviar strings vacíos ni nulos en campos opcionales: el backend
    // rechaza null en campos que solo aceptan string (z.string sin .nullable()).
    const campos: Record<string, string | null | undefined> = {
      nombre: name.trim(),
      slug: subdomain.trim(),
    };
    if (categoriaFinal) {
      campos.categoria = categoriaFinal;
    }
    if (logoEliminado) {
      campos.logo_url = null;
    } else if (logoUrlNuevo) {
      campos.logo_url = logoUrlNuevo;
    }
    // Si no hay cambios en el logo, no se envía el campo (se conserva el actual)

    setSaving(true);
    setError(null);
    try {
      if (!negocio) {
        return;
      }
      await actualizarNegocio(negocio.id, campos as ActualizarNegocioInputDTO);
      mostrarToast("Comercio actualizado correctamente.", "exito");
      actualizarLogoNegocio(
        logoEliminado ? null : (logoUrlNuevo ?? negocio.logo_url ?? null),
      );
      setNegocio((n) =>
        n
          ? {
              ...n,
              nombre: name.trim(),
              categoria: categoriaFinal ?? n.categoria ?? null,
              slug: subdomain.trim(),
              logo_url: logoEliminado
                ? null
                : (logoUrlNuevo ?? n.logo_url ?? null),
            }
          : n,
      );
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[Logo] Error al guardar negocio:", {
        negocioId: negocio?.id,
        campos: {
          nombre: name.trim(),
          slug: subdomain.trim(),
          categoria: categoriaFinal ?? undefined,
          logo_url: logoEliminado
            ? null
            : logoUrlNuevo
              ? logoUrlNuevo
              : undefined,
        },
      });
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo actualizar el comercio."));
      } else {
        setError("No se pudo actualizar el comercio.");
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
    <div className="min-w-0 space-y-6 animate-fade-in text-slate-800 dark:text-slate-100 max-w-4xl mx-auto transition-colors duration-200">
      {esSuperadmin && negocios.length > 0 && (
        <div className="min-w-0 bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl p-4 sm:p-6 shadow-sm dark:shadow-xl">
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

      <div className="min-w-0 bg-white dark:bg-slate-950 border border-border-subtle dark:border-slate-800 rounded-xl p-4 sm:p-6 shadow-sm dark:shadow-xl">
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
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
                  className={`${INPUT_CLS} pl-10 sm:pl-11 pr-20 sm:pr-24`}
                />
                <span className="absolute inset-y-0 right-0 pr-2 sm:pr-3 flex items-center text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 font-bold font-mono">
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

          {/* Logo del comercio */}
          <Campo label="Logo del Comercio">
            <div className="flex flex-col items-center gap-3">
              <div className="relative w-32 h-32 rounded-xl bg-slate-100 dark:bg-slate-800 border border-border-subtle overflow-hidden flex items-center justify-center">
                {logoUrlNuevo ? (
                  <img
                    src={logoUrlNuevo}
                    alt="Logo del comercio"
                    className="w-full h-full object-contain"
                  />
                ) : negocio.logo_url ? (
                  <img
                    src={negocio.logo_url}
                    alt="Logo del comercio"
                    className="w-full h-full object-contain"
                  />
                ) : logoPreviewUrl ? (
                  <img
                    src={logoPreviewUrl}
                    alt="Vista previa del logo"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Cloud
                    size={32}
                    className="text-slate-400 dark:text-slate-500"
                  />
                )}
                {logoEliminado && (
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 bg-white/90 dark:bg-slate-900/90 text-[10px] font-semibold text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                    Se quitará al guardar
                  </span>
                )}
              </div>
              {logoError && (
                <div className="flex items-center gap-1 text-[10px] text-rose-600 dark:text-rose-400">
                  <X size={12} />
                  {logoError}
                </div>
              )}
              <div className="flex w-full flex-col sm:flex-row gap-2">
                <label className="flex flex-1 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-text-muted hover:border-primary hover:text-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={manejarSeleccionLogo}
                    disabled={subiendoLogo}
                    className="sr-only"
                  />
                  {logoArchivo ? "Cambiar archivo" : "Subir logo"}
                </label>
                {logoArchivo && !subiendoLogo ? (
                  <button
                    type="button"
                    onClick={subirLogo}
                    disabled={subiendoLogo}
                    className="flex flex-1 items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {subiendoLogo ? (
                      <span className="w-3 h-3 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                    ) : (
                      "Subir a Cloudinary"
                    )}
                  </button>
                ) : !logoUrlNuevo &&
                  !negocio.logo_url &&
                  !logoPreviewUrl ? null : (
                  <button
                    type="button"
                    onClick={quitarLogo}
                    disabled={subiendoLogo}
                    className="flex flex-1 items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Quitar logo
                  </button>
                )}
              </div>
              {!logoUrlNuevo && !negocio.logo_url && !logoPreviewUrl ? (
                <p className="text-[10px] text-slate-400 dark:text-slate-500">
                  El logo se muestra en el catálogo público y en el ticket de
                  reserva.
                </p>
              ) : null}
            </div>
          </Campo>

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
              className="flex w-full sm:w-auto items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl px-6 py-3 font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98]"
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
