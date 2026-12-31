import { apiClient } from "./api.client";

export interface InformeResumenDTO {
  ventasTotales: number;
  completados: number;
  cancelados: number;
  noAsistencias: number;
  totalReservas: number;
  ticketPromedio: number;
}

export interface InformeTurnoDTO {
  id: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  servicio: string;
  precio: number;
  estado: string;
  cliente: string;
  profesional: string;
}

export interface InformeKpiDTO {
  resumen: InformeResumenDTO;
  turnos: InformeTurnoDTO[];
}

export interface FiltrosInforme {
  fecha_inicio?: string;
  fecha_fin?: string;
  profesional_id?: string;
  estado?: string;
}

// KPIs + detalle de turnos del comercio (acotado a la sucursal del admin)
export const obtenerInformeKpi = async (
  filtros: FiltrosInforme,
): Promise<InformeKpiDTO> => {
  const params: Record<string, string> = {};
  if (filtros.fecha_inicio) {
    params.fecha_inicio = filtros.fecha_inicio;
  }
  if (filtros.fecha_fin) {
    params.fecha_fin = filtros.fecha_fin;
  }
  if (filtros.profesional_id) {
    params.profesional_id = filtros.profesional_id;
  }
  if (filtros.estado) {
    params.estado = filtros.estado;
  }
  const { data } = await apiClient.get<InformeKpiDTO>("/informes/kpi", {
    params,
  });
  return data;
};
