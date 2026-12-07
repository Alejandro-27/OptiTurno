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

const NEGOCIOS_MOCK: NegocioAdminDTO[] = [
  {
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    nombre: "Barbería El Elegante",
    slug: "barberia-el-elegante",
    categoria: "Estética & Barberías",
    activo: true,
    admin_usuario_id: "11111111-1111-1111-1111-111111111111",
    sucursales: [
      {
        id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
        negocio_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        nombre: "Sede Central Anapoima",
        direccion: "Calle 4 #5-12",
        telefono: "3101234567",
        activo: true,
      },
      {
        id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc",
        negocio_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        nombre: "Sede Norte Bogotá",
        direccion: "Av 19 #100-20",
        telefono: "3101234568",
        activo: true,
      },
    ],
  },
  {
    id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab",
    nombre: "Spa Relax & Wellness",
    slug: "spa-relax",
    categoria: "Salud & Spa",
    activo: true,
    admin_usuario_id: null,
    sucursales: [
      {
        id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
        negocio_id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab",
        nombre: "Sede Principal Chapinero",
        direccion: "Calle 67 #7-30",
        telefono: "3101234560",
        activo: true,
      },
    ],
  },
];

const uuid = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });

export const negociosRepositorioMock: NegociosRepositorio = {
  async listarNegocios() {
    const datos = NEGOCIOS_MOCK.map((n) => ({
      ...n,
      sucursales: n.sucursales.map((s) => ({ ...s })),
    }));
    return {
      datos,
      total: datos.length,
      pagina: 1,
      limite: datos.length,
      paginas: 1,
    };
  },
  async listarNegociosPublico(pagina = 1, limite = 20, busqueda?: string) {
    let datos = NEGOCIOS_MOCK.filter((n) => n.activo);
    if (busqueda) {
      const q = busqueda.toLowerCase();
      datos = datos.filter((n) => n.nombre.toLowerCase().includes(q));
    }
    const from = (pagina - 1) * limite;
    const to = from + limite - 1;
    const paginaDatos = datos.slice(from, to + 1);
    return {
      datos: paginaDatos.map((n) => ({
        ...n,
        sucursales: n.sucursales.filter((s) => s.activo).map((s) => ({ ...s })),
      })),
      total: datos.length,
      pagina,
      limite,
      paginas: Math.ceil(datos.length / limite),
    };
  },
  async listarSucursalesPublico(negocioId) {
    const negocio = NEGOCIOS_MOCK.find((n) => n.id === negocioId);
    if (!negocio) {
      return [];
    }
    return negocio.sucursales.filter((s) => s.activo).map((s) => ({ ...s }));
  },
  async listarUsuariosAdmin(
    pagina = 1,
    limite = 20,
    busqueda?: string,
    rol?: Rol,
  ) {
    const todos: UsuarioAdminDTO[] = NEGOCIOS_MOCK.flatMap((n) =>
      n.sucursales.flatMap((_s) => ({
        id: n.admin_usuario_id || "",
        nombre: n.nombre,
        email: n.admin_usuario_id || "",
        rol: "admin_negocio" as const,
        telefono: n.sucursales[0]?.telefono || null,
        sucursal_id: n.sucursales[0]?.id || null,
      })),
    );
    let filtrados = todos.filter((u) => u.id);
    if (busqueda) {
      const q = busqueda.toLowerCase();
      filtrados = filtrados.filter(
        (u) =>
          u.nombre.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.telefono || "").toLowerCase().includes(q),
      );
    }
    if (rol) {
      filtrados = filtrados.filter((u) => u.rol === rol);
    }
    const from = (pagina - 1) * limite;
    const to = from + limite - 1;
    const paginaDatos = filtrados.slice(from, to + 1);
    return {
      datos: paginaDatos,
      total: filtrados.length,
      pagina,
      limite,
      paginas: Math.ceil(filtrados.length / limite),
    };
  },
  async crearUsuarioAdmin(input) {
    const nuevo: UsuarioAdminDTO = {
      id: uuid(),
      nombre: input.nombre,
      email: input.email,
      rol: input.rol,
      telefono: input.telefono || null,
    };
    return { ...nuevo };
  },
  async actualizarUsuarioAdmin(id, input) {
    const index = NEGOCIOS_MOCK.findIndex((n) => n.admin_usuario_id === id);
    if (index === -1) {
      throw new Error("El usuario no existe.");
    }
    const negocio = NEGOCIOS_MOCK[index];
    const actualizado: UsuarioAdminDTO = {
      id,
      nombre: input.nombre ?? negocio.admin_usuario_id ?? "",
      email: input.email ?? negocio.admin_usuario_id ?? "",
      rol: input.rol ?? "admin_negocio",
      telefono: input.telefono ?? negocio.sucursales[0]?.telefono ?? null,
    };
    return actualizado;
  },
  async eliminarUsuarioAdmin(id) {
    return { id, eliminado: true };
  },
  async crearNegocio(input) {
    const negocio: NegocioAdminDTO = {
      id: uuid(),
      nombre: input.nombre,
      slug: input.slug,
      categoria: input.categoria ?? null,
      activo: true,
      admin_usuario_id: null,
      sucursales: [],
    };
    NEGOCIOS_MOCK.push(negocio);
    return { ...negocio, sucursales: [] };
  },
  async obtenerNegocioPorId(id) {
    const negocio = NEGOCIOS_MOCK.find((n) => n.id === id);
    if (!negocio) {
      throw new Error("El negocio no existe.");
    }
    return {
      ...negocio,
      sucursales: negocio.sucursales.map((s) => ({ ...s })),
    };
  },
  async actualizarNegocio(id, input) {
    const negocio = NEGOCIOS_MOCK.find((n) => n.id === id);
    if (!negocio) {
      throw new Error("El negocio no existe.");
    }
    if (input.nombre !== undefined) {
      negocio.nombre = input.nombre;
    }
    if (input.slug !== undefined) {
      negocio.slug = input.slug;
    }
    if (input.categoria !== undefined) {
      negocio.categoria = input.categoria;
    }
    return {
      ...negocio,
      sucursales: negocio.sucursales.map((s) => ({ ...s })),
    };
  },
  async cambiarEstadoNegocio(id, activo) {
    const negocio = NEGOCIOS_MOCK.find((n) => n.id === id);
    if (!negocio) {
      throw new Error("El negocio no existe.");
    }
    negocio.activo = activo;
    negocio.sucursales.forEach((s) => {
      s.activo = activo;
    });
    return { ...negocio };
  },
  async eliminarNegocio(id, permanente = false) {
    const negocio = NEGOCIOS_MOCK.find((n) => n.id === id);
    if (!negocio) {
      throw new Error("El negocio no existe.");
    }
    if (permanente) {
      const index = NEGOCIOS_MOCK.findIndex((n) => n.id === id);
      NEGOCIOS_MOCK.splice(index, 1);
      return;
    }
    negocio.activo = false;
    negocio.sucursales.forEach((s) => {
      s.activo = false;
    });
  },
  // Mock de solicitudes (vacías por defecto)
  async crearSolicitudNegocio(input) {
    const solicitud: SolicitudNegocioDTO = {
      id: uuid(),
      usuario_id: "usr-mock",
      nombre_negocio: input.nombre_negocio,
      slug_sugerido: input.slug_sugerido,
      categoria: input.categoria ?? null,
      telefono: input.telefono ?? null,
      direccion_sede: input.direccion_sede ?? null,
      descripcion: input.descripcion ?? null,
      estado: "pendiente",
      motivo_rechazo: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      usuarios: null,
    };
    return solicitud;
  },
  async listarSolicitudesNegocio() {
    return [];
  },
  async aprobarSolicitudNegocio(id) {
    return {
      negocio: { id, nombre: "Negocio aprobado (mock)", slug: "negocio-mock" },
      sucursal: { id: uuid(), nombre: "Sede Principal (mock)" },
    };
  },
  async rechazarSolicitudNegocio(_id, _motivo_rechazo) {
    return { id: _id, estado: "rechazada" };
  },
  async crearSucursal(input) {
    const negocio = NEGOCIOS_MOCK.find((n) => n.id === input.negocio_id);
    if (!negocio) {
      throw new Error("El negocio no existe.");
    }
    const sucursal: SucursalAdminDTO = {
      id: uuid(),
      negocio_id: input.negocio_id,
      nombre: input.nombre,
      direccion: input.direccion,
      telefono: input.telefono,
      activo: true,
    };
    negocio.sucursales.push(sucursal);
    return { ...sucursal };
  },
  async actualizarSucursal(id, input) {
    for (const negocio of NEGOCIOS_MOCK) {
      const sucursal = negocio.sucursales.find((s) => s.id === id);
      if (!sucursal) {
        continue;
      }
      if (input.nombre !== undefined) {
        sucursal.nombre = input.nombre;
      }
      if (input.direccion !== undefined) {
        sucursal.direccion = input.direccion;
      }
      if (input.telefono !== undefined) {
        sucursal.telefono = input.telefono;
      }
      if (input.activo !== undefined) {
        sucursal.activo = input.activo;
      }
      return { ...sucursal };
    }
    throw new Error("La sucursal no existe.");
  },
  async eliminarSucursal(id) {
    for (const negocio of NEGOCIOS_MOCK) {
      const sucursal = negocio.sucursales.find((s) => s.id === id);
      if (!sucursal) {
        continue;
      }
      sucursal.activo = false;
      return;
    }
    throw new Error("La sucursal no existe.");
  },
  async listarUsuariosNegocio() {
    return [
      {
        id: "usr-001",
        nombre: "Alejandro Vargas",
        email: "admin@optiturno.com",
        rol: "admin_negocio",
      },
      {
        id: "usr-1102",
        nombre: "Carlos Méndez",
        email: "empleado@optiturno.com",
        rol: "empleado",
      },
    ];
  },
};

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
