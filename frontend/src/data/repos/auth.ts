import type { SesionDTO, UsuarioSesionDTO } from "../../api/dto";
import type { Rol } from "../../types/enums";
import {
  setSessionToken,
  setSesionPersistida,
  getSesionPersistida,
} from "../session";
import {
  loginUsuario,
  registrarUsuario,
  obtenerPerfil as obtenerPerfilApi,
  actualizarPerfil as actualizarPerfilApi,
  googleLogin,
} from "../../api/usuarios.api";
import { obtenerSupabase } from "../../config/supabase";
import { agregarUsuarioMock } from "./usuarios";

export interface RegistrarCuentaInput {
  email: string;
  password: string;
  nombre: string;
  telefono?: string;
  rol?: Rol;
  // Honeypot anti-spam: campo oculto que los bots rellenan. El backend lo ignora.
  web?: string;
  // Consentimiento RGPD: el backend los exige true (400 en caso contrario).
  acepto_terminos?: boolean;
  acepto_privacidad?: boolean;
}

export interface AuthRepositorio {
  login(email: string, password: string): Promise<SesionDTO>;
  registrar(datos: RegistrarCuentaInput): Promise<SesionDTO>;
  logout(): Promise<void>;
  recuperarSesion(): Promise<SesionDTO | null>;
  obtenerPerfil(): Promise<UsuarioSesionDTO>;
  actualizarPerfil(datos: {
    nombre?: string;
    telefono?: string;
  }): Promise<UsuarioSesionDTO>;
  // Inicia el flujo de OAuth con Google (redirige al proveedor).
  googleOAuth(): Promise<void>;
  // Sincroniza un access_token de Supabase (Google OAuth) con el backend.
  sincronizarGoogle(accessToken: string): Promise<SesionDTO>;
}

const USUARIO_ADMIN = {
  email: "admin@optiturno.com",
  password: "password123",
};

const USUARIO_ADMIN_DTO: UsuarioSesionDTO = {
  id: "usr-001",
  email: USUARIO_ADMIN.email,
  nombre: "Alejandro Vargas",
  rol: "superadmin",
  telefono: null,
};

const USUARIO_EMPLEADO = {
  email: "empleado@optiturno.com",
  password: "password123",
};

const USUARIO_EMPLEADO_DTO: UsuarioSesionDTO = {
  id: "usr-1102",
  email: USUARIO_EMPLEADO.email,
  nombre: "Carlos Méndez",
  rol: "empleado",
  telefono: null,
};

const USUARIO_CLIENTE = {
  email: "cliente@optiturno.com",
  password: "password123",
};

const USUARIO_CLIENTE_DTO: UsuarioSesionDTO = {
  id: "usr-1104",
  email: USUARIO_CLIENTE.email,
  nombre: "Valentina Rojas",
  rol: "cliente",
  telefono: null,
};

// Cuentas registradas en memoria durante la sesión del navegador (entorno de prueba)
const cuentasRegistradas: Array<{
  email: string;
  password: string;
  id: string;
  nombre: string;
  telefono?: string;
  rol: Rol;
}> = [];

export const authRepositorioMock: AuthRepositorio = {
  async login(email, password) {
    const normalizado = email.trim().toLowerCase();
    if (
      normalizado === USUARIO_ADMIN.email &&
      password === USUARIO_ADMIN.password
    ) {
      const sesion: SesionDTO = {
        token: "TOKEN_SIMULADO_SUPERADMIN",
        usuario: { ...USUARIO_ADMIN_DTO },
      };
      setSesionPersistida(sesion);
      return sesion;
    }
    if (
      normalizado === USUARIO_EMPLEADO.email &&
      password === USUARIO_EMPLEADO.password
    ) {
      const sesion: SesionDTO = {
        token: "TOKEN_SIMULADO_EMPLEADO",
        usuario: { ...USUARIO_EMPLEADO_DTO },
      };
      setSesionPersistida(sesion);
      return sesion;
    }
    const cuenta = cuentasRegistradas.find(
      (c) => c.email === normalizado && c.password === password,
    );
    if (cuenta) {
      const sesion: SesionDTO = {
        token: `TOKEN_SIMULADO_${cuenta.id}`,
        usuario: {
          id: cuenta.id,
          email: cuenta.email,
          nombre: cuenta.nombre,
          rol: cuenta.rol,
        },
      };
      setSesionPersistida(sesion);
      return sesion;
    }
    if (
      normalizado === USUARIO_CLIENTE.email &&
      password === USUARIO_CLIENTE.password
    ) {
      const sesion: SesionDTO = {
        token: "TOKEN_SIMULADO_CLIENTE",
        usuario: { ...USUARIO_CLIENTE_DTO },
      };
      setSesionPersistida(sesion);
      return sesion;
    }
    throw new Error(
      "Credenciales inválidas. Usa admin@optiturno.com / password123, empleado@optiturno.com / password123, cliente@optiturno.com / password123 o regístrate.",
    );
  },
  async registrar(datos) {
    const normalizado = datos.email.trim().toLowerCase();
    if (cuentasRegistradas.some((c) => c.email === normalizado)) {
      throw new Error("Ya existe una cuenta con ese correo.");
    }
    const id = `usr-${Math.random().toString(36).slice(2, 10)}`;
    cuentasRegistradas.push({
      email: normalizado,
      password: datos.password,
      id,
      nombre: datos.nombre,
      telefono: datos.telefono,
      rol: datos.rol || "cliente",
    });
    // La nueva cuenta también aparece en el panel de gestión de usuarios
    agregarUsuarioMock({
      id,
      nombre: datos.nombre,
      email: normalizado,
      rol: datos.rol || "cliente",
      telefono: datos.telefono || null,
    });
    // El registro entra automáticamente (login implícito)
    return this.login(normalizado, datos.password);
  },
  async logout() {
    setSesionPersistida(null);
    setSessionToken(null);
  },
  async recuperarSesion() {
    return getSesionPersistida();
  },
  async obtenerPerfil() {
    const sesion = getSesionPersistida();
    if (!sesion) {
      throw new Error("Sin sesión activa.");
    }
    return { ...sesion.usuario };
  },
  async actualizarPerfil(datos) {
    const sesion = getSesionPersistida();
    if (!sesion) {
      throw new Error("Sin sesión activa.");
    }
    const perfil: UsuarioSesionDTO = {
      ...sesion.usuario,
      nombre: datos.nombre ?? sesion.usuario.nombre,
      telefono: datos.telefono ?? sesion.usuario.telefono ?? null,
    };
    setSesionPersistida({ ...sesion, usuario: perfil });
    return perfil;
  },
  async googleOAuth() {
    // En modo prueba no hay redirect real de Google. Simula un login de Google
    // creando una cuenta de prueba si no existe.
    const email = "usuario.google@optiturno.com";
    const nombre = "Usuario Google";
    const existente = cuentasRegistradas.find((c) => c.email === email);
    if (!existente) {
      const id = `usr-${Math.random().toString(36).slice(2, 10)}`;
      cuentasRegistradas.push({
        email,
        password: "google-oauth",
        id,
        nombre,
        telefono: null,
        rol: "cliente",
      });
      agregarUsuarioMock({
        id,
        nombre,
        email,
        rol: "cliente",
        telefono: null,
      });
    }
    const cuenta = cuentasRegistradas.find((c) => c.email === email)!;
    const sesion: SesionDTO = {
      token: `TOKEN_SIMULADO_GOOGLE_${cuenta.id}`,
      usuario: {
        id: cuenta.id,
        email: cuenta.email,
        nombre: cuenta.nombre,
        rol: cuenta.rol,
      },
    };
    setSesionPersistida(sesion);
  },
  async sincronizarGoogle(_accessToken) {
    // Modo prueba: simula la sincronización devolviendo una sesión de Google.
    const email = "usuario.google@optiturno.com";
    const cuenta = cuentasRegistradas.find((c) => c.email === email);
    if (!cuenta) {
      throw new Error("No se encontró la cuenta de Google.");
    }
    const sesion: SesionDTO = {
      token: `TOKEN_SIMULADO_GOOGLE_${cuenta.id}`,
      usuario: {
        id: cuenta.id,
        email: cuenta.email,
        nombre: cuenta.nombre,
        rol: cuenta.rol,
      },
    };
    setSesionPersistida(sesion);
    return sesion;
  },
};

export const authRepositorioApi: AuthRepositorio = {
  async login(email, password) {
    const sesion = await loginUsuario({ email, password });
    setSesionPersistida(sesion);
    return sesion;
  },
  async registrar(datos) {
    const perfil = await registrarUsuario({
      email: datos.email,
      password: datos.password,
      nombre: datos.nombre,
      telefono: datos.telefono,
      rol: datos.rol || "cliente",
      web: datos.web,
      acepto_terminos: datos.acepto_terminos,
      acepto_privacidad: datos.acepto_privacidad,
    });
    // El registro entra automáticamente (login implícito)
    const sesion = await loginUsuario({
      email: datos.email,
      password: datos.password,
    });
    return { token: sesion.token, usuario: perfil };
  },
  async logout() {
    setSesionPersistida(null);
    setSessionToken(null);
  },
  async recuperarSesion() {
    return getSesionPersistida();
  },
  async obtenerPerfil() {
    return obtenerPerfilApi();
  },
  async actualizarPerfil(datos) {
    return actualizarPerfilApi(datos);
  },
  async googleOAuth() {
    const supabase = await obtenerSupabase();
    if (!supabase) {
      throw new Error("Supabase no está configurado en el frontend.");
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}`,
      },
    });
  },
  async sincronizarGoogle(accessToken) {
    const sesion = await googleLogin(accessToken);
    setSesionPersistida(sesion);
    return sesion;
  },
};
