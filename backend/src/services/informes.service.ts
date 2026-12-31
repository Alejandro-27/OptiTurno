import { supabase } from "../config/database";

interface FiltrosInforme {
  sucursalId: string;
  fechaInicio?: string;
  fechaFin?: string;
  profesionalId?: string;
  estado?: string;
}

// Resuelve los profesionales de una sucursal (N:M + vínculo directo),
// misma lógica que listarTurnosAdminService.
const resolverProfesionalesSucursal = async (sucursalId: string) => {
  const { data: ps } = await supabase
    .from("profesional_sucursales")
    .select("profesional_id")
    .eq("sucursal_id", sucursalId)
    .eq("activo", true);

  const { data: directos } = await supabase
    .from("profesionales")
    .select("id")
    .eq("sucursal_id", sucursalId);

  const ids = [
    ...(ps || []).map((p) => p.profesional_id),
    ...(directos || []).map((p) => p.id),
  ];
  return [...new Set(ids)];
};

// Informe KPI del comercio: agregados + desglose detallado de turnos,
// siempre acotado a la sucursal del admin. Sin caché: los informes se
// consultan a demanda y deben reflejar el estado actual de la BD.
export const obtenerInformeKpiService = async (filtros: FiltrosInforme) => {
  const { sucursalId, fechaInicio, fechaFin, profesionalId, estado } = filtros;

  const idsProfesionales = await resolverProfesionalesSucursal(sucursalId);
  if (idsProfesionales.length === 0) {
    return {
      resumen: {
        ventasTotales: 0,
        completados: 0,
        cancelados: 0,
        noAsistencias: 0,
        totalReservas: 0,
        ticketPromedio: 0,
      },
      turnos: [],
    };
  }

  // Filtro por profesional: debe pertenecer a la sucursal del admin.
  let idsFiltrados = idsProfesionales;
  if (profesionalId) {
    if (!idsProfesionales.includes(profesionalId)) {
      idsFiltrados = [];
    } else {
      idsFiltrados = [profesionalId];
    }
  }

  if (idsFiltrados.length === 0) {
    return {
      resumen: {
        ventasTotales: 0,
        completados: 0,
        cancelados: 0,
        noAsistencias: 0,
        totalReservas: 0,
        ticketPromedio: 0,
      },
      turnos: [],
    };
  }

  let query = supabase
    .from("turnos")
    .select(
      `
      id, fecha, hora_inicio, hora_fin, estado, created_at,
      servicios:servicio_id (nombre, precio),
      clientes:cliente_id (nombre),
      profesionales:profesional_id (id, usuarios:usuario_id (nombre))
    `,
    )
    .in("profesional_id", idsFiltrados)
    .order("fecha", { ascending: false })
    .order("hora_inicio", { ascending: false });

  if (fechaInicio) {
    query = query.gte("fecha", fechaInicio);
  }
  if (fechaFin) {
    query = query.lte("fecha", fechaFin);
  }
  if (estado) {
    query = query.eq("estado", estado);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  const filas = data || [];

  const detalle = filas.map((t) => {
    const servicio = Array.isArray(t.servicios) ? t.servicios[0] : t.servicios;
    const cliente = Array.isArray(t.clientes) ? t.clientes[0] : t.clientes;
    const profesional = Array.isArray(t.profesionales)
      ? t.profesionales[0]
      : t.profesionales;
    const usuarioProfesional = profesional?.usuarios
      ? Array.isArray(profesional.usuarios)
        ? profesional.usuarios[0]
        : profesional.usuarios
      : null;

    return {
      id: t.id,
      fecha: t.fecha,
      hora_inicio: String(t.hora_inicio || "").slice(0, 5),
      hora_fin: String(t.hora_fin || "").slice(0, 5),
      servicio: servicio?.nombre || "—",
      precio: servicio?.precio ?? 0,
      estado: t.estado,
      cliente: cliente?.nombre || "—",
      profesional: usuarioProfesional?.nombre || "—",
    };
  });

  const completados = detalle.filter((t) => t.estado === "completado");
  const ventasTotales = completados.reduce((suma, t) => suma + t.precio, 0);

  return {
    resumen: {
      ventasTotales,
      completados: completados.length,
      cancelados: detalle.filter((t) => t.estado === "cancelado").length,
      noAsistencias: detalle.filter((t) => t.estado === "no_asistio").length,
      totalReservas: detalle.length,
      ticketPromedio: completados.length
        ? Math.round(ventasTotales / completados.length)
        : 0,
    },
    turnos: detalle,
  };
};
