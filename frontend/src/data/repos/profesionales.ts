import type { Profesional, DayAvailability } from "../../types";
import { obtenerProfesionales } from "../../api/negocios.api";
import {
  crearProfesional as crearProfesionalApi,
  editarProfesional as editarProfesionalApi,
  eliminarProfesional as eliminarProfesionalApi,
  obtenerHorarioSemanal as obtenerHorarioSemanalApi,
  guardarHorarioSemanal as guardarHorarioSemanalApi,
  type CrearProfesionalInput,
  type EditarProfesionalInput,
} from "../../api/profesionales.api";
import { profesionalDtoToUI } from "../mappers";

export interface DatosCrearProfesional {
  nombre: string;
  email: string;
  especialidad?: string;
  telefono?: string;
  // Contraseña de la cuenta (mínimo 6 caracteres)
  password: string;
  // Rol de la cuenta creada (por defecto: empleado)
  rol?: "empleado" | "admin_negocio";
}

export interface DatosEditarProfesional {
  nombre?: string;
  especialidad?: string;
  telefono?: string;
}

export interface ProfesionalesRepositorio {
  listarProfesionales(sucursalId?: string): Promise<Profesional[]>;
  crearProfesional(
    datos: DatosCrearProfesional,
    sucursalId?: string,
  ): Promise<Profesional>;
  editarProfesional(
    id: string,
    datos: DatosEditarProfesional,
  ): Promise<Profesional>;
  eliminarProfesional(id: string): Promise<void>;
  obtenerHorarioSemanal(id: string): Promise<DayAvailability[]>;
  guardarHorarioSemanal(
    id: string,
    schedule: DayAvailability[],
  ): Promise<DayAvailability[]>;
}

export const profesionalesRepositorioApi: ProfesionalesRepositorio = {
  async listarProfesionales(sucursalId) {
    if (!sucursalId) {
      return [];
    }
    const dtos = await obtenerProfesionales(sucursalId);
    return dtos.map(profesionalDtoToUI);
  },
  async crearProfesional(datos, sucursalId) {
    if (!sucursalId) {
      throw new Error(
        "Aún no hay una sucursal activa. Crea o selecciona una sucursal primero.",
      );
    }
    const input: CrearProfesionalInput = {
      sucursal_id: sucursalId,
      nombre: datos.nombre,
      email: datos.email,
      especialidad: datos.especialidad,
      telefono: datos.telefono,
      password: datos.password,
      rol: datos.rol,
    };
    const dto = await crearProfesionalApi(input);
    return profesionalDtoToUI(dto);
  },
  async editarProfesional(id, datos) {
    const input: EditarProfesionalInput = {
      nombre: datos.nombre,
      especialidad: datos.especialidad,
      telefono: datos.telefono,
    };
    const dto = await editarProfesionalApi(id, input);
    return profesionalDtoToUI(dto);
  },
  async eliminarProfesional(id) {
    await eliminarProfesionalApi(id);
  },
  async obtenerHorarioSemanal(id) {
    return obtenerHorarioSemanalApi(id);
  },
  async guardarHorarioSemanal(id, schedule) {
    return guardarHorarioSemanalApi(id, schedule);
  },
};
