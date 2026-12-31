import { z } from "zod";
import { fechaSchema, uuidSchema } from "./common";

// GET /informes/kpi — filtros del informe (rango opcional: por defecto el
// mes actual lo aplica el service; profesional y estado son opcionales).
export const informeKpiQuerySchema = z.object({
  fecha_inicio: fechaSchema.optional(),
  fecha_fin: fechaSchema.optional(),
  profesional_id: uuidSchema.optional(),
  estado: z
    .enum([
      "pendiente_pago",
      "confirmado",
      "cancelado",
      "completado",
      "no_asistio",
      "reagendado",
      "pendiente_reagendamiento",
    ])
    .optional(),
});
