import { z } from "zod";
import { diaHorarioSchema, uuidSchema } from "./common";

export const crearUsuarioSchema = z.object({
  id: uuidSchema.optional(),
  nombre: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  telefono: z.string().trim().optional(),
});

export const crearNegocioSchema = z
  .object({
    nombre: z.string().trim().min(2),
    slug: z.string().trim().min(2),
    // Opción A: asociar un usuario existente como responsable por correo
    admin_email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
    // Opción A (compatibilidad): asociar por ID de usuario existente
    admin_usuario_id: z.string().optional(),
    // Opción B: crear la cuenta del responsable en este paso
    crear_responsable: z.boolean().optional(),
    responsable_nombre: z.string().trim().min(2).optional(),
    responsable_email: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.email())
      .optional(),
    responsable_telefono: z.string().trim().optional(),
    responsable_password: z.string().min(6).optional(),
    logo_url: z.string().url().optional().nullable(),
  })
  .refine(
    (d) => {
      // Debe asociar un usuario responsable (por email, por ID o crear uno nuevo)
      if (!d.admin_email && !d.admin_usuario_id && !d.crear_responsable) {
        return false;
      }
      return true;
    },
    {
      message:
        "Debe asociar un usuario responsable (correo, ID o crear uno nuevo).",
    },
  )
  .refine(
    (d) => {
      if (d.crear_responsable) {
        return Boolean(
          d.responsable_nombre && d.responsable_email && d.responsable_password,
        );
      }
      return true;
    },
    {
      message:
        "Para crear un responsable nuevo se requieren nombre, correo y contraseña.",
    },
  );

export const actualizarNegocioSchema = z
  .object({
    nombre: z.string().trim().min(2).optional(),
    slug: z.string().trim().min(2).optional(),
    categoria: z.string().trim().min(1).optional().nullable(),
    logo_url: z
      .string()
      .url()
      .optional()
      .nullable()
      .refine((url) => !url || url.startsWith("https://res.cloudinary.com/"), {
        message: "La URL del logo debe ser de Cloudinary.",
      }),
  })
  .refine(
    (d) =>
      d.nombre !== undefined ||
      d.slug !== undefined ||
      d.categoria !== undefined ||
      d.logo_url !== undefined,
    {
      message: "No hay campos para actualizar.",
    },
  );

export const crearSucursalSchema = z.object({
  negocio_id: uuidSchema,
  nombre: z.string().trim().min(2),
  direccion: z.string().trim().min(1),
  telefono: z.string().trim().min(1),
});

export const actualizarSucursalSchema = z
  .object({
    nombre: z.string().trim().min(2).optional(),
    direccion: z.string().trim().min(1).optional(),
    telefono: z.string().trim().min(1).optional(),
    activo: z.boolean().optional(),
  })
  .refine(
    (d) =>
      d.nombre !== undefined ||
      d.direccion !== undefined ||
      d.telefono !== undefined ||
      d.activo !== undefined,
    {
      message: "No hay campos para actualizar.",
    },
  );

export const crearServicioSchema = z.object({
  sucursal_id: uuidSchema,
  nombre: z.string().trim().min(2),
  descripcion: z.string().trim().optional(),
  precio: z.number().positive(),
  duracion_minutos: z.number().int().positive(),
  estado: z.enum(["Activo", "Pausado"]).optional(),
  imagenes: z
    .array(z.string().url())
    .max(3, "Máximo 3 imágenes por servicio")
    .optional(),
});

export const actualizarServicioSchema = crearServicioSchema.partial();

// PUT /disponibilidad-semanal — la misma semanita de 1 a 7 días
export const disponibilidadSemanalSchema = z
  .array(diaHorarioSchema)
  .min(1, "La programación semanal está vacía.")
  .max(7);

// --- Solicitudes de negocios ---

export const crearSolicitudNegocioSchema = z.object({
  nombre_negocio: z.string().trim().min(2),
  slug_sugerido: z.string().trim().min(2),
  categoria: z.string().trim().min(2).optional(),
  telefono: z.string().trim().optional(),
  direccion_sede: z.string().trim().optional(),
  descripcion: z.string().trim().optional(),
});

export const actualizarEstadoSolicitudSchema = z.object({
  estado: z.enum(["aprobada", "rechazada"]),
  motivo_rechazo: z.string().trim().optional(),
});

// PATCH /negocios/:id/estado — alternar activo/inactivo (solo superadmin)
export const cambiarEstadoNegocioSchema = z.object({
  activo: z.boolean(),
});
