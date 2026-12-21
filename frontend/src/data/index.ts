import { serviciosRepositorioApi } from "./repos/servicios";
import { turnosRepositorioApi } from "./repos/turnos";
import { actividadRepositorioApi } from "./repos/actividad";
import { disponibilidadRepositorioApi } from "./repos/disponibilidad";
import { authRepositorioApi } from "./repos/auth";
import { profesionalesRepositorioApi } from "./repos/profesionales";
import { sucursalesRepositorioApi } from "./repos/sucursales";
import { ausenciasRepositorioApi } from "./repos/ausencias";
import { usuariosRepositorioApi } from "./repos/usuarios";
import { negociosRepositorioApi } from "./repos/negocios";

export const repositorios = {
  servicios: serviciosRepositorioApi,
  turnos: turnosRepositorioApi,
  actividad: actividadRepositorioApi,
  disponibilidad: disponibilidadRepositorioApi,
  auth: authRepositorioApi,
  profesionales: profesionalesRepositorioApi,
  sucursales: sucursalesRepositorioApi,
  ausencias: ausenciasRepositorioApi,
  usuarios: usuariosRepositorioApi,
  negocios: negociosRepositorioApi,
};

export * from "./session";
export * from "./mappers";
