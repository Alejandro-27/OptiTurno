import type { BookingEvent } from "../../types";
import { initialBookings } from "../../data/index";
import type { DisponibilidadDTO, MisTurnoDTO } from "../../api/dto";
import { obtenerAusenciasMock } from "./ausencias";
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

let cacheTurnos: BookingEvent[] | null = null;

// Fechas relativas (modo de prueba): los turnos demo caen hoy/mismo día para
// que el Calendario Maestro y sus filtros por día/estado sean visibles.
const fechaHoy = () => new Date().toISOString().slice(0, 10);

const semillaTurnos = (): BookingEvent[] =>
  initialBookings.map((b, i) => ({
    ...b,
    fecha: fechaHoy(),
    estado: i === 4 ? "cancelado" : i === 3 ? "pendiente_pago" : "confirmado",
  }));

let cacheMisTurnos: MisTurnoDTO[] | null = null;

const semillaMisTurnos = (): MisTurnoDTO[] => [
  {
    id: "mis-0001",
    fecha: new Date().toISOString().slice(0, 10),
    hora_inicio: "10:00:00",
    hora_fin: "10:45:00",
    estado: "pendiente_pago",
    created_at: new Date().toISOString(),
    servicios: {
      nombre: "Corte Clásico",
      precio: 30000,
      duracion_minutos: 45,
    },
    profesionales: {
      id: "elena",
      especialidad: "Barbería",
      usuarios: { nombre: "Elena Ríos" },
    },
  },
  {
    id: "mis-0002",
    fecha: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    hora_inicio: "14:30:00",
    hora_fin: "15:00:00",
    estado: "confirmado",
    created_at: new Date().toISOString(),
    servicios: {
      nombre: "Afeitado Clásico",
      precio: 18000,
      duracion_minutos: 30,
    },
    profesionales: {
      id: "carlos",
      especialidad: "Estilismo",
      usuarios: { nombre: "Carlos Méndez" },
    },
  },
];

export const turnosRepositorioMock: TurnosRepositorio = {
  async listarTurnos() {
    if (!cacheTurnos) {
      cacheTurnos = semillaTurnos();
    }
    return cacheTurnos;
  },
  async reservarTurno(input) {
    const finish = new Date(`1970-01-01T${input.hora_inicio}:00`);
    finish.setMinutes(finish.getMinutes() + 45);
    const nuevo: BookingEvent = {
      id: crypto.randomUUID(),
      clientName: input.cliente_nombre,
      serviceName: input.servicio_nombre,
      timeStart: input.hora_inicio,
      timeEnd: finish.toTimeString().slice(0, 5),
      columnId: input.profesional_id,
      color: colorDesdeId(input.profesional_id),
      icon: iconoDesdeNombre(input.servicio_nombre),
      fecha: input.fecha,
      estado: "pendiente_pago",
    };
    cacheTurnos = [nuevo, ...(cacheTurnos || semillaTurnos())];
    return { turno: nuevo };
  },
  async cancelarTurno(id, motivo) {
    cacheTurnos = (cacheTurnos || semillaTurnos()).map((b) =>
      b.id === id
        ? {
            ...b,
            estado: "cancelado",
            motivoCancelacion: motivo || null,
            canceladoPor: "comercio",
          }
        : b,
    );
  },
  async cambiarEstadoTurno(id, estado) {
    cacheTurnos = (cacheTurnos || semillaTurnos()).map((b) =>
      b.id === id ? { ...b, estado } : b,
    );
  },
  async reagendarTurnoAdmin(id, nuevaFecha, nuevaHoraInicio) {
    const base = cacheTurnos || semillaTurnos();
    const original = base.find((b) => b.id === id);
    if (!original) {
      throw new Error("El turno no existe.");
    }
    cacheTurnos = base
      .map((b) => (b.id === id ? { ...b, estado: "reagendado" } : b))
      .concat({
        ...original,
        id: crypto.randomUUID(),
        fecha: nuevaFecha,
        timeStart: nuevaHoraInicio,
        estado: "confirmado",
      });
  },
  async obtenerDisponibilidad(profesionalId, fecha) {
    const horaCorta = (hora: string) => hora.slice(0, 5);
    const fin = (hora: string) => {
      const d = new Date(`1970-01-01T${hora}:00`);
      d.setMinutes(d.getMinutes() + 30);
      return d.toTimeString().slice(0, 5);
    };

    const fechaConsulta = fecha || new Date().toISOString().slice(0, 10);

    const ausencias = obtenerAusenciasMock().filter(
      (a) => a.fecha === fechaConsulta && a.profesional_id === profesionalId,
    );

    if (ausencias.some((a) => !a.hora_inicio)) {
      return {
        fecha: fechaConsulta,
        jornadaLaboral: { inicio: "09:00", fin: "18:00" },
        bloquesOcupados: [],
      };
    }

    const franjasAusentes = ausencias
      .filter((a) => a.hora_inicio && a.hora_fin)
      .map((a) => ({
        hora_inicio: horaCorta(a.hora_inicio!),
        hora_fin: horaCorta(a.hora_fin!),
      }));

    return {
      fecha: fechaConsulta,
      jornadaLaboral: { inicio: "09:00", fin: "18:00" },
      bloquesOcupados: [
        { hora_inicio: "10:00", hora_fin: fin("10:00") },
        { hora_inicio: "12:00", hora_fin: fin("12:00") },
        { hora_inicio: "14:00", hora_fin: fin("14:00") },
        ...franjasAusentes,
      ],
    };
  },
  async listarMisTurnos() {
    if (!cacheMisTurnos) {
      cacheMisTurnos = semillaMisTurnos();
    }
    return cacheMisTurnos;
  },
  async cancelarTurnoCliente(id, _motivo) {
    const turnos = await this.listarMisTurnos();
    const turno = turnos.find((t) => t.id === id);
    if (!turno) {
      throw new Error("El turno no existe.");
    }
    if (turno.estado === "cancelado") {
      throw new Error("El turno ya se encuentra cancelado.");
    }
    turno.estado = "cancelado";
    return turno;
  },
  async reagendarTurnoCliente(id, nuevaFecha, nuevaHoraInicio) {
    const turnos = await this.listarMisTurnos();
    const turno = turnos.find((t) => t.id === id);
    if (!turno) {
      throw new Error("El turno no existe.");
    }
    if (turno.estado === "cancelado" || turno.estado === "reagendado") {
      throw new Error("No se puede reagendar este turno.");
    }
    turno.estado = "reagendado";
    const nuevo: MisTurnoDTO = {
      ...turno,
      id: crypto.randomUUID(),
      fecha: nuevaFecha,
      hora_inicio: `${nuevaHoraInicio}:00`,
      estado: "confirmado",
    };
    cacheMisTurnos = [...turnos, nuevo];
    return nuevo;
  },
};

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
