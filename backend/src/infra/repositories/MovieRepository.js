import { IMovieRepository } from '../../domain/interfaces/IMovieRepository.js'

export class MovieRepository extends IMovieRepository {
  #pg

  constructor(pg) {
    super()
    this.#pg = pg
  }

  async insertMany(movies) {
    const ids          = movies.map(m => m.id)
    const titles       = movies.map(m => m.title)
    const years        = movies.map(m => m.year)
    const certificates = movies.map(m => m.certificate)
    const durations    = movies.map(m => m.duration)
    const genres       = movies.map(m => m.genre)
    const ratings      = movies.map(m => m.rating)
    const descriptions = movies.map(m => m.description)
    const stars        = movies.map(m => m.stars)
    const votes        = movies.map(m => m.votes)

    const { rowCount } = await this.#pg.query(
      `INSERT INTO movies (id, title, year, certificate, duration, genre, rating, description, stars, votes)
       SELECT * FROM unnest(
         $1::int[], $2::text[], $3::text[], $4::text[], $5::text[],
         $6::text[], $7::decimal[], $8::text[], $9::text[], $10::text[]
       )
       ON CONFLICT (id) DO NOTHING`,
      [ids, titles, years, certificates, durations, genres, ratings, descriptions, stars, votes]
    )

    return rowCount
  }

  async findAll({ limit = 20, offset = 0 }) {
    const { rows } = await this.#pg.query(
      `SELECT id, title, year, certificate, duration, genre, rating, votes
       FROM movies
       ORDER BY id
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    )
    return rows
  }

  async findById(id) {
    const { rows } = await this.#pg.query(
      'SELECT * FROM movies WHERE id = $1',
      [id]
    )
    return rows[0] ?? null
  }
}
