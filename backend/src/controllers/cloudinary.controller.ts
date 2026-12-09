import { FastifyRequest, FastifyReply } from "fastify";
import {
  generarFirmaSubida,
  estaConfiguradoCloudinary,
  CLOUDINARY_FOLDERS,
  type CarpetaCloudinary,
} from "../config/cloudinary";

export const cloudinaryController = {
  // Genera una firma de subida para Cloudinary.
  // El cliente la usa para subir directamente a Cloudinary (firma de subida directa).
  async generarFirma(request: FastifyRequest, reply: FastifyReply) {
    if (!estaConfiguradoCloudinary()) {
      return reply.status(500).send({
        error:
          "Cloudinary no está configurado en el servidor. Contacta al administrador.",
      });
    }

    const { folder } = request.body as {
      folder?: string | null;
    };

    const carpetaDestino: CarpetaCloudinary = (folder ??
      CLOUDINARY_FOLDERS.SERVICIOS) as unknown as CarpetaCloudinary;

    const firma = generarFirmaSubida(carpetaDestino);

    return reply.status(200).send({
      ...firma,
      url: `https://api.cloudinary.com/v1_1/${firma.cloudName}/image/upload`,
    });
  },
};
