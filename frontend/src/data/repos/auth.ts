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
