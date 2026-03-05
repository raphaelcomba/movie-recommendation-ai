import { VectorRepository } from '../../infra/repositories/VectorRepository.js'
import { SaveVectors } from '../../application/useCases/SaveVectors.js'
import { GetVectors } from '../../application/useCases/GetVectors.js'

function makeUseCases(pg) {
  const repository = new VectorRepository(pg)
  return {
    saveVectors: new SaveVectors(repository),
    getVectors: new GetVectors(repository),
  }
}

export async function saveVectors(request, reply) {
  const { metadata, movieVectors } = request.body
  const { saveVectors } = makeUseCases(this.pg)
  const result = await saveVectors.execute({ metadata, movieVectors })
  return reply.code(201).send(result)
}

export async function getVectors(request, reply) {
  const { getVectors } = makeUseCases(this.pg)
  const result = await getVectors.execute()
  if (!result) {
    return reply.code(404).send({ message: 'No training session found' })
  }
  return reply.send(result)
}
