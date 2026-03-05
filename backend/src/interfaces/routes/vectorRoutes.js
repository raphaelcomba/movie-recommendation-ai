import { saveVectors, getVectors } from '../controller/VectorController.js'

export default async function vectorRoutes(fastify) {
  fastify.post('/vectors', saveVectors)
  fastify.get('/vectors', getVectors)
}
