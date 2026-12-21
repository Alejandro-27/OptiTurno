import type { AusenciaDTO, CrearAusenciaDTO } from "../../api/dto";
import {
  listarAusencias,
  crearAusencias,
  eliminarAusencia as eliminarAusenciaApi,
} from "../../api/ausencias.api";

export interface AusenciasRepositorio {
  listarAusencias(): Promise<AusenciaDTO[]>;
  crearAusencias(datos: CrearAusenciaDTO): Promise<AusenciaDTO[]>;
  eliminarAusencia(id: string): Promise<void>;
}

export const ausenciasRepositorioApi: AusenciasRepositorio = {
  async listarAusencias() {
    return listarAusencias();
  },
  async crearAusencias(datos) {
    return crearAusencias(datos);
  },
  async eliminarAusencia(id) {
    await eliminarAusenciaApi(id);
  },
};
