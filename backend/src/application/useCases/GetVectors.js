export class GetVectors {
  #vectorRepository

  constructor(vectorRepository) {
    this.#vectorRepository = vectorRepository
  }

  async execute() {
    return this.#vectorRepository.getLatestVectors()
  }
}
