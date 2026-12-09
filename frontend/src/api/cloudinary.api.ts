import { apiClient } from "./api.client";

/**
 * Respuesta del endpoint de firma de subida de Cloudinary.
 * El cliente usa estos valores para subir directamente a Cloudinary.
 */
export interface UploadSignatureResponse {
  timestamp: number;
  signature: string;
  folder: string;
  apiKey: string;
  cloudName: string;
  url: string;
}

/**
 * Solicita al backend una firma de subida para Cloudinary.
 * El cliente usa la respuesta para subir el archivo directamente a Cloudinary
 * sin pasar por el servidor de OptiTurno.
 * @param folder Carpeta de destino en Cloudinary (optiturno/servicios, optiturno/avatares, optiturno/logos)
 * @returns Datos de firma y URL de subida
 */
export const obtenerFirmaSubida = async (
  folder: string,
): Promise<UploadSignatureResponse> => {
  const { data } = await apiClient.post<UploadSignatureResponse>(
    "/cloudinary/upload-signature",
    { folder },
  );
  return data;
};

/**
 * Sube un archivo directamente a Cloudinary usando una firma de subida.
 * @param file Archivo a subir
 * @param signature Datos de firma obtenidos de obtenerFirmaSubida
 * @returns URL pública del recurso subido en Cloudinary
 */
export const subirImagenCloudinary = async (
  file: File,
  signature: UploadSignatureResponse,
): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signature.apiKey);
  formData.append("timestamp", String(signature.timestamp));
  formData.append("signature", signature.signature);
  formData.append("folder", signature.folder);

  const response = await fetch(signature.url, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Error al subir a Cloudinary: ${response.status} ${errorText}`,
    );
  }

  const result = await response.json();
  return result.secure_url;
};
