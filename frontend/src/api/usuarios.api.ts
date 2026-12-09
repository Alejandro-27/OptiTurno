import { apiClient } from "./api.client";
import type {
  EditarUsuarioInputDTO,
  LoginUsuarioInput,
  RegistrarUsuarioInput,
  SesionDTO,
  UsuarioAdminDTO,
  UsuarioSesionDTO,
} from "./dto";

// Inicia sesión (clientes PWA y comercios): devuelve el token JWT + perfil espejo
export const loginUsuario = async (
  datos: LoginUsuarioInput,
): Promise<SesionDTO> => {
  const { data } = await apiClient.post<SesionDTO>("/usuarios/login", datos);
  return data;
};

// Registra la cuenta (Supabase Auth + perfil espejo en 'usuarios' con rol)
export const registrarUsuario = async (
  datos: RegistrarUsuarioInput,
): Promise<UsuarioSesionDTO> => {
  const { data } = await apiClient.post<UsuarioSesionDTO>(
    "/usuarios/registrar",
    datos,
  );
  return data;
};

// Perfil del usuario autenticado (GET /usuarios/me)
export const obtenerPerfil = async (): Promise<UsuarioSesionDTO> => {
  const { data } = await apiClient.get<UsuarioSesionDTO>("/usuarios/me");
  return data;
};

// Actualiza nombre/teléfono/foto del perfil propio (PUT /usuarios/me)
export const actualizarPerfil = async (datos: {
  nombre?: string;
  telefono?: string;
  imagen_perfil?: string | null;
}): Promise<UsuarioSesionDTO> => {
  const { data } = await apiClient.put<UsuarioSesionDTO>("/usuarios/me", datos);
  return data;
};

// Lista todos los usuarios del sistema (solo superadmin)
export const listarUsuarios = async (): Promise<UsuarioAdminDTO[]> => {
  const { data } = await apiClient.get<UsuarioAdminDTO[]>("/usuarios");
  return data;
};

// Edita el correo (único) y/o el rol de un usuario (solo superadmin)
export const editarUsuario = async (
  id: string,
  datos: EditarUsuarioInputDTO,
): Promise<UsuarioAdminDTO> => {
  const { data } = await apiClient.patch<UsuarioAdminDTO>(
    `/usuarios/${id}`,
    datos,
  );
  return data;
};

// Google OAuth: sincroniza el access_token de Supabase con el backend
// y devuelve la sesión de OptiTurno (token + perfil).
export const googleLogin = async (accessToken: string): Promise<SesionDTO> => {
  const { data } = await apiClient.post<SesionDTO>("/usuarios/google", {
    access_token: accessToken,
  });
  return data;
};
