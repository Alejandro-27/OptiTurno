import React, { useEffect, useRef, useState } from "react";
import { ShieldAlert, X, Building2, UserPlus, Mail, Lock } from "lucide-react";
import { actualizarNegocio, crearNegocio } from "../api/negocios.api";
import type { CrearNegocioInputDTO, NegocioAdminDTO } from "../api/dto";
import { esErrorInline, mensajeDeError } from "../api/dto";
import { useToast } from "../contexts/toast";
import { slugify } from "../utils/slugify";
import { UploadImagen } from "./UploadImagen";

interface Props {
  abierto: boolean;
  negocio: NegocioAdminDTO | null;
  onCerrar: () => void;
  onGuardado: () => void;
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

// Alta/edición de un negocio (solo superadmin).
// En alta es obligatorio asociar un usuario responsable (admin_negocio):
// se puede elegir uno existente o crear la cuenta en el mismo paso.
export default function AdminNegocioForm({
  abierto,
  negocio,
  onCerrar,
  onGuardado,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const { mostrarToast } = useToast();
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManual, setSlugManual] = useState(false);
  const [logo_url, setLogo_url] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Opción de responsable
  const [opcionResponsable, setOpcionResponsable] = useState<
    "existente" | "nuevo"
  >("existente");
  const [adminEmail, setAdminEmail] = useState("");
  const [respNombre, setRespNombre] = useState("");
  const [respEmail, setRespEmail] = useState("");
  const [respTelefono, setRespTelefono] = useState("");
  const [respPassword, setRespPassword] = useState("");

  useEffect(() => {
    if (!abierto) {
      return;
    }
    setSaving(false);
    setError(null);
    setSlugManual(false);
    setOpcionResponsable("existente");
    setAdminEmail("");
    setRespNombre("");
    setRespEmail("");
    setRespTelefono("");
    setRespPassword("");
    if (negocio) {
      setNombre(negocio.nombre);
      setSlug(negocio.slug);
      setLogo_url(negocio.logo_url ? [negocio.logo_url] : []);
    } else {
      setNombre("");
      setSlug("");
      setLogo_url([]);
    }
  }, [abierto, negocio]);

  if (!abierto) {
    return null;
  }

  const esEdicion = !!negocio;

  const handleNombreChange = (valor: string) => {
    setNombre(valor);
    if (!slugManual) {
      setSlug(slugify(valor));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !slug.trim()) {
      return;
    }
    if (opcionResponsable === "nuevo") {
      if (!respNombre.trim() || !respEmail.trim() || !respPassword) {
        setError(
          "Para crear un responsable nuevo se requieren nombre, correo y contraseña.",
        );
        return;
      }
    } else {
      if (!adminEmail.trim()) {
        setError("Ingrese el correo del usuario responsable o cree uno nuevo.");
        return;
      }
    }
    setError(null);
    setSaving(true);
    try {
      const datos: CrearNegocioInputDTO = {
        nombre: nombre.trim(),
        slug: slug.trim(),
        logo_url: logo_url[0] || null,
      };
      if (opcionResponsable === "existente") {
        datos.admin_email = adminEmail.trim();
      } else {
        datos.crear_responsable = true;
        datos.responsable_nombre = respNombre.trim();
        datos.responsable_email = respEmail.trim();
        datos.responsable_telefono = respTelefono.trim() || undefined;
        datos.responsable_password = respPassword;
      }
      if (negocio) {
        await actualizarNegocio(negocio.id, datos);
        mostrarToast("Negocio actualizado correctamente.", "exito");
      } else {
        await crearNegocio(datos);
        mostrarToast("Negocio creado correctamente.", "exito");
      }
      onGuardado();
      onCerrar();
    } catch (err) {
      if (esErrorInline(err)) {
        setError(mensajeDeError(err, "No se pudo guardar el negocio."));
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
              <Building2
                size={16}
                className="text-indigo-600 dark:text-indigo-400"
              />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {esEdicion ? "Editar Negocio" : "Nuevo Negocio"}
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
            <Campo label="Nombre del negocio">
              <input
                type="text"
                required
                placeholder="Ej. Barbería El Elegante"
                value={nombre}
                onChange={(e) => handleNombreChange(e.target.value)}
                className={INPUT_CLS}
              />
            </Campo>

            <Campo label="Slug (URL amigable)">
              <input
                type="text"
                required
                placeholder="ej: barberia-el-elegante"
                value={slug}
                onChange={(e) => {
                  setSlugManual(true);
                  setSlug(e.target.value);
                }}
                className={INPUT_CLS}
              />
            </Campo>

            <Campo label="Logo del negocio">
              <UploadImagen
                imagenesExistentes={logo_url}
                maxImagenes={1}
                carpeta="optiturno/logos"
                onCambio={setLogo_url}
                etiquetaBoton="Subir logo"
                miniaturas
                ajuste="contain"
              />
            </Campo>

            {!esEdicion && (
              <>
                <Campo label="Usuario responsable (obligatorio)">
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <button
                        onClick={() => setOpcionResponsable("existente")}
                        className={`flex-1 py-2.5 rounded border text-xs font-semibold active:scale-[0.95] transition-colors ${
                          opcionResponsable === "existente"
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-transparent text-slate-600 dark:text-slate-400 border-border-subtle hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        Usuario existente
                      </button>
                      <button
                        onClick={() => setOpcionResponsable("nuevo")}
                        className={`flex-1 py-2.5 rounded border text-xs font-semibold active:scale-[0.95] transition-colors ${
                          opcionResponsable === "nuevo"
                            ? "bg-indigo-600 text-white border-indigo-600"
                            : "bg-transparent text-slate-600 dark:text-slate-400 border-border-subtle hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        <UserPlus size={14} />
                        Crear cuenta
                      </button>
                    </div>

                    {opcionResponsable === "existente" && (
                      <div className="space-y-2">
                        <Campo label="Correo del usuario responsable">
                          <div className="relative">
                            <Mail
                              size={14}
                              className="absolute left-3 top-3 text-slate-400"
                            />
                            <input
                              type="email"
                              placeholder="ej: admin@negocio.com"
                              value={adminEmail}
                              onChange={(e) => setAdminEmail(e.target.value)}
                              className={`${INPUT_CLS} pl-10`}
                            />
                          </div>
                        </Campo>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500">
                          El usuario debe estar registrado en el sistema. Se le
                          asignará el rol admin_negocio si aún no lo tiene.
                        </p>
                      </div>
                    )}

                    {opcionResponsable === "nuevo" && (
                      <div className="space-y-2">
                        <Campo label="Nombre completo">
                          <input
                            type="text"
                            placeholder="Ej. María García"
                            value={respNombre}
                            onChange={(e) => setRespNombre(e.target.value)}
                            className={INPUT_CLS}
                          />
                        </Campo>
                        <Campo label="Correo electrónico">
                          <div className="relative">
                            <Mail
                              size={14}
                              className="absolute left-3 top-3 text-slate-400"
                            />
                            <input
                              type="email"
                              placeholder="ej: maria@negocio.com"
                              value={respEmail}
                              onChange={(e) => setRespEmail(e.target.value)}
                              className={`${INPUT_CLS} pl-10`}
                            />
                          </div>
                        </Campo>
                        <Campo label="Teléfono (opcional)">
                          <input
                            type="text"
                            placeholder="Ej. 3101234567"
                            value={respTelefono}
                            onChange={(e) => setRespTelefono(e.target.value)}
                            className={INPUT_CLS}
                          />
                        </Campo>
                        <Campo label="Contraseña inicial (mín. 6 caracteres)">
                          <div className="relative">
                            <Lock
                              size={14}
                              className="absolute left-3 top-3 text-slate-400"
                            />
                            <input
                              type="password"
                              placeholder="••••••"
                              value={respPassword}
                              onChange={(e) => setRespPassword(e.target.value)}
                              className={INPUT_CLS}
                            />
                          </div>
                        </Campo>
                      </div>
                    )}
                  </div>
                </Campo>
              </>
            )}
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
              className="flex-1 py-2.5 border border-slate-300 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-text-primary dark:text-slate-300 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => formRef.current?.requestSubmit()}
              disabled={saving}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-sm font-bold uppercase tracking-wider transition-all shadow-md shadow-indigo-600/15 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Guardando..." : esEdicion ? "Guardar" : "Crear"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
