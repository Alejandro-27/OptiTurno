import { useEffect } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { HAY_SUPABASE, obtenerSupabase } from "../config/supabase";
import { usarMocks } from "../config/env";
import { refrescarMisTurnos, refrescarTurnosAdmin, useStore } from "../store";

// Agrupa ráfagas de eventos (una mutación de reagendado emite UPDATE + INSERT)
// en un único refetch para no golpear la API con una consulta por fila.
let temporizador: ReturnType<typeof setTimeout> | null = null;

function programarRefresco(refrescar: () => Promise<void>): void {
  if (temporizador) {
    clearTimeout(temporizador);
  }
  temporizador = setTimeout(() => {
    refrescar().catch(() => undefined);
  }, 300);
}

// Mantiene sincronizadas las vistas Cliente <-> Admin ante cambios en la tabla
// turnos. Montado una sola vez desde App.tsx; abandona la suscripción cuando no
// hay credenciales de Supabase, en modo de prueba (mocks) o sin sesión.
function useRealtimeTurnos(): void {
  const rol = useStore((s) => s.sesion?.usuario.rol);
  const inicializado = useStore((s) => s.inicializado);

  useEffect(() => {
    if (usarMocks() || !HAY_SUPABASE || !inicializado || !rol) {
      return;
    }

    const refrescar =
      rol === "cliente" ? refrescarMisTurnos : refrescarTurnosAdmin;

    let canal: RealtimeChannel | null = null;
    let vivo = true;

    void obtenerSupabase().then((supabase) => {
      if (!supabase || !vivo) {
        return;
      }
      canal = supabase
        .channel("optiturno-turnos")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "turnos" },
          () => programarRefresco(refrescar),
        )
        .subscribe();
    });

    return () => {
      vivo = false;
      if (temporizador) {
        clearTimeout(temporizador);
      }
      canal?.unsubscribe();
    };
  }, [inicializado, rol]);
}

export default function RealtimeSync() {
  useRealtimeTurnos();
  return null;
}
