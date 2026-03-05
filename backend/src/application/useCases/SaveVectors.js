export class SaveVectors {
  #vectorRepository

  constructor(vectorRepository) {
    this.#vectorRepository = vectorRepository
  }

  async execute({ metadata, movieVectors }) {
    const sessionId = await this.#vectorRepository.saveSession(metadata)
    const inserted = await this.#vectorRepository.saveVectors(sessionId, movieVectors)
    return { sessionId, inserted }
  }
}
