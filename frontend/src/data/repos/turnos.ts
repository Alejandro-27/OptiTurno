import type { BookingEvent } from "../../types";
import type { DisponibilidadDTO, MisTurnoDTO } from "../../api/dto";
import {
  obtenerDisponibilidad,
  reservarTurno,
  obtenerMisTurnos,
  cancelarTurno as cancelarTurnoApi,
  reagendarTurno as reagendarTurnoApi,
  listarTurnosAdmin,
  cambiarEstadoTurno as cambiarEstadoTurnoApi,
} from "../../api/turnos.api";
import { colorDesdeId, iconoDesdeNombre, turnoAdminDtoToUI } from "../mappers";

export interface ReservarTurnoInput {
  cliente_id: string;
  profesional_id: string;
  servicio_id: string;
  fecha: string;
  hora_inicio: string;
  cliente_nombre: string;
  servicio_nombre: string;
  servicio_precio?: number;
  // Consentimiento RGPD exigido por el backend.
  acepto_condiciones?: boolean;
}

export interface ReservarTurnoResultado {
  turno: BookingEvent;
}

export type EstadoCierreComercio = "completado" | "no_asistio";

export interface TurnosRepositorio {
  listarTurnos(): Promise<BookingEvent[]>;
  reservarTurno(input: ReservarTurnoInput): Promise<ReservarTurnoResultado>;
  cancelarTurno(id: string, motivo?: string): Promise<void>;
  cambiarEstadoTurno(id: string, estado: EstadoCierreComercio): Promise<void>;
  reagendarTurnoAdmin(
    id: string,
    nuevaFecha: string,
    nuevaHoraInicio: string,
  ): Promise<void>;
  obtenerDisponibilidad(
    profesionalId: string,
    fecha: string,
  ): Promise<DisponibilidadDTO>;
  listarMisTurnos(clienteId: string): Promise<MisTurnoDTO[]>;
  cancelarTurnoCliente(id: string, motivo?: string): Promise<MisTurnoDTO>;
  reagendarTurnoCliente(
    id: string,
    nuevaFecha: string,
    nuevaHoraInicio: string,
  ): Promise<MisTurnoDTO>;
}

export const turnosRepositorioApi: TurnosRepositorio = {
  async listarTurnos() {
    const dtos = await listarTurnosAdmin();
    return dtos.map(turnoAdminDtoToUI);
  },
  async reservarTurno(input) {
    const resp = await reservarTurno({
      cliente_id: input.cliente_id,
      profesional_id: input.profesional_id,
      servicio_id: input.servicio_id,
      fecha: input.fecha,
      hora_inicio: input.hora_inicio,
      acepto_condiciones: input.acepto_condiciones,
    });
    const turnoBackend = resp.turno;
    const nuevo: BookingEvent = {
      id: turnoBackend.id,
      clientName: input.cliente_nombre,
      serviceName: input.servicio_nombre,
      timeStart: turnoBackend.hora_inicio,
      timeEnd: turnoBackend.hora_fin,
      columnId: input.profesional_id,
      color: colorDesdeId(input.profesional_id),
      icon: iconoDesdeNombre(input.servicio_nombre),
    };
    return { turno: nuevo };
  },
  async cancelarTurno(id, motivo) {
    await cancelarTurnoApi(id, motivo);
  },
  async cambiarEstadoTurno(id, estado) {
    await cambiarEstadoTurnoApi(id, estado);
  },
  async reagendarTurnoAdmin(id, nuevaFecha, nuevaHoraInicio) {
    await reagendarTurnoApi(id, nuevaFecha, nuevaHoraInicio);
  },
  async obtenerDisponibilidad(profesionalId, fecha) {
    return obtenerDisponibilidad(profesionalId, fecha);
  },
  async listarMisTurnos() {
    return obtenerMisTurnos();
  },
  async cancelarTurnoCliente(id, motivo) {
    return cancelarTurnoApi(id, motivo);
  },
  async reagendarTurnoCliente(id, nuevaFecha, nuevaHoraInicio) {
    return reagendarTurnoApi(id, nuevaFecha, nuevaHoraInicio);
  },
};
