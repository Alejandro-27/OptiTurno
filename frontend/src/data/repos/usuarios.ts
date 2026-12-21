import type { EditarUsuarioInputDTO, UsuarioAdminDTO } from "../../api/dto";
import {
  editarUsuario as editarUsuarioApi,
  listarUsuarios as listarUsuariosApi,
} from "../../api/usuarios.api";

export interface UsuariosRepositorio {
  listarUsuarios(): Promise<UsuarioAdminDTO[]>;
  editarUsuario(
    id: string,
    datos: EditarUsuarioInputDTO,
  ): Promise<UsuarioAdminDTO>;
}

export const usuariosRepositorioApi: UsuariosRepositorio = {
  async listarUsuarios() {
    return listarUsuariosApi();
  },
  async editarUsuario(id, datos) {
    return editarUsuarioApi(id, datos);
  },
};
