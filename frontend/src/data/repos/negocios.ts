import type {
  NegocioAdminDTO,
  NegociosListResponse,
  SucursalAdminDTO,
  SucursalPublicaDTO,
  CrearNegocioInputDTO,
  ActualizarNegocioInputDTO,
  CrearSucursalInputDTO,
  ActualizarSucursalInputDTO,
  SolicitudNegocioDTO,
  CrearSolicitudNegocioInputDTO,
  UsuarioAdminDTO,
  CrearUsuarioAdminInputDTO,
  ListarUsuariosAdminResponse,
  ActualizarUsuarioAdminInputDTO,
  Rol,
} from "../../api/dto";
import {
  listarNegocios as listarNegociosApi,
  crearNegocio as crearNegocioApi,
  actualizarNegocio as actualizarNegocioApi,
  eliminarNegocio as eliminarNegocioApi,
  obtenerNegocioPorId as obtenerNegocioPorIdApi,
  crearSucursal as crearSucursalApi,
  actualizarSucursal as actualizarSucursalApi,
  eliminarSucursal as eliminarSucursalApi,
  listarUsuariosNegocio as listarUsuariosNegocioApi,
  crearSolicitudNegocio as crearSolicitudNegocioApi,
  listarSolicitudesNegocio as listarSolicitudesNegocioApi,
  aprobarSolicitudNegocio as aprobarSolicitudNegocioApi,
  rechazarSolicitudNegocio as rechazarSolicitudNegocioApi,
  cambiarEstadoNegocio as cambiarEstadoNegocioApi,
  listarNegociosPublicoApi,
  listarSucursalesPublicoApi,
  listarUsuariosAdmin as listarUsuariosAdminApi,
  crearUsuarioAdmin as crearUsuarioAdminApi,
  actualizarUsuarioAdmin as actualizarUsuarioAdminApi,
  eliminarUsuarioAdmin as eliminarUsuarioAdminApi,
} from "../../api/negocios.api";

export interface NegociosRepositorio {
  listarNegocios(): Promise<NegociosListResponse>;
  obtenerNegocioPorId(id: string): Promise<NegocioAdminDTO>;
  crearNegocio(input: CrearNegocioInputDTO): Promise<NegocioAdminDTO>;
  actualizarNegocio(
    id: string,
    input: ActualizarNegocioInputDTO,
  ): Promise<NegocioAdminDTO>;
  cambiarEstadoNegocio(id: string, activo: boolean): Promise<NegocioAdminDTO>;
  eliminarNegocio(id: string, permanente?: boolean): Promise<void>;
  crearSucursal(input: CrearSucursalInputDTO): Promise<SucursalAdminDTO>;
  actualizarSucursal(
    id: string,
    input: ActualizarSucursalInputDTO,
  ): Promise<SucursalAdminDTO>;
  eliminarSucursal(id: string): Promise<void>;
  listarUsuariosNegocio(
    negocioId: string,
  ): Promise<Array<{ id: string; nombre: string; email: string; rol: string }>>;
  // Solicitudes de negocio
  crearSolicitudNegocio(
    input: CrearSolicitudNegocioInputDTO,
  ): Promise<SolicitudNegocioDTO>;
  listarSolicitudesNegocio(): Promise<SolicitudNegocioDTO[]>;
  aprobarSolicitudNegocio(id: string): Promise<{
    negocio: { id: string; nombre: string; slug: string };
    sucursal: { id: string; nombre: string };
  }>;
  rechazarSolicitudNegocio(
    id: string,
    motivo_rechazo?: string,
  ): Promise<{ id: string; estado: string }>;
  // Catálogo público (cliente)
  listarNegociosPublico(
    pagina?: number,
    limite?: number,
    busqueda?: string,
  ): Promise<NegociosListResponse>;
  listarSucursalesPublico(negocioId: string): Promise<SucursalPublicaDTO[]>;
  // Gestión de usuarios para superadmin
  listarUsuariosAdmin(
    pagina?: number,
    limite?: number,
    busqueda?: string,
    rol?: Rol,
  ): Promise<ListarUsuariosAdminResponse>;
  crearUsuarioAdmin(input: CrearUsuarioAdminInputDTO): Promise<UsuarioAdminDTO>;
  actualizarUsuarioAdmin(
    id: string,
    input: ActualizarUsuarioAdminInputDTO,
  ): Promise<UsuarioAdminDTO>;
  eliminarUsuarioAdmin(id: string): Promise<{ id: string; eliminado: boolean }>;
}

export const negociosRepositorioApi: NegociosRepositorio = {
  async listarNegocios() {
    return listarNegociosApi();
  },
  async obtenerNegocioPorId(id) {
    return obtenerNegocioPorIdApi(id);
  },
  async crearNegocio(input) {
    return crearNegocioApi(input);
  },
  async actualizarNegocio(id, input) {
    return actualizarNegocioApi(id, input);
  },
  async cambiarEstadoNegocio(id, activo) {
    return cambiarEstadoNegocioApi(id, activo);
  },
  async eliminarNegocio(id, permanente = false) {
    return eliminarNegocioApi(id, permanente);
  },
  async crearSucursal(input) {
    return crearSucursalApi(input);
  },
  async actualizarSucursal(id, input) {
    return actualizarSucursalApi(id, input);
  },
  async eliminarSucursal(id) {
    return eliminarSucursalApi(id);
  },
  async listarUsuariosNegocio(negocioId) {
    return listarUsuariosNegocioApi(negocioId);
  },
  async crearSolicitudNegocio(input) {
    return crearSolicitudNegocioApi(input);
  },
  async listarSolicitudesNegocio() {
    return listarSolicitudesNegocioApi();
  },
  async aprobarSolicitudNegocio(id) {
    return aprobarSolicitudNegocioApi(id);
  },
  async rechazarSolicitudNegocio(id, motivo_rechazo) {
    return rechazarSolicitudNegocioApi(id, motivo_rechazo);
  },
  async listarNegociosPublico(pagina, limite, busqueda) {
    return listarNegociosPublicoApi(pagina, limite, busqueda);
  },
  async listarSucursalesPublico(negocioId) {
    return listarSucursalesPublicoApi(negocioId);
  },
  async listarUsuariosAdmin(pagina, limite, busqueda, rol) {
    return listarUsuariosAdminApi(pagina, limite, busqueda, rol);
  },
  async crearUsuarioAdmin(input) {
    return crearUsuarioAdminApi(input);
  },
  async actualizarUsuarioAdmin(id, input) {
    return actualizarUsuarioAdminApi(id, input);
  },
  async eliminarUsuarioAdmin(id) {
    return eliminarUsuarioAdminApi(id);
  },
};
