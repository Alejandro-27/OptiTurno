import { FastifyInstance } from "fastify";
import { cloudinaryController } from "../controllers/cloudinary.controller";
import { verificarAutenticacion } from "../middlewares/auth.middleware";

export default async function cloudinaryRoutes(fastify: FastifyInstance) {
  // Genera firma de subida para Cloudinary (autenticado)
  // El cliente usa esta firma para subir directamente a Cloudinary.
  fastify.post(
    "/upload-signature",
    {
      preHandler: [verificarAutenticacion],
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
    },
    cloudinaryController.generarFirma,
  );
}
