import React, { useCallback, useState } from "react";
import { Upload, Trash2, AlertCircle } from "lucide-react";
import {
  obtenerFirmaSubida,
  subirImagenCloudinary,
} from "../api/cloudinary.api";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

// Magic bytes (cabecera binaria) para validar archivos de imagen reales
/** Valida los magic bytes (cabecera binaria) de un archivo de imagen para prevenir subida de archivos maliciosos */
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
      // WEBP: RIFF + WEBP en el offset 8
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

interface ImagenItem {
  url: string;
  archivo?: File;
  esNueva: boolean;
}

interface UploadImagenProps {
  /** URLs existentes (vienen del backend) */
  imagenesExistentes: string[];
  /** Máximo de imágenes permitidas */
  maxImagenes?: number;
  /** Carpeta de Cloudinary */
  carpeta: string;
  /** Callback cuando cambian las imágenes */
  onCambio: (imagenes: string[]) => void;
  /** Etiqueta para el botón de subir */
  etiquetaBoton?: string;
  /** Mostrar vista previa como miniaturas */
  miniaturas?: boolean;
}

export function UploadImagen({
  imagenesExistentes,
  maxImagenes = 3,
  carpeta,
  onCambio,
  etiquetaBoton = "Subir imagen",
  miniaturas = false,
}: UploadImagenProps) {
  const [archivos, setArchivos] = useState<File[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const imagenesConPreview: ImagenItem[] = React.useMemo(
    () =>
      imagenesExistentes.map((url) => ({
        url,
        esNueva: false,
      })),
    [imagenesExistentes],
  );

  const manejarSeleccionArchivos = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const nuevosArchivos = Array.from(e.target.files || []);
      setError(null);

      // Validar tipo, tamaño y magic bytes de todos los archivos antes de aceptar
      const archivosValidos: File[] = [];
      for (const archivo of nuevosArchivos) {
        if (!ALLOWED_TYPES.includes(archivo.type)) {
          setError(
            `Tipo de archivo no válido: ${archivo.name}. Usa JPG, PNG o WEBP.`,
          );
          return;
        }
        if (archivo.size > MAX_FILE_SIZE) {
          setError(`Archivo demasiado grande: ${archivo.name}. Máximo 5 MB.`);
          return;
        }
        archivosValidos.push(archivo);
      }

      // Validar magic bytes de todos los archivos seleccionados
      const resultadosValidacion = await Promise.all(
        archivosValidos.map((a) => validarMagicBytes(a)),
      );
      const invalido = archivosValidos.find((_, i) => !resultadosValidacion[i]);
      if (invalido) {
        setError(`Archivo no es una imagen válida: ${invalido.name}.`);
        return;
      }

      setArchivos((prev) => [...prev, ...archivosValidos]);

      const totalImagenes =
        imagenesExistentes.length + archivos.length + nuevosArchivos.length;
      if (totalImagenes > maxImagenes) {
        setError(
          `Máximo ${maxImagenes} imágenes permitidas. Ya tienes ${imagenesExistentes.length + archivos.length}.`,
        );
        return;
      }

      setArchivos((prev) => [...prev, ...nuevosArchivos]);
    },
    [imagenesExistentes.length, archivos.length, maxImagenes],
  );

  const eliminarImagen = useCallback((index: number) => {
    setArchivos((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const eliminarImagenExistente = useCallback(
    (url: string) => {
      onCambio(imagenesExistentes.filter((u) => u !== url));
    },
    [imagenesExistentes, onCambio],
  );

  const subirArchivos = useCallback(async () => {
    if (archivos.length === 0) {
      return;
    }

    setSubiendo(true);
    setError(null);

    try {
      const firma = await obtenerFirmaSubida(carpeta);

      const nuevasURLs: string[] = [];
      for (const archivo of archivos) {
        const url = await subirImagenCloudinary(archivo, firma);
        nuevasURLs.push(url);
      }

      const todasLasImagenes = [...imagenesExistentes, ...nuevasURLs];
      onCambio(todasLasImagenes);
      setArchivos([]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error desconocido al subir imágenes.",
      );
    } finally {
      setSubiendo(false);
    }
  }, [archivos, carpeta, imagenesExistentes, onCambio]);

  const todasLasImagenes = [
    ...imagenesConPreview,
    ...archivos.map((f) => ({
      url: URL.createObjectURL(f),
      archivo: f,
      esNueva: true,
    })),
  ];

  return (
    <div className="space-y-3">
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-[11px] font-semibold text-red-600 dark:text-red-400"
        >
          <AlertCircle size={14} className="flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Vista previa de imágenes */}
      {todasLasImagenes.length > 0 && (
        <div
          className={
            miniaturas
              ? "grid grid-cols-2 sm:grid-cols-3 gap-2"
              : "flex flex-col gap-2"
          }
        >
          {todasLasImagenes.map((img, i) => {
            const esExistente = !img.esNueva;
            return (
              <div key={i} className="relative group">
                <img
                  src={img.url}
                  alt={`Imagen ${i + 1}`}
                  className={
                    miniaturas
                      ? "w-full h-24 object-cover rounded-lg"
                      : "w-full h-32 object-cover rounded-lg"
                  }
                  loading="lazy"
                  decoding="async"
                />
                <button
                  type="button"
                  onClick={() =>
                    esExistente
                      ? eliminarImagenExistente(img.url)
                      : eliminarImagen(i)
                  }
                  className="absolute top-1 right-1 bg-red-500/90 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                  aria-label="Eliminar imagen"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Botón de subir */}
      <label className="cursor-pointer">
        <input
          type="file"
          accept="image/jpeg,image/jpg,image/png,image/webp"
          multiple
          onChange={manejarSeleccionArchivos}
          className="sr-only"
        />
        <button
          type="button"
          disabled={subiendo || archivos.length === 0}
          onClick={subirArchivos}
          className={`w-full flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border-subtle dark:border-slate-700 bg-surface dark:bg-slate-900 px-4 py-3 text-xs font-semibold text-text-muted dark:text-slate-400 hover:border-primary hover:text-primary hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]`}
        >
          {subiendo ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"></span>
              Subiendo…
            </span>
          ) : (
            <>
              <Upload size={14} />
              {etiquetaBoton}
              {archivos.length > 0 && (
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400">
                  ({archivos.length} archivo{archivos.length > 1 ? "s" : ""})
                </span>
              )}
            </>
          )}
        </button>
      </label>

      {!miniaturas && todasLasImagenes.length > 0 && (
        <p className="text-[10px] text-text-muted dark:text-slate-500">
          {todasLasImagenes.length}/{maxImagenes} imágenes
        </p>
      )}
    </div>
  );
}
