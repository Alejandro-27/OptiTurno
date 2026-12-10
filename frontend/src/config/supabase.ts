import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

const url = env.SUPABASE_URL;
const anon = env.SUPABASE_ANON_KEY;

// Credenciales presentes: permite decidir sin descargar la librería.
export const HAY_SUPABASE = Boolean(url && anon);

// ¿Hace falta cargar el SDK? Callback de OAuth en la URL o token guardado.
export const haySesionSupabase = (): boolean => {
  if (typeof window === "undefined") {
    return false;
  }
  const { search, hash } = window.location;
  if (search.includes("code=") || hash.includes("access_token=")) {
    return true;
  }
  try {
    return Object.keys(window.localStorage).some(
      (clave) => clave.startsWith("sb-") && clave.endsWith("-auth-token"),
    );
  } catch {
    return false;
  }
};

let carga: Promise<SupabaseClient | null> | null = null;

// Cliente de Supabase bajo demanda (Realtime y OAuth). La librería (~55 kB
// gzip) queda fuera del bundle inicial: solo se descarga si se usa.
export const obtenerSupabase = (): Promise<SupabaseClient | null> => {
  if (!url || !anon) {
    return Promise.resolve(null);
  }
  carga ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url, anon, {
      realtime: { params: { eventsPerSecond: 10 } },
    }),
  );
  return carga;
};
