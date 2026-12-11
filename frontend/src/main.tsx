import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import Clarity from "@microsoft/clarity";
import App from "./App.tsx";
import { env } from "./config/env";
import "./index.css";

// Clarity solo en producción y con proyecto configurado: nada de sesiones
// grabadas en local ni errores si la variable falta. Este módulo se ejecuta
// una sola vez por carga, así que la inicialización no puede duplicarse.
if (import.meta.env.PROD && env.CLARITY_PROJECT_ID) {
  Clarity.init(env.CLARITY_PROJECT_ID);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
    {/* Fuera del router y del Suspense: se monta siempre, también en el arranque.
        En producción usa el proxy first-party de vercel.json para esquivar
        adblockers; en local solo registra en consola, sin enviar nada. */}
    <Analytics
      mode={import.meta.env.PROD ? "production" : "development"}
      scriptSrc="/ot/stat/script.js"
      viewEndpoint="/ot/stat/view"
      eventEndpoint="/ot/stat/event"
    />
  </StrictMode>,
);
