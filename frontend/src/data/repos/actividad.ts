import type { ActivityLog } from "../../types";
import { obtenerActividad } from "../../api/actividad.api";
import { activityLogDtoToUI } from "../mappers";

export interface ActividadRepositorio {
  listarActividad(): Promise<ActivityLog[]>;
}

export const actividadRepositorioApi: ActividadRepositorio = {
  async listarActividad() {
    const dtos = await obtenerActividad();
    return dtos.map(activityLogDtoToUI);
  },
};
