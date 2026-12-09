import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

export const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || "";
export const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || "";
export const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || "";

// Carpetas organizadas por tipo de recurso
export const CLOUDINARY_FOLDERS = {
  SERVICIOS: "optiturno/servicios",
  AVATARES: "optiturno/avatares",
  LOGOS: "optiturno/logos",
} as const;

export type CarpetaCloudinary =
  (typeof CLOUDINARY_FOLDERS)[keyof typeof CLOUDINARY_FOLDERS];

// Tamaño máximo de archivo: 5 MB
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

// Tipos de archivo permitidos
export const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

/**
 * Genera una firma de subida para Cloudinary.
 * El cliente usa esta firma para subir directamente a Cloudinary
 * sin pasar el archivo por el servidor de OptiTurno.
 * @param folder Carpeta de destino en Cloudinary
 * @returns Objeto con timestamp, signature y parámetros para el cliente
 */
export function generarFirmaSubida(folder: CarpetaCloudinary) {
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign = {
    folder,
    timestamp,
  };

  // Ordenar alfabéticamente las claves y construir string para firmar
  const sortedKeys = Object.keys(paramsToSign).sort();
  const stringToSign = sortedKeys
    .map((key) => `${key}=${paramsToSign[key as keyof typeof paramsToSign]}`)
    .join("&");

  const signature = crypto
    .createHmac("sha1", CLOUDINARY_API_SECRET)
    .update(stringToSign)
    .digest("hex");

  return {
    timestamp,
    signature,
    folder,
    apiKey: CLOUDINARY_API_KEY,
    cloudName: CLOUDINARY_CLOUD_NAME,
  };
}

/**
 * Construye una URL optimizada de Cloudinary con transformaciones.
 * @param publicId ID público del recurso en Cloudinary
 * @param options Opciones de transformación (ancho, alto, recorte, etc.)
 * @returns URL completa optimizada
 */
export function construirUrlOptimizada(
  publicId: string,
  options: {
    ancho?: number;
    alto?: number;
    recorte?: "fill" | "fit" | "limit" | "pad";
    formato?: "auto" | "jpg" | "png" | "webp";
    calidad?: "auto" | "low" | "good" | "best";
  } = {},
) {
  const {
    ancho,
    alto,
    recorte = "fill",
    formato = "auto",
    calidad = "auto",
  } = options;

  const transformaciones: string[] = [];

  if (formato) {
    transformaciones.push(`f_${formato}`);
  }
  if (calidad) {
    transformaciones.push(`q_${calidad}`);
  }

  if (ancho) {
    transformaciones.push(`w_${ancho}`);
  }
  if (alto) {
    transformaciones.push(`h_${alto}`);
  }
  if (recorte) {
    transformaciones.push(`c_${recorte}`);
  }

  const transformacionStr = transformaciones.join(",");
  const baseUrl = `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload`;

  if (transformacionStr) {
    return `${baseUrl}/${transformacionStr}/${publicId}`;
  }

  return `${baseUrl}/${publicId}`;
}

export function estaConfiguradoCloudinary(): boolean {
  return Boolean(
    CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET,
  );
}
