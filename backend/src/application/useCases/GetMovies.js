export class GetMovies {
  #movieRepository

  constructor(movieRepository) {
    this.#movieRepository = movieRepository
  }

  async execute({ limit, offset }) {
    return this.#movieRepository.findAll({ limit, offset })
  }

  async executeById(id) {
    const movie = await this.#movieRepository.findById(id)
    if (!movie) {
      const error = new Error(`Movie with id ${id} not found`)
      error.statusCode = 404
      throw error
    }
    return movie
  }
}
