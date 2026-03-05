export class InsertMovies {
  #movieRepository

  constructor(movieRepository) {
    this.#movieRepository = movieRepository
  }

  async execute(movies) {
    const count = await this.#movieRepository.insertMany(movies)
    return { inserted: count }
  }
}
