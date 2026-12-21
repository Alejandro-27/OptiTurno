import type { DayAvailability } from "../../types";
import {
  obtenerDisponibilidadSemanal,
  guardarDisponibilidadSemanal,
} from "../../api/disponibilidad.api";

export interface DisponibilidadRepositorio {
  listarDisponibilidad(): Promise<DayAvailability[]>;
  guardarDisponibilidad(
    schedule: DayAvailability[],
  ): Promise<DayAvailability[]>;
}

export const disponibilidadRepositorioApi: DisponibilidadRepositorio = {
  async listarDisponibilidad() {
    return obtenerDisponibilidadSemanal();
  },
  async guardarDisponibilidad(schedule) {
    return guardarDisponibilidadSemanal(schedule);
  },
};
